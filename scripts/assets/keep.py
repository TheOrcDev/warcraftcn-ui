"""P18. Measure once on the native plate, then split at shared source boundaries."""
from io import BytesIO
from itertools import combinations, product
import numpy as np
from PIL import Image, ImageColor
from scipy.ndimage import label, find_objects, gaussian_filter1d
from scipy.signal import find_peaks
from skimage.color import rgb2lab

from .frames import require
from .parts import source, linear, straight, scaled, master_size, export_part, encode, POLICY
from .metrics import run_lighting
from .delivery import geometry
from .tiles import heal_axis


def clean(mask,start,end,width,scale,face):
    edge = round(scale)
    core = mask[:,start+edge:end-edge]
    if not mask[:,start:end].any(0).all():
        return False
    for boundary in (core,core[::-1]):
        line = boundary.argmax(0)
        if abs(line-np.median(line)).max() > max(2,round(width*.1)):
            return False
    for cut in (start,end):
        full = mask[:,cut-round(4*scale):cut+round(4*scale)]
        widths = np.median(full.sum(0).reshape(2,-1),axis=1)
        if face:
            require(np.ptp(mask[:,cut-edge:cut+edge].sum(0)) > .1*width, "cut misses block silhouette")
            widths = widths[int(cut==start)]
        if np.max(abs(widths/(20*scale)-1)) > .04:
            return False
    return True


def expand(job, root):
    if job["kind"] != "keep-frame":
        return [job]
    key = job["key"].lower()
    spec = dict(file=job["file"], holes=[[512,512]])
    plate = source(root/spec["file"], key, 96, ((512,512),), True)
    require(plate.size == (1024,1024), "expected native square 1K Keep")
    pixels = np.asarray(plate)
    edges = [pixels, pixels[::-1], pixels.swapaxes(0,1), pixels.swapaxes(0,1)[::-1]]
    bands = []
    for edge in edges:
        mask = edge[:256,384:640,3] > 127
        y = np.flatnonzero(mask.mean(1) > .5)
        require(len(y) >= 40 and np.ptp(y)+1 == len(y), "missing continuous band")
        bands.append((int(y[0]), len(y)))
    scale = np.mean([w for _,w in bands])/20
    outside = [a for a,_ in bands]
    top,bottom,left,right = outside
    bleed = max(0, *[a-int(np.nonzero(p[...,3]>127)[0].min()) for a,p in zip(outside,edges)])
    # Crop a common margin from the measured band planes, regardless of leaf tips.
    anchor = min(12, int(min(outside)/scale))
    if not job.get("blockFace"):
        anchor -= anchor % 2  # Align cap and rail chroma samples on the 1x WebP grid.
    require(round(anchor*scale) >= bleed, "ornament exceeds common margin")
    face = job.get("blockFace", False)
    sigma = job.get("wrapSigma",2.5)
    require(0 < sigma <= 5, "invalid wrap filter")
    cuts = dict(anchor=anchor, sides={}, joints={}, blockFace=face, wrapSigma=sigma)
    runs = []
    for i, (p, (a,w), side) in enumerate(zip(edges, bands, ("top","bottom","left","right"))):
        vertical = i >= 2
        l,r = (top,1024-bottom) if vertical else (left,1024-right)
        strip = p[a:a+w,l:r]
        lab = rgb2lab(strip[...,:3])[...,0]
        lip = int(.65*w)+int(lab[int(.65*w):,384:512].mean(1).argmax())
        # Block extents are gate annotations in native px from the measured band corner.
        starts = job["blocks"][side]
        require(len(starts)==2 and min(starts)>0, "missing block extents")
        # A cut falls between columns. Centre it within the darkest adjacent pair.
        depth = -lab.mean(0)
        joints, _ = find_peaks((depth[:-1]+depth[1:])/2, prominence=6, distance=round(4*scale))
        joints += 1
        valid = joints[(joints >= starts[0]+4*scale) & (joints <= r-l-starts[1]-4*scale)]
        margin = job.get("jointMargin",0)
        require(type(margin) is int and 0 <= margin < scale, "outside mortar")
        cuts["jointMargin"] = float(margin/scale)
        pairs = [(starts[0],r-l-starts[1])] if face else combinations(map(int,valid),2)
        candidates = []
        mask = p[:256,l:r,3]>127
        for start,end in pairs:
            start,end = start-margin,end+margin
            end -= (end-start)%2
            if end-start < 90*scale or not clean(mask,start,end,w,scale,face):
                continue
            y = 1024-a-w if i%2 else a
            # At a block, a chipped outer edge can need one source pixel of trim.
            trim = job.get("outerTrim",{}).get(side,0)
            require(trim == 0 or (face and trim == 1), "invalid block edge trim")
            row = [l+start,y+trim*(1-i%2),l+end,y+w-trim*(i%2)]
            span = [start,*map(int,joints[(joints>start+5*scale)&(joints<end-5*scale)]),end]
            # Keep the entire silhouette in the cap on a whole CSS pixel.
            ends = [int(np.ceil(z/scale)) if face else round(z/scale) for z in (start,r-l-end)]
            candidates.append((end-start,row,side,lip,span,ends))
        require(candidates, f"{side}: short run or no clean joint pair")
        runs.append(candidates)

    # Opposite sides share a packed period. Prefer the longest compatible span,
    # then the smallest pitch adjustment. Each end still has its own cap length.
    selected = []
    for axis in (0,2):
        pairs = [(x,y) for x,y in product(*runs[axis:axis+2]) if abs(x[0]-y[0]) <= .05*(x[0]+y[0])]
        require(pairs, "paired periods differ")
        def rank(pair):
            a,b = (item[0] for item in pair)
            return min(a,b),-abs(a-b)
        for length,box,side,lip,span,ends in max(pairs,key=rank):
            cuts["joints"][side],cuts["sides"][side] = span,ends
            selected.append((box,axis==2,side,lip))
    cell = anchor + max(map(max,cuts["sides"].values()))
    base = dict(component="card", race=job["race"], key=key, hard=True, cuts=cuts)
    base["class"] = "surface"
    jobs = []
    for box,v,side,lip in selected:
        if v:
            box = [box[1],box[0],box[3],box[2]]
        length = box[int(v)+2]-box[int(v)]
        period = round(np.mean([b[2]-b[0] for b,axis,*_ in selected if axis==v])/scale)
        if face:
            settings = job.get("blockRuns", {}).get("v" if v else "h", {})
            period = settings.get("period",period)
            require(type(period) is int and period>=90, "invalid block period")
            cuts.setdefault("rail",{})[side] = settings.get("rail",0)
        require(abs(length/(period*scale)-1) <= .05, "paired periods differ")
        jobs.append(dict(base, kind="run", id="keep-run-"+("v-" if v else "h-")+side,
                         vertical=v, size=[20,period] if v else [period,20],
                         crops={"part":dict(spec, box=box, lip=lip)}))
    margin = round(anchor*scale)
    for i,corner in enumerate(("ul","ur","bl","br")):
        x,y = i%2,i//2
        h,v = jobs[y]["crops"]["part"]["box"], jobs[2+x]["crops"]["part"]["box"]
        ax,ay = (1024-right if x else left),(1024-bottom if y else top)
        l,r = (h[2],ax+margin) if x else (ax-margin,h[0])
        t,b = (v[3],ay+margin) if y else (ay-margin,v[1])
        # Seed only enclosed key components still opaque after outside and opening floods.
        data = pixels[t:b,l:r]
        key_rgb = ImageColor.getrgb(key)
        regions,_ = label((data[...,3]>127) & (abs(data[...,:3].astype(int)-key_rgb).max(2)<=96))
        holes = spec["holes"].copy()
        for region,box in enumerate(find_objects(regions),1):
            ys,xs = np.nonzero(regions[box]==region)
            if len(xs) >= 4:
                holes.append([int(l+box[1].start+xs[0]),int(t+box[0].start+ys[0])])
        extra = {}
        if job.get("feather"):
            require(not face, "no stub on block-face cuts")
            extra = dict(rails=[h,v])
        jobs.append(dict(base, kind="cap", **extra, id="keep-cap-"+corner, size=[cell,cell],
                         bleed=round(bleed/scale,2), trim=False, anchor=[ax-l,ay-t],
                         crops={"part":dict(spec, holes=holes, box=[l,t,r,b])}))
    return jobs


