"""P18. Measure once on the native plate, then split at shared source boundaries."""
import numpy as np
from PIL import Image
from scipy.signal import find_peaks
from skimage.color import rgb2lab

from .frames import require
from .parts import source, linear, straight, scaled
from .tiles import heal_axis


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
    require(round(anchor*scale) >= bleed, "ornament exceeds common margin")
    cuts = dict(anchor=anchor, sides={})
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
        require(len(valid) >= 2, f"{side}: no usable joint pair")
        start,end = map(int, valid[[0,-1]])
        end -= (end-start)%2  # Split the mortar on an even period for wrap filtering.
        require((end-start)/scale >= 128, f"{side}: short run")
        silhouette = p[:256,l+start:l+end,3]>127
        require(silhouette.any(0).all() and all(np.ptp(s.argmax(0)) <= max(2,round(w*.1))
                for s in (silhouette,silhouette[::-1])), "hardware bump in run")
        for t in (start,end):
            full = p[:256,l+t-round(4*scale):l+t+round(4*scale),3]
            widths = np.median((full>127).sum(0).reshape(2,-1),axis=1)
            require(np.max(abs(widths/(20*scale)-1)) <= .04, "stub or run width")
        cuts["sides"][side] = [round(start/scale),round((r-l-end)/scale)]
        y = 1024-a-w if i%2 else a
        box = [l+start,y,l+end,y+w]
        runs.append((box, vertical, side, lip))
    cell = anchor + max(map(max,cuts["sides"].values()))
    base = dict(component="card", race=job["race"], key=key, hard=True, cuts=cuts)
    base["class"] = "surface"
    jobs = []
    for box,v,side,lip in runs:
        if v:
            box = [box[1],box[0],box[3],box[2]]
        length = box[int(v)+2]-box[int(v)]
        period = round(np.mean([b[2]-b[0] for b,axis,*_ in runs if axis==v])/scale)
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
        jobs.append(dict(base, kind="cap", id="keep-cap-"+corner, size=[cell,cell],
                         bleed=round(bleed/scale,2), trim=False, anchor=[ax-l,ay-t],
                         crops={"part":dict(spec, box=[l,t,r,b])}))
    return jobs


def extent(corner, cuts):
    sides = cuts["sides"]
    a = cuts["anchor"]
    return (a+sides["bottom" if "b" in corner else "top"][int("r" in corner)],
            a+sides["right" if "r" in corner else "left"][int("b" in corner)])


def cap_master(image, job):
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
    job["anchor"] = [(cell-a if k in corner else a)*d for k in "rb"]
    return out


def wrap(plate, box, vertical):
    # Blend only the repeat boundary, using the continuation beyond each cut.
    l,t,r,b = box
    axis = 0 if vertical else 1
    x,y = (0,8) if vertical else (8,0)
    stock = linear(plate.crop((l-x,t-y,r+x,b+y))).swapaxes(0,axis)
    return straight(heal_axis(stock,8).swapaxes(0,axis))
