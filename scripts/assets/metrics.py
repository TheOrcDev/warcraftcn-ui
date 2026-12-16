"""Measurements on decoded straight-alpha sRGB, with RGB and alpha in [0,1]."""
import numpy as np
from scipy import ndimage as ndi
from .frames import require
from skimage.metrics import structural_similarity
from skimage.color import deltaE_ciede2000, rgb2hsv, rgb2lab

def luminance(rgb):
    linear = np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055)**2.4)
    return linear @ [.2126, .7152, .0722]

def contrast(a, b):
    return (np.maximum(a, b) + .05) / (np.minimum(a, b) + .05)

def zone(rgb, width, height):
    h, w = rgb.shape[:2]
    dx, dy = round((1-width)*w/2), round((1-height)*h/2)
    return rgb[dy:h-dy, dx:w-dx]

def color(hexcode):
    return np.array(list(bytes.fromhex(hexcode.lstrip("#"))))/255

def text_metrics(rgb, mode, inks):
    patch = zone(rgb, .7, .7) if mode in {"dark","light"} else zone(rgb,.6,.5)
    lab = rgb2lab(patch)
    level = lab[...,0]
    y = luminance(patch)
    bg = np.percentile(y, 5 if mode == "light" else 95)
    values = {key:contrast(bg,luminance(color(ink))) for key,ink in inks.items()}
    if mode in {"dark","light","rest"}:
        low, high = np.percentile(level, [5,95])
        values["labelSpread" if mode == "rest" else "spread"] = high-low
        values["feature"] = abs(level-ndi.gaussian_filter(level,3)).max()
    if mode in {"dark","light"}:
        values[mode] = level.mean()
    if mode == "disabled":
        values["chroma"] = np.linalg.norm(lab[...,1:],axis=-1).mean()
    return values, y.mean()

