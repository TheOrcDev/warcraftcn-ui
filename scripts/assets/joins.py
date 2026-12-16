"""Measure Card corners and exposed rail splits per rendered surface. Coordinates in CSS pixels."""
import csv, json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter1d
from skimage.color import rgb2lab, deltaE_ciede2000

from .frames import require


def lip(profile, d):
    light = profile[:20*d,0]  # The first fill row can outshine the actual lip.
    # Follow the lip inside its groove, excluding highlights on the adjacent stone.
    groove = 14*d + light[14*d:17*d].argmin()
    peak = groove+1 + light[groove+1:].argmax()
    above = light > light[peak]-10
    lo = hi = peak
    while lo > groove+1 and above[lo-1]:
        lo -= 1
    while hi+1 < len(light) and above[hi+1]:
        hi += 1
    return np.array([(lo+hi+1)/(2*d), (hi-lo+1)/d, light[peak]])


def measure(rgb, mask, d, cut, block=False):
    x = round(cut*d)
    def profile(start, end):
        return rgb2lab(smooth[:,x+start*d:x+end*d].mean(1))
    smooth = uniform_filter1d(rgb,3,axis=1)
    offset = 10 if block else -3
    a,b = profile(offset,offset+2),profile(4,6) if block else profile(1,3)
    band = slice(6*d,26*d)
    def boundaries(offset):
        alpha = mask[:,x+offset*d:x+(offset+2)*d].mean(1)
        y = np.flatnonzero(alpha > .5)
        require(len(y) and y[0] and y[-1]<len(alpha)-1, "missing or clipped band")
        return np.array([y[0], y[-1]+1])/d

    centre,width,brightness = abs(lip(a[6*d:],d)-lip(b[6*d:],d))
    result = dict(centre=centre, thickness=width, brightness=brightness)
    if mask is not None:
        result["outer"],result["inner"] = abs(boundaries(offset)-boundaries(1))
    if block:
        # The block occludes the stone. Only the exposed run and lip can be compared.
        return result
    face = abs((rgb2lab(rgb[band,x-d:x].mean(1))[:,0]-rgb2lab(rgb[band,x-4*d:x-2*d].mean(1))[:,0]).mean())
    return dict(result,
                delta=deltaE_ciede2000(a[band],b[band]).mean(),
                light=abs((a[band,0]-b[band,0]).mean()), face=face)


def natural_lip(pixels, d, ends):
    # Stay inside this run, clear of the cap and its painted contact shadow.
    x = np.arange((6+ends[0]+4)*d, pixels.shape[1]-(6+ends[1]+4+12)*d, d)
    require(len(x), "short run for lip reference")
    def profiles(start):
        windows = pixels[6*d:26*d, start[:,None]+np.arange(2*d)]
        return np.array([lip(p,d) for p in rgb2lab(windows.mean(2)).swapaxes(0,1)])
    return abs(profiles(x) - profiles(x+10*d))


def allowance(bounds, natural, block, d, joint):
    _, thickness, brightness = np.percentile(natural,90,axis=0)
    if block:
        return dict(bounds, thickness=1., brightness=min(10.,brightness))
    edge = max(.5,1/d) if joint else .5
    return dict(bounds, outer=edge, inner=edge, thickness=min(1.,max(.5,thickness)),
                brightness=min(6.,max(bounds["brightness"],brightness)))


def layer_delta(a, b):
    # Compare corresponding pixels before averaging. A shifted crack must
    # not disappear just because the two stones have the same mean colour.
    return deltaE_ciede2000(rgb2lab(a), rgb2lab(b)).mean(axis=(-2,-1))


def natural_blends(raw, d, ends):
    # Adjacent full 20 × 20 patches, every CSS px along the complete runs.
    # Exclude the cap shadow and never calibrate on a masked split.
    band = raw[6*d:26*d,(ends[0]+10)*d:-(ends[1]+10)*d]
    n = 20*d
    lab = rgb2lab(band)
    columns = deltaE_ciede2000(lab[:,:-n],lab[:,n:]).mean(0)
    return np.convolve(columns,np.ones(n)/n,mode="valid")[::d]


