"""Measure eight oriented Card joins per rendered surface. Coordinates in CSS pixels."""
import json

import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter1d
from skimage.color import rgb2lab, deltaE_ciede2000

from .frames import require


def lip(profile, d):
    light = profile[:,0]
    peak = 13*d + light[13*d:21*d].argmax()
    above = light > light[peak]-10
    lo = hi = peak
    while lo and above[lo-1]:
        lo -= 1
    while hi+1 < len(light) and above[hi+1]:
        hi += 1
    return np.array([(lo+hi+1)/(2*d), (hi-lo+1)/d, light[peak]])


def measure(rgb, mask, d, cut):
    x = cut*d
    def profile(start, end):
        return rgb2lab(smooth[:,x+start*d:x+end*d].mean(1))
    smooth = uniform_filter1d(rgb,3,axis=1)
    a,b = profile(-3,-1),profile(1,3)
    band = slice(6*d,26*d)
    def boundaries(offset):
        alpha = mask[:,x+offset*d:x+(offset+2)*d].mean(1)
        y = np.flatnonzero(alpha > .5)
        require(len(y) and y[0] and y[-1]<len(alpha)-1, "missing or clipped band")
        return np.array([y[0], y[-1]+1])/d
    outer,inner = abs(boundaries(-3)-boundaries(1))
    centre,width,brightness = abs(lip(a[6*d:],d)-lip(b[6*d:],d))
    face = abs((rgb2lab(rgb[band,x-d:x].mean(1))[:,0]-rgb2lab(rgb[band,x-4*d:x-2*d].mean(1))[:,0]).mean())
    return dict(outer=outer, inner=inner, centre=centre, thickness=width, brightness=brightness,
                delta=deltaE_ciede2000(a[band],b[band]).mean(),
                light=abs((a[band,0]-b[band,0]).mean()), face=face)


def audit(directory, limits):
    info = json.loads((directory/"joins.json").read_text())
    d = info["dpr"]
    require(d in (1,2), "bad DPR")
    rgb = np.asarray(Image.open(directory/"cards.png").convert("RGB"))
    mask = 255-np.asarray(Image.open(directory/"mask.png").convert("L"))
    results, internal = {}, []
    for i,w in enumerate((320,360,480,640,960)):
        for j,tile in enumerate(("stone","paper")):
            region = np.s_[(300*i+14)*d:(300*i+286)*d, (1000*j+14)*d:(1000*j+26+w)*d]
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
                for end,cut in enumerate(ends):
                    step = -1 if end else 1
                    label = f"{tile}/{w}/{side}/{end}"
                    results[label] = measure(raw[:,::step],coverage[:32*d,::step],d,cut+6)
    require(len(results)==80 and internal and np.isfinite(internal).all(), "incomplete Card grid")
    median = float(np.median(internal))
    bounds = dict(limits, delta=min(median, limits["delta"]))
    failed = [name for name,row in results.items()
              if any(not (0 <= row[k] <= v) for k,v in bounds.items())]
    worst = {k:round(float(max(row[k] for row in results.values())),3) for k in limits}
    print(info["race"], d, "median", round(median,3), "worst", worst, "failed", len(failed))
    (directory/"results.json").write_text(json.dumps(dict(bounds=bounds, results=results, failed=failed)))
    return failed