def repetition(rgb, radius):
    # Circular correlation of one period equals the central tile of a 3×3 mosaic.
    y = rgb2lab(rgb)[...,0]
    power = abs(np.fft.fft2(y-y.mean()))**2
    corr = np.fft.fftshift(np.fft.ifft2(power).real)
    h, w = y.shape
    yy, xx = np.ogrid[:h, :w]
    far = (yy-h//2)**2 + (xx-w//2)**2 > radius**2
    # Find peaks before excluding the centre. Masking first would create a
    # false peak where a broad, steadily falling central lobe meets the mask.
    peaks = corr == ndi.maximum_filter(corr, size=5, mode="wrap")
    return corr[far & peaks].max(initial=0) / max(corr.max(), 1e-10)

def seam(strip, *, decoded=False, origin=0, flat_fill_below=None):
    # The encoder may freely change RGB where alpha is zero.
    if decoded and strip.shape[1] < 48:
        return None  # too few internal block boundaries
    rgb = strip[..., :3] * strip[..., 3:4]
    diff = abs(np.diff(rgb, axis=1)).mean(axis=(0, 2))
    typical = max(diff.mean(), 1e-8)
    jump = abs(rgb[:, 0] - rgb[:, -1]).mean()
    result = dict(jump=(jump-diff[[0, -1]].mean())*255, gradient=jump/typical)
    # A quiet fill can have a large ratio even when the join is below one
    # channel level. Use the actual wrap difference, before subtracting noise.
    if decoded and flat_fill_below is not None and diff.mean()*255 < flat_fill_below:
        return dict(jump=result["jump"], wrap=jump*255)
    if decoded:
        result["blockP90"] = np.percentile(diff[(15-origin) % 16::16], 90)/typical
    return result

def face_inset(inset):
    require(all(type(v) is int for v in inset), "face insets must be whole CSS pixels")
    return inset

def strips(pixels, job, dpr):
    """Pair each strip with its device-pixel origin on the encoded repeat axis."""
    kind = job["kind"]
    if kind == "frame" or (kind == "glow" and job.get("inset")):
        x, y = (v*dpr for v in job["inset"])
        bands = edges(pixels, job["inset"], dpr)
        if job["class"] == "control":
            return {"top": (bands[0], x), "bottom": (bands[2], x)}  # vertical sides stretch
        return dict(zip(("top","left","bottom","right"), zip(bands, (x, y, x, y))))
    if kind == "run":
        return {"run": (pixels.swapaxes(0, 1) if job.get("vertical") else pixels, 0)}
    if kind in {"plaque", "divider", "face"} and job.get("inset"):
        inset = face_inset(job["inset"]) if kind == "face" else job["inset"]
        if kind == "face" and job.get("centre") == "stretch":
            return {}  # One continuous plank, no wrap boundary.
        x = inset[0]*dpr
        return {"centre": (pixels[:, x:-x], x)}
    if kind == "fill":
        return {"x": (pixels, 0), "y": (pixels.swapaxes(0, 1), 0)}
    return {}

def pre_seams(image, job, dpr):
    return {name: seam(strip) for name, (strip, _) in strips(np.asarray(image)/255, job, dpr).items()}

def silhouette(strip):
    alpha = strip[..., 3] >= .5
    start = alpha.argmax(axis=0)
    end = len(alpha)-alpha[::-1].argmax(axis=0)
    return max(np.ptp(start), np.ptp(end)) if alpha.any(axis=0).all() else len(alpha)

def edges(pixels, inset, dpr):
    x, y = (v*dpr for v in inset)
    return (pixels[:y, x:-x], pixels[y:-y, :x].swapaxes(0, 1),
            pixels[-y:, x:-x][::-1], pixels[y:-y, -x:].swapaxes(0, 1)[::-1])

def painted_rows(band):
    # Corner overhang adds transparent padding on either side of the paint.
    rows = np.flatnonzero((band[..., 3] > .5).any(axis=1))
    return band[rows[0]:rows[-1]+1] if len(rows) else band[:0]

def light_ratio(bands, fraction):
    levels = []
    for band in bands:
        painted = painted_rows(band)
        if not len(painted):
            return 0
        rim = painted[:max(1, round(len(painted)*fraction))]
        values = rgb2lab(rim[..., :3])[..., 0][rim[..., 3] > .5]
        levels.append(values.mean() if len(values) else 0)
    return sum(levels[:2]) / max(sum(levels[2:]), 1e-8)

def halo(pixels, key, width, opacity, saturation, angle, dpr):
    rgb, alpha = pixels[..., :3], pixels[..., 3]
    if not (alpha < opacity).any():
        return dict(fringe=0, delta=0, rise=0)
    distance = ndi.distance_transform_edt(alpha >= opacity)
    rim = (distance > 0) & (distance <= width)
    if not rim.any():
        return dict(fringe=0, delta=100, rise=max(alpha.shape))
    h, s, _ = rgb2hsv(rgb[rim]).T
    hue = rgb2hsv(color(key))[0]*360
    fringe = (abs((h*360-hue+180) % 360 - 180) <= angle) & (s > saturation)
    # Match the translucent edge to the closest solid paint, including
    # one-pixel cores. Going deeper can cross the outline into another material.
    depth, idx = ndi.distance_transform_edt(alpha < 1, return_indices=True)
    boundary = (alpha >= opacity) & (alpha < .99)
    rise = ndi.distance_transform_edt(alpha < .9)[alpha > .1].max(initial=0)
    if not boundary.any():
        return dict(fringe=fringe.sum(), delta=0, shift=0, rise=rise)
    boundary &= depth <= 2*dpr
    if not boundary.any() or not (alpha == 1).any():
        return dict(fringe=fringe.sum(), delta=100, rise=rise)
    lab = rgb2lab(rgb)
    outer, core = lab[boundary], lab[tuple(idx[:, boundary])]
    delta = deltaE_ciede2000(outer, core)
    direction = rgb2lab(color(key))[1:]
    direction /= np.linalg.norm(direction)
    # A gold outline fading to neutral has no positive magenta component.
    shift = np.maximum(outer[:,1:] @ direction, 0) - np.maximum(core[:,1:] @ direction, 0)
    return dict(fringe=fringe.sum(), delta=delta.mean(), shift=shift.mean(), rise=rise)

def highlights(pixels):
    rgb = pixels[..., :3]
    visible = pixels[..., 3] > .5
    white = visible & (rgb == 1).all(axis=2)
    return dict(bright=(rgb2lab(rgb)[..., 0][visible] > 92).sum()/max(1, visible.sum()),
                clipped=ndi.minimum_filter(white, size=2, mode="constant").any())

def fill_retention(before, after):
    """Compare the exact RGB input to WebP with the decoded tile or face."""
    ref, decoded = (np.asarray(im.convert("RGB")) / 255 for im in (before, after))
    delta = deltaE_ciede2000(rgb2lab(ref), rgb2lab(decoded))
    return dict(ssim=float(structural_similarity(ref, decoded, channel_axis=-1, data_range=1)),
                meanDelta=float(delta.mean()), p95Delta=float(np.percentile(delta, 95)))

def sharpness(image):
    y = np.asarray(image.convert("L"), dtype=float)
    # WebP may replace RGB in fully transparent pixels. Zero them exactly
    # as the pre-encode Lanczos output does.
    y[np.asarray(image)[...,3] == 0] = 0
    return ndi.laplace(y)[1:-1,1:-1].var()

def black_plate(rgb, targets):
    hue, sat, value = rgb2hsv(rgb).transpose(2,0,1)
    background = ndi.distance_transform_edt(value < .05) > .1*rgb.shape[1]
    paint = (value >= .05) & ~((value > .9) & (sat < .15))
    if not background.any() or not paint.any():
        return dict(black=255, hue=180)
    hot = paint & (value >= np.percentile(value[paint], 95))
    # Distance to the shorter hue arc between the two painted endpoints.
    start, end = rgb2hsv(np.array([color(targets[0]), color(targets[-1])]))[:,0]*360
    span = (end-start+180)%360-180
    offset = abs((hue[hot]*360-start-span/2+180)%360-180)
    return dict(black=rgb[background].max(initial=0)*255,
                hue=max(0, np.percentile(offset, 95)-abs(span)/2))

def white_plate(rgb):
    return dict(white=255*min(rgb[[0,-1]].min(),rgb[:,[0,-1]].min(),zone(rgb,.2,.2).min()),
                tint=np.linalg.norm(rgb2lab(rgb)[...,1:],axis=-1).mean())

def run_lighting(lit, shaded, dpr):
    # Vertical runs arrive transposed. Compare the same outer material
    # across the pair, excluding the gold lip on the inside of either run.
    def outer(strip):
        rim = painted_rows(strip)[:3*dpr]
        paint = rim[rim[...,3] > .5, :3]
        return rgb2lab(paint)[:,0].mean() if len(paint) else np.nan
    return outer(lit) / max(outer(shaded[::-1]), 1e-8)

def bevels(pixels, dpr, *, gem=None):
    alpha = pixels[...,3] > .5
    inset = ndi.distance_transform_edt(np.pad(alpha, 1))[1:-1,1:-1]
    dy,dx = np.gradient(inset)
    lab = rgb2lab(pixels[...,:3])
    level = lab[...,0]
    rim = alpha & (inset <= 3*dpr)
    if gem:
        # Keep the silhouette normals intact while masking the lit stone.
        low, high = gem["hue"]
        a, b = lab[...,1], lab[...,2]
        hue = np.degrees(np.arctan2(b, a)) % 360
        rim &= ~((hue > low) & (hue < high) & (np.hypot(a, b) > gem["chroma"]))
    lit, dark = level[rim & (dx+dy > 0)], level[rim & (dx+dy < 0)]
    return lit.mean()/max(dark.mean(),1e-8) if lit.size and dark.size else 0


def cap_lighting(caps, dpr):
    """Orient every corner as UL and compare like material at the stub cuts."""
    def rim(p):
        strip = p[:, -6*dpr:]
        opaque = strip[..., 3] > .5
        valid = opaque.sum(axis=0) >= 3*dpr
        mask = valid & opaque & (opaque.cumsum(axis=0) <= 3*dpr)
        require(mask.any(), "missing opaque cap stub")
        return float(rgb2lab(strip[mask, :3])[:, 0].mean())

    h, v = {}, {}
    for corner, p in caps.items():
        if "r" in corner:
            p = p[:, ::-1]
        if "b" in corner:
            p = p[::-1]
        h[corner], v[corner] = rim(p), rim(p.swapaxes(0, 1))
    require(min(h["bl"], h["br"], v["ur"], v["br"]) > 0, "black cap stub")
    return dict(tbLeft=h["ul"]/h["bl"], tbRight=h["ur"]/h["br"],
                lrTop=v["ul"]/v["ur"], lrBottom=v["bl"]/v["br"],
                bevel=float(bevels(caps["ul"], dpr)))


def cap_pass(values, policy):
    limits = policy["capLight"]
    sides = values["lrTop"], values["lrBottom"]
    return (min(values["tbLeft"], values["tbRight"]) >= limits["top"]
            and min(sides) >= limits["side"]
            and (values["bevel"] >= policy["bounds"]["lighting"][0]
                 or max(sides) >= limits["strongSide"]))


def centre_feature(strip, kind):
    """Look for a repeating mark in the central 40% of the panel between the bevels."""
    h = len(strip)
    margin = round(h * .3)
    panel = strip[margin:h-margin]
    level = np.ma.array(rgb2lab(panel[..., :3])[..., 0], mask=panel[..., 3] <= .5)
    if kind == "divider":
        # A divider has no text panel. Check the shaft along its length so
        # its continuous light and shadow stripes aren't counted as marks.
        level = np.ma.median(level, axis=0, keepdims=True)
    # Normalize the blur over painted neighbours only. Transparent RGB
    # must not contribute even indirectly to the score of a nearby pixel.
    def blur(values):
        return ndi.gaussian_filter(values, 3, mode=("reflect", "wrap"))
    valid = ~np.ma.getmaskarray(level)
    baseline = blur(level.filled(0)) / np.maximum(blur(valid.astype(float)), 1e-12)
    return np.abs(level.data - baseline)[valid].max(initial=0.)


def piece_light(job, sources, file, policy):
    key = f'{job["race"]}/{job["id"]}'
    rule = policy["pieceLighting"].get(key)
    if rule and rule["kind"] == job["kind"] and sources == [rule["source"]]:
        export = rule.get(f'{file["dpr"]}x')
        if export and export["sha256"] == file["sha256"]:
            return export["lighting"]
    return policy["bounds"]["lighting"][0]