def sweep(directory, rows, d, limit, split_limits, failed):
    # The atlas packs horizontal and vertical strips with a 6px gutter.
    def chips(layer):
        image = np.asarray(Image.open(directory/f"{layer}.png").convert("RGB"))
        for row in rows:
            k = row["side"]
            x,y = row["x"]*d,row["y"]*d
            for point in row["seams"]:
                start = round((6+point)*d)-10*d
                if k<2:
                    chip = image[y:y+32*d,x+start:x+start+20*d]
                else:
                    chip = image[y+start:y+start+20*d,x:x+32*d].swapaxes(0,1)
                require(chip.shape==(32*d,20*d,3), "clipped blend")
                yield chip[::-1] if k%2 else chip

    sides = ("top","bottom","left","right")
    names = [f'{row["size"]}/{sides[row["side"]]}/split{i}'
             for row in rows for i in range(len(row["seams"]))]
    require(len(names)==len(set(names))>0, "missing or duplicate blends")
    samples = {layer:np.stack(list(chips(layer))) for layer in ("paint","lower","upper")}
    require(not np.array_equal(samples["lower"],samples["upper"]), "identical layer captures")
    result = {}
    for j in range(0,len(names),64):
        diffs = layer_delta(*(samples[key][j:j+64,6*d:26*d] for key in ("lower","upper")))
        for i,delta in enumerate(diffs,j):
            name = names[i]
            bounds = split_limits[name.split("/")[1]]
            metrics = measure(samples["paint"][i]/255,None,d,10)
            if not 0<=delta<=limit or any(not 0<=value<=bounds[key] for key,value in metrics.items()):
                failed.append(name)
            result[name] = dict(metrics,layers=delta)
    print("blends",len(result),"failed",len(result.keys() & set(failed)),"layer limit",round(limit,3),"worst",
          {k:round(float(max(r[k] for r in result.values())),3) for k in result[names[0]]})
    return result


