"""Art v2 stock. All source boxes are left, top, right, bottom."""
from functools import lru_cache
from io import BytesIO
from subprocess import check_output
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageColor, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter1d

from .frames import key_cast, matte, require, resize
from .metrics import seam, zone
from .tiles import heal_axis

POLICY = json.loads(Path(__file__).with_name("gate.json").read_text())


def encode(image, q):
    buf = BytesIO()
    image.save(buf, format="PNG")
    return check_output(["cwebp", "-quiet", "-sharp_yuv", "-m", "6", "-q", str(q),
                         "-alpha_q", "100", "-o", "-", "--", "-"], input=buf.getvalue())


def clean_edges(image, key=None):
    """Replace straight RGB only. Keep coverage and opaque paint intact."""
    data = np.array(image)
    alpha = data[..., 3]
    edge = (alpha > 0) & (alpha < 250)
    if not edge.any():
        return image
    solid = alpha >= 250
    if key:
        solid &= ~key_cast(data[..., :3].astype(float), np.array(ImageColor.getrgb(key)))
    require(solid.any(), "no clean opaque paint")
    nearest = distance_transform_edt(~solid, return_distances=False, return_indices=True)
    data[edge, :3] = data[tuple(nearest[:, edge])][:, :3]
    return Image.fromarray(data)


def scaled(image, size, wrap=""):
    require(all(a >= b > 0 for a, b in zip(image.size, size)), f"upscale {image.size} -> {size}")
    # Lanczos lobes can drive green negative at gold-to-transparent edges.
    return clean_edges(resize(image, size, wrap))


def linear(image):
    p = np.asarray(image, dtype=np.float32) / 255
    rgb, a = p[..., :3], p[..., 3:]
    return np.dstack((np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055)**2.4) * a, a))


def straight(p):
    a = p[..., 3:]
    rgb = p[..., :3] / np.maximum(a, 1e-6)
    rgb = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * rgb**(1 / 2.4) - .055)
    return Image.fromarray(np.rint(np.dstack((rgb, a)) * 255).clip(0, 255).astype("uint8"))