def shade(plate, ramps):
    """Use one field across each band, including the corner blocks, before cropping."""
    for side, (start, end, gain) in ramps.items():
        require(side in ("bottom","right") and 0 <= start < end-1 <= 1024 and .6 <= gain <= 1,
                "invalid Keep light ramp")
        if gain == 1:
            continue
        plate = plate.copy()
        vertical = side == "right"
        box = (start,0,1024,1024) if vertical else (0,start,1024,1024)
        strip = linear(plate.crop(box))
        field = np.maximum(gain,1-(1-gain)*np.arange(1024-start)/(end-start-1))
        strip[...,:3] *= field[None,:,None] if vertical else field[:,None,None]
        plate.paste(straight(strip),box)
    return plate


def rail_shift(cuts, side, length):
    delta = cuts.get("rail",{}).get(side,0)
    require(isinstance(delta,int) and 0 <= 2*delta <= .05*length and
            (not delta or cuts["blockFace"]), "invalid inner rail pitch")
    return delta


def run_stock(plate, job):
    box = job["crops"]["part"]["box"]
    v = job["vertical"]
    cuts = job["cuts"]
    side = job["id"].split("-")[-1]
    delta = rail_shift(cuts,side,box[2+v]-box[v])
    if delta:
        # Match the inner metal rail to the bone pitch, centred at the midpoint.
        image = plate.crop(box)
        if v:
            image = image.transpose(Image.Transpose.TRANSPOSE)
        reverse = side in ("bottom","right")
        data = np.array(image)
        a = data[::-1] if reverse else data
        h,w = a.shape[:2]
        rail = a[round(.78*h):]
        resized = Image.fromarray(rail).resize((w+2*delta,len(rail)),Image.Resampling.LANCZOS)
        weight = np.minimum((np.arange(len(rail))[:,None,None]+1)/4,1)
        rail[:] = np.rint(rail + weight*(np.asarray(resized)[:,delta:delta+w].astype(float)-rail))
        image = Image.fromarray(data)
        plate = plate.copy()
        plate.paste(image.transpose(Image.Transpose.TRANSPOSE) if v else image,box)
    return wrap(plate,box,v,cuts["wrapSigma"])