def audit(directory, limits):
    info = json.loads((directory/"joins.json").read_text())
    d = info["dpr"]
    require(d in (1,2), "bad DPR")
    rgb = np.asarray(Image.open(directory/"cards.png").convert("RGB"))
    mask = 255-np.asarray(Image.open(directory/"mask.png").convert("L"))
    with Path("scripts/assets/parts-v2.csv").open() as stream:
        runs = {r["id"].split("-")[-1]:r for r in csv.DictReader(stream)
                if r["race"]==info["race"] and r["id"].startswith("keep-run-")}
    cuts = json.loads(runs["top"]["cuts"])
    results, internal, reference = {}, [], []
    natural, splits, patches = {}, {}, []
    for case in info["cards"]:
        tile, w, height = case["tile"], case["width"], case["height"]
        x, y = case["x"], case["y"]
        region = np.s_[(y-6)*d:(y+height+6)*d, (x-6)*d:(x+w+6)*d]
        card,alpha = rgb[region],mask[region]/255
        for k,side in enumerate(("top","bottom","left","right")):
            edge,coverage = (a.swapaxes(0,1) if k>=2 else a for a in (card,alpha))
            if k%2:
                edge,coverage = edge[::-1],coverage[::-1]
            raw = edge[:32*d].astype(float)/255
            pixels = uniform_filter1d(raw,3,axis=1)
            ends = info["cuts"][k]
            # Sample the same two 2px windows, 4px apart, clear of the caps.
            idx = np.arange((ends[0]+12)*d, pixels.shape[1]-(ends[1]+12)*d, 7*d)
            def sample(offset):
                return rgb2lab(pixels[6*d:26*d,idx[:,None]+offset*d+np.arange(2*d)].mean(2))
            internal.extend(deltaE_ciede2000(sample(-3),sample(1)).mean(0))
            row = runs[side]
            if cuts:
                require(cuts["sides"][side]==ends, "rendered cuts differ from registration")
                joints = cuts["joints"][side]
                length = pixels.shape[1]/d-12-sum(ends)
                period = max(json.loads(row["size"]))
                window, pitch, start, seams = case["rails"][k]
                span = window or period*max(1,int(length/period+.5))
                scale = pitch/period if pitch else length/span
                require(.75 <= scale <= 1.35, f"{w}x{height} {side} scale {scale}")
                if window:
                    # Each visible end must be within one native CSS px of a
                    # registered joint, including a crop that crosses a repeat.
                    mortar = (np.array(joints)-joints[0])*period/(joints[-1]-joints[0])
                    for point in (start, start+window):
                        require(min(abs(mortar-point%period))<=1, f"{side} cut outside mortar at {point}")
                require(bool(seams)==bool(pitch), f"missing or unexpected {side} split")
                for i, seam in enumerate(seams):
                    # Only cap silhouettes occlude a rail. Internal joins expose
                    # both sides, even on a plate with block-face corners.
                    require(4 <= seam <= length-4, f"{side} split too close to cap")
                    label = f"{tile}/{w}x{height}/{side}/split{i}"
                    splits[label] = measure(raw,coverage[:32*d],d,6+ends[0]+seam)
                # Keep the original complete-run reference population. Short
                # windows omit interior joints and must not set their own limits.
                if height == 260 and w in (320,360,480,640,960):
                    patches.extend(natural_blends(raw,d,ends))
                    natural.setdefault(side,[]).extend(natural_lip(pixels,d,ends))
                    count = round(span/period)
                    for joint in joints[1:-1]:
                        phase = (joint-joints[0])/(joints[-1]-joints[0])
                        for tile_no in range(count):
                            pos = 6+ends[0]+(tile_no+phase)*length/count
                            reference.append(measure(raw,coverage[:32*d],d,pos))
                            reference.append(measure(raw[:,::-1],coverage[:32*d,::-1],d,raw.shape[1]/d-pos))
            for end,cut in enumerate(ends):
                step = -1 if end else 1
                label = f"{tile}/{w}x{height}/{side}/{end}"
                results[label] = measure(raw[:,::step],coverage[:32*d,::step],d,cut+6, bool(cuts and cuts["blockFace"]))
    expected = {"human":60,"night-elf":62,"undead":64}.get(info["race"],40)
    require(len(results)==8*expected and internal and np.isfinite(internal).all(), "incomplete Card grid")
    median = float(np.median(internal))
    bounds = dict(limits, delta=min(median, limits["delta"]))
    if reference:
        for key in ("delta","light","brightness","face"):
            bounds[key] = float(np.percentile([r[key] for r in reference],90))
        bounds["delta"] = min(bounds["delta"], limits["delta"])
    require(not cuts or reference, "no internal joints for P18")
    by_run = {}
    split_limits = {}
    failed = []
    for name,row in (results | splits).items():
        side = name.split("/")[-2]
        active = bounds
        if cuts:
            # Joint cuts are registered within one CSS px of the mortar at ingest.
            if side not in by_run:
                by_run[side] = allowance(bounds,natural[side],cuts["blockFace"],d,
                                         cuts["jointMargin"] <= 1)
            active = by_run[side]
            if name in splits:
                if side not in split_limits:
                    split_limits[side] = allowance(bounds,natural[side],False,d,False)
                active = split_limits[side]
        if any(not (0 <= row[k] <= active[k]) for k in row):
            failed.append(name)
    worst = {k:round(float(max(row[k] for row in results.values())),3) for k in next(iter(results.values()))}
    print(info["race"], d, "bounds", bounds, "worst", worst, "failed", len(failed))
    if splits:
        peaks = {k:round(float(max(r[k] for r in splits.values())),3) for k in next(iter(splits.values()))}
        print("splits",len(splits),"worst",peaks,"failed",len(splits.keys() & set(failed)))
    layer_limit = float(np.percentile(patches,90)) if patches else None
    blends = {}
    if splits:
        strips = info.get("strips",[])
        required = {"human":220, "night-elf":568, "undead":1164}
        require(len(strips)==required[info["race"]], "incomplete half-pixel sweep")
        blends = sweep(directory,strips,d,layer_limit,split_limits,failed)
        if failed:
            print("failed joins",failed[:10])
    (directory/"results.json").write_text(json.dumps(dict(layerLimit=layer_limit, blends=blends, bounds=bounds, byRun=by_run, splits=splits, splitLimits=split_limits, results=results, failed=failed)))
    return failed