def motif_settings(motif, n):
    require(isinstance(motif, dict) and "phase" not in motif,
            "motif must be an object without a phase offset")
    threshold = motif.get("threshold")
    require(type(threshold) is int and 0 <= threshold < 255, "invalid or missing motif threshold")
    bounds = motif.get("pitchRange")
    require(isinstance(bounds, list) and len(bounds) == 2 and all(type(v) is int for v in bounds)
            and 1 < bounds[0] < bounds[1] <= n//2, "invalid motif pitch range")
    return bounds


def rail_settings(job, stock):
    """Validate a measured pitch correction in source pixels, including its healed cut."""
    motif = job["motif"]
    require(job["kind"] in {"plaque", "divider", "run"} and isinstance(motif, dict)
            and set(motif) == {"rail", "fromPitch", "pitch", "count", "start", "period"},
            "invalid rail correction")
    require(all(isinstance(pair, list) and len(pair) == 2 and all(type(v) is int for v in pair)
                for pair in (stock, motif["rail"])), "invalid rail dimensions")
    vertical = job.get("vertical")
    require(not vertical or job["kind"] == "run", "vertical correction only on runs")
    width, height = stock[::-1] if vertical else stock
    if job["kind"] != "run":
        cuts = job.get("cuts")
        require(isinstance(cuts, list) and len(cuts) == 2 and all(type(v) is int for v in cuts),
                "missing rail cuts")
        a, b = cuts
        require(0 < a < b < width and job.get("inset"), "invalid rail centre")
        width = b-a
    top, bottom = motif["rail"]
    old, pitch, count, start, length = (motif[k] for k in ("fromPitch","pitch","count","start","period"))
    require(all(type(x) is int for x in (old,pitch,count,start,length,top,bottom))
            and 0 <= top < bottom <= height and bottom-top < height
            and old > 0 and abs(pitch-old)*20 <= old, "invalid rail or pitch change over 5%")
    adjusted = min(width+width//20, max(width-width//20, round(width*pitch/old)))
    require(count > 0 and count*pitch == length and length > 32 and length%2 == 0
            and 16 <= start and start+length+16 <= min(width, adjusted), "invalid whole-motif rail cut")
    return top, bottom, adjusted


def align_rail(image, job, stock):
    vertical = job.get("vertical")
    top, bottom, adjusted = rail_settings(job, stock)
    if vertical:
        image = image.transpose(Image.Transpose.TRANSPOSE)
    # Anchor the pitch correction at the leading end. Retain the common stock only.
    width = min(adjusted, image.width)
    band = image.crop((0, top, image.width, bottom))
    warped = band.resize((adjusted, band.height), Image.Resampling.LANCZOS)
    out = image.crop((0, 0, width, image.height))
    rows = np.arange(top, bottom)
    fade = np.minimum(rows-top+1 if top else 4, bottom-rows if bottom < image.height else 4)
    mask = Image.fromarray(np.broadcast_to(np.minimum(255, fade*64), (band.height,))[:,None]
                           .astype("uint8")).resize((width,band.height))
    out.paste(warped.crop((0,0,width,band.height)), (0,top), mask)
    return out.transpose(Image.Transpose.TRANSPOSE) if vertical else out


def validate_run(job, stock):
    """Recheck the recorded cut from the public crop dimensions, without private stock."""
    axis = 1 if job.get("vertical") else 0
    size = job["size"]
    if isinstance(job.get("cuts"), dict) and "sides" in job["cuts"]:
        side = job["id"].split("-")[-1]
        from .keep import rail_shift
        rail_shift(job["cuts"],side,stock[axis])
        joints = job["cuts"]["joints"][side]
        require(job["id"] == "keep-run-"+("v-" if axis else "h-")+side
                and len(joints)>=2 and sorted(set(joints))==joints
                and joints[-1]-joints[0]==stock[axis], "invalid P18 joint span")
        require(size[axis]>=90 and stock[axis] >= 90*stock[1-axis]/20, "short plate run")
        return
    require(size[axis] >= 128, "run period below 128 CSS px")
    motif = job.get("motif")
    if motif is None:
        require(job.get("race") != "undead" or not job["id"].startswith("keep-run-"),
                "missing Undead Keep motif")
        return
    require(isinstance(stock, list) and len(stock) == 2 and all(type(v) is int and v > 0 for v in stock),
            "missing motif stock")
    require(isinstance(motif, dict), "invalid motif settings")
    if "rail" in motif:
        rail_settings(job, stock)
        require(motif["period"]*size[1-axis] >= 128*stock[1-axis], "native motif period below 128 CSS px")
        return
    n = stock[axis]
    lo, hi = motif_settings(motif, n)
    pitch, count, start, length = (motif.get(k) for k in ("pitch", "count", "start", "period"))
    require(all(type(v) is int for v in (pitch, count, start, length))
            and lo < pitch < hi and count == (n-32)//pitch
            and 16 <= start and start+length <= n-16 and length > 32 and length % 2 == 0
            and abs(length-count*pitch)*200 <= count*pitch
            and motif.get("gapPeriod", length) == length, "invalid whole-motif cut")
    require(length*size[1-axis] >= 128*stock[1-axis], "native motif period below 128 CSS px")


def motif_cuts(image, axis, motif):
    """Match whole motifs using the bright-pixel profile along a run."""
    pixels = np.asarray(image).swapaxes(0, axis)
    n = len(pixels)
    lo, hi = motif_settings(motif, n)
    bright = pixels[..., :3].mean(axis=2) > motif["threshold"]
    profile = (bright & (pixels[..., 3] >= 128)).sum(axis=1).astype(float)
    centred = profile - profile.mean()
    corr = np.correlate(centred, centred, "full")[n-1:]
    pitch = lo + int(corr[lo:hi+1].argmax())
    require(lo < pitch < hi and corr[pitch] > 0, "missing motif peak")
    count = (n-32)//pitch  # Reserve 16 source pixels at each end for heal_axis.
    target = count*pitch
    tolerance = target//200
    lengths = [m for m in range(target-tolerance, min(target+tolerance, n-32)+1)
               if m > 32 and m % 2 == 0]
    require(lengths, "no even whole-motif period fits")
    motif.update(pitch=pitch, count=count)
    if "gapPeriod" in motif:
        m = motif["gapPeriod"]
        require(type(m) is int and m in lengths, "invalid whole-motif gap period")
        pairs = [(i, i+m) for i in range(16, n-m-15) if profile[i] == profile[i+m] == 0]
        require(pairs, "no matching motif gaps")
        return pairs
    return ((i, i+m) for i in range(16, n-min(lengths)-15)
            for m in lengths if i+m <= n-16)


def period(image, vertical=False, motif=None, css_size=None):
    """Match two seam columns, then blend 32 source pixels across the cut."""
    axis = 0 if vertical else 1
    stock = linear(image).swapaxes(0, axis)
    alpha = stock[...,3] >= .5
    require(alpha.any(axis=1).all(), "broken run")
    tolerance = max(2, round(alpha.shape[1]*.1))
    for side in (alpha, alpha[:,::-1]):
        require(np.ptp(side.argmax(axis=1)) <= tolerance, "hardware bump in run")
    n = len(stock)
    require(n >= 100, "short run")
    samples = stock.reshape(n, -1)
    pairs = ((i, j) for i in range(16, min(64, n//4))
             for j in range(max(n - 64, 3*n//4), n - 15) if (j-i) % 2 == 0)
    if motif is not None:
        if "rail" in motif:
            start = motif["start"]
            pairs = [(start, start+motif["period"])]
        else:
            pairs = motif_cuts(image, axis, motif)
        require("gapPeriod" not in motif or css_size is not None, "gap search requires CSS size")

    def healed(pair):
        i, j = pair
        return straight(heal_axis(stock[i-16:j+16], 16).swapaxes(0, axis))

    def cost(pair):
        if motif is None or "gapPeriod" not in motif:
            return abs(samples[pair[0]] - samples[pair[1]]).mean()
        # Rank the actual join after the same two filtering passes used for export.
        piece = healed(pair)
        run = dict(kind="run", vertical=vertical, size=css_size)
        candidate = scaled(piece, master_size(piece, css_size), wrap_axes(run))

        def gradient(dpr):
            result = export_part(candidate, run, dpr)
            return seam(np.asarray(result).swapaxes(axis, 1)/255)["gradient"]
        return max(gradient(1), gradient(2))

    start, end = min(pairs, key=cost)
    if motif is not None:
        motif.update(start=start, period=end-start)
    return healed((start, end))


def master_size(image, css_size):
    # Keep the largest native master with integral quarter dimensions.
    size = tuple(min(n - n % 4, 4*v) for n, v in zip(image.size, css_size))
    require(all(n >= 2*v for n, v in zip(size, css_size)), "stock below 2x")
    return size


def tile(image):
    require(image.getchannel("A").getextrema() == (255, 255), "key inside fill crop")
    blur = linear(image.filter(ImageFilter.GaussianBlur(min(image.size) / 12)))
    p = linear(image)
    p *= (blur.mean(axis=(0, 1)) / np.maximum(blur, 1e-6)).clip(.96, 1.04)
    p = heal_axis(heal_axis(p, 32).swapaxes(0, 1), 32).swapaxes(0, 1)
    return straight(balance_edges(p))


def balance_edges(p):
    """Taper only the low-frequency colour offset. Keep the grain independent."""
    n = 32
    weight = (.25 + .25*np.cos(np.arange(n)*np.pi/n))[:, None, None]
    for axis in (p, p.swapaxes(0, 1)):
        offset = gaussian_filter1d(axis[-1, :, :3] - axis[0, :, :3], 8, axis=0, mode="wrap")
        axis[:n, :, :3] += weight * offset
        axis[::-1][:n, :, :3] -= weight * offset
    return p.clip(0, 1)


def frame(crops, size, inset):
    runs = {e:period(crops[e], e in "LR") for e in "TBLR"}
    for factor in (4, 3, 2):
        w, h = (n*factor for n in size)
        x, y = (n*factor for n in inset)
        targets = {e:(x,h-2*y) if e in "LR" else (w-2*x,y) for e in runs}
        if w%4 == h%4 == 0 and all(im.width >= a and im.height >= b
                for e,im in {**crops, **runs}.items() for a,b in [targets.get(e,(x,y))]):
            break
    else:
        raise ValueError("insufficient frame stock")
    require(0 < 2*x < w and 0 < 2*y < h, "bad slice")
    out = Image.new("RGBA", (w, h))
    for edge, pos in (("T", (x, 0)), ("B", (x, h-y)), ("L", (0, y)), ("R", (w-x, y))):
        vertical = edge in "LR"
        target = (x, h-2*y) if vertical else (w-2*x, y)
        run = scaled(runs[edge], target, "y" if vertical else "x")
        out.paste(run, pos)
        # Mode B continues real horizontal paint under the detached caps.
        if not vertical:

            for side, left in (("L", 0), ("R", w-x)):
                corner = ("U" if edge == "T" else "B") + side
                if corner in crops:
                    joint = scaled(crops[corner], (x, y))
                else:
                    require(run.width >= x, "run too narrow for joint")
                    offset = run.width - x if side == "L" else 0
                    joint = run.crop((offset, 0, offset+x, y))
                out.paste(joint, (left, pos[1]))
    return out


@lru_cache(maxsize=4)
def source(path, key, tolerance, holes, hard):
    image = Image.open(path).convert("RGB")
    if not key:
        return image.convert("RGBA")
    require(key in {"#ff00ff","#ff0080","#00ff00"}, "invalid chroma key")
    image = matte(image, key, tolerance, holes)
    # JPEG chroma subsampling leaves coloured edge pixels that cannot
    # satisfy the exact foreground projection in matte(). Unmix residual
    # screen colour only on the 3 px rim connected to the clear mask.
    rim = np.asarray(image.getchannel("A").filter(ImageFilter.MinFilter(7))) == 0
    data = np.array(image)
    pixels = data[rim].astype(float)
    r,g,b,a = pixels.T
    if key == "#00ff00":
        cast = g-np.maximum(r,b)
    else:
        cast = np.minimum(r-g,(b-g)*(2 if key == "#ff0080" else 1))
    spill = np.clip(cast/255,0,1)
    screen = np.array(ImageColor.getrgb(key))
    if key == "#ff0080":
        spill *= key_cast(pixels[:,:3], screen)
    clean = (pixels[:,:3]-spill[:,None]*screen)/np.maximum(1-spill[:,None],.001)
    data[rim] = np.rint(np.column_stack((clean,a*(1-spill)))).clip(0,255).astype("uint8")
    image = Image.fromarray(data)
    if hard:
        alpha = image.getchannel("A")
        image.putalpha(Image.blend(alpha, alpha.filter(ImageFilter.MinFilter(3)), .5))
    image = clean_edges(image, key)
    alpha = image.getchannel("A")
    ring = (np.asarray(alpha) >= 26) & (np.asarray(alpha.filter(ImageFilter.MinFilter(7))) < 26)
    if key == "#ff0080":
        image = rematte_rose(image)
    require(not (ring & key_hue(image, key)).any(), "key hue on silhouette")
    return image


def key_hue(image, key):
    hue, sat, _ = np.asarray(image.convert("RGB").convert("HSV")).transpose(2,0,1)
    target = Image.new("RGB",(1,1),key).convert("HSV").getpixel((0,0))[0]
    distance = abs(hue.astype(float)-target)
    return (np.minimum(distance,255-distance)*360/255 <= 25) & (sat > .3*255)


def rematte_rose(image):
    data = np.array(image)
    alpha = data[...,3]
    rose = key_hue(image, "#ff0080")
    visible = alpha >= 26
    bad = visible & rose & (distance_transform_edt(visible) <= 7)
    if bad.any():
        good = (alpha == 255) & ~rose
        require(good.any(), "no clean rose donor")
        nearest = distance_transform_edt(~good, return_distances=False, return_indices=True)
        data[bad,:3] = data[tuple(nearest[:,bad])][:,:3]
    return Image.fromarray(data)


def black_floor(image):
    rgb = np.asarray(image, dtype=float)[...,:3]
    h, w = rgb.shape[:2]
    y, x = max(1, round(h*.04)), max(1, round(w*.04))
    border = np.ones((h,w), bool)
    border[y:-y,x:-x] = False
    floor = min(float(np.percentile(rgb[border].max(axis=1),99)), POLICY["blackFloorCap"])
    clean = np.rint((rgb-floor) * (255/(255-floor))).clip(0,255).astype("uint8")
    return Image.fromarray(clean).convert("RGBA"), floor


def tone_policy(job, sources, policy):
    """Return the one named paper waiver, otherwise enforce darken-only rest gain."""
    gain = job.get("toneGain")
    if gain is None:
        return None
    require(type(gain) in (float, int), "invalid tone gain")
    if job["kind"] == "face" and job["id"] == "key-face-rest":
        low, high = policy["restGain"]
        require(low <= gain <= high, "rest gain outside bounds")
        return None
    paper = policy["undeadP14"]
    require((job["race"], job["kind"], job["id"]) == ("undead", "fill", "paper-fill")
            and sources == [paper["source"]] and gain == paper["gain"], "unapproved tone gain")
    return paper


def tone(image, gain):
    if gain is None:
        return image
    data = linear(image)
    data[..., :3] *= gain
    require(data.max() <= 1, "tone gain clips paint")
    return straight(data)


def state_tone(image, reference, state):
    def mean_y(pixels):
        return float((zone(pixels,.6,.5)[...,:3] @ [.2126,.7152,.0722]).mean())

    policy = POLICY["stateTone"]
    data = linear(image)
    original = mean_y(data)
    require(original > 0, "black state label zone")
    gain = policy["targets"][state] * mean_y(linear(reference)) / original
    low, high = policy["gain"]
    require(low <= gain <= high, f"{state} gain {gain:.4f} outside {low}–{high}")
    data[...,:3] *= gain
    return straight(data), gain


def wrap_axes(job):
    if job["kind"] == "run":
        return "y" if job.get("vertical") else "x"
    return "xy" if job["kind"] == "fill" else ""


def export_part(image, job, dpr):
    """Filter each slice independently. Never sample a cap in a repeating run."""
    w, h = job["size"]
    size = (w*dpr, h*dpr)
    kind = job["kind"]
    if kind not in {"frame", "divider", "plaque", "glow", "face"} or not job.get("inset"):
        return scaled(image, size, wrap_axes(job))

    x, y = job["inset"]
    if kind == "face":
        from .metrics import face_inset
        face_inset(job["inset"])
    if kind in {"glow", "face"}:
        y = 0  # Keep the registered vertical profile. Only the centre repeats.
    require(0 < 2*x < w and 0 <= 2*y < h and (y > 0) == (kind == "frame"), "bad inset")
    xs = (0, x, w-x, w)
    ys = (0, y, h-y, h) if y else (0, h)
    out = Image.new("RGBA", size)
    for i, (l, r) in enumerate(zip(xs, xs[1:])):
        for j, (t, b) in enumerate(zip(ys, ys[1:])):
            if i == j == 1:  # transparent frame aperture
                continue
            box = (round(l*image.width/w), round(t*image.height/h),
                   round(r*image.width/w), round(b*image.height/h))
            wrap = "x" if i == 1 else "y" if j == 1 else ""
            if job.get("centre") == "stretch":
                wrap = ""
            piece = scaled(image.crop(box), ((r-l)*dpr, (b-t)*dpr), wrap)
            out.paste(piece, (l*dpr, t*dpr))
    return out


def glow_box(kind, registration, size):
    """Map the plate's bright ridge onto the opening, one axis at a time."""
    require(kind == "glow", "only glow plates may register x and y independently")
    ridge, opening, frame = (registration[k] for k in ("ridge", "opening", "frame"))
    box = [0]*4
    scales = []
    for axis in (0, 1):
        a,b = ridge[axis::2]
        u,v = opening[axis::2]
        lo,hi = frame[axis::2]
        require(a < b and lo <= u < v <= hi, "invalid glow registration")
        scale = (b-a)/(v-u)
        scales.append(scale)
        box[axis::2] = [round(a-(u-lo)*scale), round(b+(hi-v)*scale)]
    require(max(scales) / min(scales) <= POLICY["registration"]["scaleRatio"], "glow scale ratio")
    width, height = ((ridge[i+2]-ridge[i])*size[i]/(box[i+2]-box[i]) for i in (0,1))
    aspect = (opening[2]-opening[0])/(opening[3]-opening[1])
    require(abs(width/height/aspect-1) <= .03, "registered glow aspect")
    return box


def glow_widths(image, size):
    """Mean registered FWHM of opposing sides, measured clear of the corners."""
    value = np.asarray(image)[..., :3].max(axis=2)
    widths = []
    for plane, length in zip((value, value.T), size):
        h, w = plane.shape
        profile = gaussian_filter1d(plane[3*h//8:5*h//8].mean(axis=0), 1.5)
        pair = []
        for side in np.array_split(profile, 2):
            peak = side.argmax()
            below = side <= side[peak] / 2
            left = np.flatnonzero(below[:peak])
            right = np.flatnonzero(below[peak:])
            require(left.size and right.size, "missing glow ridge")
            pair.append(peak + right[0] - left[-1])
        widths.append(float(np.mean(pair) * length / w))
    require(max(widths) / min(widths) <= POLICY["registration"]["widthRatio"], "glow FWHM ratio")
    return widths


def master(job, root, *, reference=None):
    kind = job["kind"]
    rail = isinstance(job.get("motif"), dict) and "rail" in job["motif"]
    require("motif" not in job or kind == "run" or
            (rail and kind in {"plaque","divider"} and job.get("inset") and job.get("cuts")),
            "motif is only valid on runs and repeating 3-slice centres")
    if job.get("key"):
        job["key"] = job["key"].lower()
    flip = job.get("flipX", False)
    require(isinstance(flip, bool) and (not flip or kind == "run"), "only runs may flip")
    crops = {}
    for name, spec in job["crops"].items():
        key = job.get("key")
        if kind in {"shade", "glow"}:
            require(not key, "never key a light plate")
        interior = kind in {"face","fill"}
        image = source(root / spec["file"], None if interior else key, job.get("tolerance", 96),
                       tuple(map(tuple, spec.get("holes", []))), job.get("hard", False))
        if flip:
            # Boxes use coordinates on the reoriented sheet, before either band is cut.
            image = image.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        if "registration" in spec:
            require("box" not in spec, "choose registration or box")
            spec["box"] = glow_box(kind, spec["registration"], job["size"])
        l, t, r, b = spec["box"]
        require(0 <= l < r <= image.width and 0 <= t < b <= image.height, "bad crop")
        if isinstance(job.get("cuts"),dict) and "ramps" in job["cuts"]:
            from .keep import shade
            image = shade(image,job["cuts"]["ramps"])
        plate = image
        if kind == "run" and isinstance(job.get("cuts"), dict):
            from .keep import run_stock
            crops[name] = run_stock(image, job)
        else:
            crops[name] = image.crop((l, t, r, b))
        if interior and key:
            rgb = np.asarray(image.convert("RGB"), dtype=np.int16)
            screen = np.array(ImageColor.getrgb(key))
            mask = abs(rgb - screen).max(axis=2) > job.get("tolerance", 96)
            if len(set(screen)) == 3:
                mask |= ~key_cast(rgb, screen, slack=.10)
            require(mask[t:b,l:r].all(), "key inside interior crop")
            if kind == "face":
                job["outline"] = list(Image.fromarray(mask).getbbox())
    w, h = job["size"]
    size = (4*w, 4*h)
    if kind == "frame":
        return frame(crops, job["size"], job["inset"])
    image = crops["part"]
    if kind == "glow":
        image, job["floor"] = black_floor(image)
        if "registration" in job["crops"]["part"]:
            job["fwhm"] = glow_widths(image, job["size"])
    if kind == "face" and job.get("id","").endswith(("-pressed", "-disabled")):
        require(reference is not None, "missing rest face")
        spec = reference["crops"]["part"]
        require(spec["box"] == job["crops"]["part"]["box"], "state and rest crops differ")
        with Image.open(root / spec["file"]) as ref:
            rest = ref.convert("RGBA").crop(spec["box"])
        rest = tone(rest, reference.get("toneGain"))
        image, job["gain"] = state_tone(image, rest, job["id"].rsplit("-",1)[1])
    if kind == "cap" and isinstance(job.get("cuts"), dict):
        from .keep import cap_master
        return cap_master(image, job, plate)
    if kind in {"cap", "ornament", "rhythm", "jewel"}:
        bounds = image.getbbox()
        require(bounds, "empty sprite")
        l,t,r,b = bounds
        if job.get("trim", True):
            l,t = l-4,t-4
            image = image.crop((l,t,r+4,b+4))
        else:
            l,t = 0,0
        if job.get("anchor") is not None:
            ax, ay = job["anchor"]
            job["anchor"] = [(ax-l)/image.width, (ay-t)/image.height]
    if kind == "run":
        stock = list(image.size)
        if rail:
            image = align_rail(image, job, stock)
        if not isinstance(job.get("cuts"), dict):
            image = period(image, job.get("vertical", False), job.get("motif"), job["size"])
        validate_run(job, stock)
    if kind == "fill":
        image = tile(image)
    image = tone(image, job.get("toneGain"))
    if kind == "rhythm" and job.get("gap"):
        # Transparent spacing contributes no paint to the density target.
        gap = job["gap"]
        require(0 < gap < w, "invalid spacing")
        factor = min(4, image.width//(w-gap), image.height//h)
        while factor >= 2 and (w*factor%4 or h*factor%4):
            factor -= 1
        require(factor >= 2, "short rhythm stock")
        out = Image.new("RGBA", (w*factor,h*factor))
        out.paste(scaled(image, ((w-gap)*factor,h*factor)), (gap*factor//2,0))
        if job.get("anchor"):
            ax,ay = job["anchor"]
            job["anchor"] = [round(ax*(w-gap)*factor)+gap*factor//2, round(ay*h*factor)]
        return out
    size = master_size(image, job["size"])
    if kind in {"cap","ornament","rhythm","jewel"} and job.get("anchor"):
        job["anchor"] = [round(a*n) for a,n in zip(job["anchor"],size,strict=True)]
    if kind == "glow":
        rgb = np.asarray(image)[...,:3]
        require(np.percentile(rgb.max(axis=-1),5) <= 2 and rgb.max() > 2, "missing black plate")
    if kind == "shade":
        rgb = np.asarray(image)[..., :3]
        white = np.percentile(rgb, 99, axis=(0, 1))
        require(white.min() >= 230, "missing white plate")
        image = Image.fromarray(np.rint(rgb * (255 / white)).clip(0, 255).astype("uint8")).convert("RGBA")
    if kind in {"fill", "face"}:
        require(image.getchannel("A").getextrema() == (255, 255), "crop to opaque paint")
    if kind in {"divider", "plaque", "glow", "face"} and job.get("inset"):
        end = round(job["inset"][0] * image.width / w)
        a, b = job.get("cuts", (end, image.width-end))
        cap = round(job["inset"][0] * size[0] / w)
        require(0 < a < b < image.width and 0 < 2*cap < size[0], "invalid end caps")
        out = Image.new("RGBA", size)
        for l, r, x, width in [(0,a,0,cap), (a,b,cap,size[0]-2*cap),
                               (b,image.width,size[0]-cap,cap)]:
            piece = image.crop((l,0,r,image.height))
            repeat = l == a and job.get("centre") != "stretch"
            if repeat:
                if kind == "face":
                    # Keep the label zone at native scale and heal with real
                    # neighbouring stock. Place the crossfade within the tile.
                    bleed = min(l, image.width-r, (r-l)//4)
                    stock = linear(image.crop((l-bleed,0,r+bleed,image.height))).swapaxes(0, 1)
                    run = heal_axis(stock, bleed)
                    piece = straight(np.roll(run, len(run)//2, axis=0).swapaxes(0, 1))
                else:
                    if rail:
                        piece = align_rail(piece, job, list(image.size))
                    piece = period(piece, motif=job.get("motif"))
            out.paste(scaled(piece, (width,size[1]), "x" if repeat else ""), (x,0))
        return out
    out = scaled(image, size, wrap_axes(job))
    if kind == "shade":
        data = np.array(out)
        data[[0,-1],:,:3] = data[:,[0,-1],:3] = 255
        return Image.fromarray(data)
    return out