def lit_pair(plate, pair):
    """Calibrate against the same packed WebPs and two densities as audit-parts."""
    masters = []
    for job in pair:
        vertical = job["vertical"]
        run = run_stock(plate, job)
        masters.append(scaled(run,master_size(run,job["size"]),"y" if vertical else "x"))
    for d in (1,2):
        boxes = []
        for job, image in zip(pair,masters):
            size, box = geometry(job["id"],job["size"],d)
            if not boxes:
                sheet = Image.new("RGBA",size)
            boxes.append(box)
            sheet.paste(export_part(image,job,d),box)
        decoded = Image.open(BytesIO(encode(sheet,POLICY["quality"]["run"]))).convert("RGBA")
        strips = [np.asarray(decoded.crop(box))/255 for box in boxes]
        if vertical:
            strips = [s.swapaxes(0,1) for s in strips]
        yield float(run_lighting(*strips,d))


def calibrate(jobs, root):
    if len(jobs) == 1:
        return jobs
    plate = source(root/jobs[0]["crops"]["part"]["file"],jobs[0]["key"],96,((512,512),),True)
    ramps = jobs[0]["cuts"]["ramps"] = {}
    for axis, side in enumerate(("bottom","right")):
        pair = jobs[2*axis:2*axis+2]
        box = pair[1]["crops"]["part"]["box"]
        # The inner 20% carries the lip. Ramp from its outer boundary to the outside edge.
        lo,hi = box[1-axis],box[3-axis]
        start = lo+round(.2*(hi-lo))
        for pct in range(100,59,-1):
            ramps[side] = [start,hi,pct/100]
            if min(lit_pair(shade(plate,ramps),pair)) >= (1.20 if pct==100 else 1.22):
                break
        else:
            raise ValueError(f"{side} band requires gain below 0.60")
    return jobs


def extent(corner, cuts):
    sides = cuts["sides"]
    a = cuts["anchor"]
    return (a+sides["bottom" if "b" in corner else "top"][int("r" in corner)],
            a+sides["right" if "r" in corner else "left"][int("b" in corner)])


def cap_master(image, job, plate):
    """Pad on the inside only. Keep the four independent cut lengths per axis."""
    corner = job["id"][-2:]
    w,h = extent(corner,job["cuts"])
    d = min(4,image.width//w,image.height//h)
    require(d >= 2, "short cap stock")
    cell = job["size"][0]
    out = Image.new("RGBA", (cell*d,cell*d))
    out.paste(scaled(image,(w*d,h*d)), ((cell-w)*d if "r" in corner else 0,
                                       (cell-h)*d if "b" in corner else 0))
    a = job["cuts"]["anchor"]
    if job.get("rails"):
        data = linear(out)
        for axis,box in enumerate(job["rails"]):
            rail = linear(wrap(plate,box,axis,job["cuts"]["wrapSigma"])).swapaxes(0,axis)
            view = data.swapaxes(0,axis)
            if "rb"[axis] in corner:
                view,rail = view[:,::-1], rail[:,::-1]
            if "br"[axis] in corner:
                view,rail = view[::-1],rail[::-1]
            stop = (w,h)[axis]*d
            strip = view[:,stop-8*d:stop]
            width = round(rail.shape[0]*.2)
            profile = rail[:,:width]
            target = profile.mean(1,keepdims=True)
            column = np.zeros_like(strip[:,:1])
            column[a*d:(a+20)*d] = linear(scaled(straight(target),(1,20*d)))
            weight = (.5-.5*np.cos(np.minimum(1,np.arange(8*d)/(4*d))*np.pi))[None,:,None]
            strip[:] = strip*(1-weight)+column*weight
        out = straight(data)
    if d == 3 and job.get("hard"):
        # Narrow the coverage transition on thin leaf tips around the same 50% contour.
        out.putalpha(out.getchannel("A").point(lambda x: (x-127.5)*1.2+127.5))
    job["anchor"] = [(cell-a if k in corner else a)*d for k in "rb"]
    return out


def wrap(plate, box, vertical, sigma):
    # Blend only the repeat boundary, using the continuation beyond each cut.
    l,t,r,b = box
    axis = 0 if vertical else 1
    x,y = (0,8) if vertical else (8,0)
    stock = linear(plate.crop((l-x,t-y,r+x,b+y))).swapaxes(0,axis)
    run = heal_axis(stock,8)
    # Low-pass only the immediate wrap in linear light. Leave block interiors intact.
    x = np.arange(len(run))+.5
    amount = np.clip((8-np.minimum(x,len(run)-x))/5,0,1)[:,None,None]
    filtered = gaussian_filter1d(run,sigma,axis=0,mode="wrap")
    return straight((run+amount*(filtered-run)).swapaxes(0,axis))
