"""Shared processing and validation for 4x frame exports."""

from hashlib import sha256
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFilter, ImageOps


def require(condition, message):
    if not condition:
        raise ValueError(message)


def key_cast(rgb, color, slack=.22):
    # For keys with a distinct middle channel, match its position along
    # the chroma axis. A simple R > G test also catches warm bark on rose.
    low, mid, high = np.argsort(color)
    if color[low] < color[mid] < color[high]:
        target = (color[mid]-color[low]) / (color[high]-color[low])
        span = rgb[...,high]-rgb[...,low]
        middle = rgb[...,mid]-rgb[...,low]
        return (middle > 0) & (span > middle) & (abs(middle-target*span) <= slack*span)
    return (rgb[...,color == color.max()].min(axis=-1) >
            rgb[...,color == color.min()].max(axis=-1))


def matte(source, key, tolerance, holes):
    """Flood only the outside and nominated holes. Keep enclosed highlights."""
    require(0 <= tolerance < 128, "invalid key tolerance")
    rgba = np.array(source.convert("RGBA"))
    color = np.array(ImageColor.getrgb(key), dtype=np.float32)
    rgb = rgba[:, :, :3].astype(np.float32)
    distance = np.max(abs(rgb - color), axis=2)
    keyed = distance <= tolerance
    if len(set(color)) == 3:
        keyed &= key_cast(rgb, color, slack=.10)
    mask = ImageOps.expand(Image.fromarray(keyed.astype("uint8")), 1, 1)
    ImageDraw.floodfill(mask, (0, 0), 2)
    for x, y in holes:
        require(0 <= x < source.width and 0 <= y < source.height, "hole outside source")
        require(mask.getpixel((x + 1, y + 1)), "hole is not key color")
        ImageDraw.floodfill(mask, (x + 1, y + 1), 2)
    clear = np.asarray(mask)[1:-1, 1:-1] == 2
    rgba[clear] = 0
    # Only unmix a one-pixel fringe with a measurable key cast and a
    # matching foreground sample across the edge. Neutral keys lack a
    # chromatic signal, so keep their non-key pixels untouched.
    if color.max() == color.min():
        return Image.fromarray(rgba)
    rim = np.asarray(Image.fromarray(clear).filter(ImageFilter.MaxFilter(3)))
    ys, xs = np.nonzero(rim & ~keyed & (rgba[:, :, 3] == 255))
    pixels = rgb[ys, xs]
    spill = key_cast(pixels, color)
    for y, x in zip(ys[spill], xs[spill], strict=True):
        delta = rgb[y, x] - color
        best = 2.0  # Allow for quantization of the composite.
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            if not (0 <= y - dy < source.height and 0 <= x - dx < source.width):
                continue
            if not clear[y - dy, x - dx]:
                continue
            iy, ix = y + dy, x + dx
            if not (0 <= iy < source.height and 0 <= ix < source.width):
                continue
            foreground = rgb[iy, ix]
            if rgba[iy, ix, 3] != 255 or key_cast(foreground, color):
                continue
            # Project onto the key-to-foreground line. Reject a bad fit instead
            # of interpreting changes in the painted color as transparency.
            vector = foreground - color
            alpha = (delta @ vector) / max(vector @ vector, 1)
            error = abs(delta - alpha * vector).max()
            if 0 < alpha < 0.99 and error < best:
                best = error
                recovered = color + delta / alpha
                rgba[y, x, :3] = np.rint(recovered).clip(0, 255)
                rgba[y, x, 3] = np.rint(255 * alpha)
    return Image.fromarray(rgba)


def resize(image, size, wrap=""):
    """One linear-light Lanczos pass on premultiplied planes."""
    if image.size == size:
        out = np.array(image.convert("RGBA"))
        out[out[:, :, 3] == 0, :3] = 0
        return Image.fromarray(out)
    pixels = np.asarray(image, dtype=np.float32) / 255
    rgb, alpha = pixels[:, :, :3], pixels[:, :, 3:]
    linear = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    planes = np.concatenate((linear * alpha, alpha), axis=2)
    box = None
    if wrap:
        # Keep the source rectangle exact even for a fractional reduction.
        x, y = (int(np.ceil(3*n/d)) if a in wrap else 0
                for a,n,d in zip("xy",image.size,size))
        planes = np.pad(planes, ((y,y),(x,x),(0,0)), mode="wrap")
        box = (x,y,x+image.width,y+image.height)
    result = np.stack(
        [
            np.asarray(Image.fromarray(p).resize(size, Image.Resampling.LANCZOS, box=box))
            for p in planes.transpose(2, 0, 1)
        ],
        axis=2,
    )
    alpha = np.clip(result[:, :, 3:], 0, 1)
    linear = np.clip(result[:, :, :3] / np.maximum(alpha, 1e-6), 0, 1)
    rgb = np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055)
    out = np.rint(np.concatenate((rgb, alpha), axis=2) * 255).astype("uint8")
    out[out[:, :, 3] == 0, :3] = 0
    return Image.fromarray(out)


def assemble(image, size, inset, crops, *, robust=False):
    width, height = size
    y, x = inset
    require(width > 2 * x > 0 and height > 2 * y > 0, "invalid aperture")
    frame = Image.new("RGBA", size)
    xs, ys = (0, x, width - x, width), (0, y, height - y, height)
    for row, names in enumerate([("UL", "T", "UR"), ("L", None, "R"), ("BL", "B", "BR")]):
        for col, name in enumerate(names):
            if not name:
                continue
            left, top, w, h = crops[name]
            require(
                0 <= left <= image.width - w and 0 <= top <= image.height - h,
                name + " bounds",
            )
            dw, dh = xs[col + 1] - xs[col], ys[row + 1] - ys[row]
            require(
                w >= dw * (1 if col == 1 else 2) and h >= dh * (1 if row == 1 else 2),
                name + " lacks source density",
            )
            if row != 1 and col != 1:
                require(100 * abs(w * dh - h * dw) <= min(w * dh, h * dw),
                        name + " corner aspect must match inset within 1%")
            crop = image.crop((left, top, left + w, top + h))
            if robust and (row == 1 or col == 1):
                # Median stock profile keeps isolated rivets and bands out of repeats.
                axis = 0 if row == 1 else 1
                strip = np.median(np.asarray(crop), axis=axis, keepdims=True)
                crop = Image.fromarray(np.rint(strip).astype("uint8"))
            # Average along straight stock so repeats can clip at any pixel.
            profile = resize(crop, (1 if col == 1 else dw, 1 if row == 1 else dh))
            frame.paste(profile.resize((dw, dh), Image.Resampling.NEAREST), (xs[col], ys[row]))
    return frame


def audit_frame(image, inset):
    y, x = inset
    require(image.width > 2 * x > 0 and image.height > 2 * y > 0, "invalid aperture")
    a = np.asarray(image.convert("RGBA"))[:, :, 3]
    require(a[y:-y, x:-x].max() <= 1, "paint inside aperture")
    for band in (a[:y], a[-y:]):
        for corner in (band[:, :x], band[:, -x:]):
            require((corner >= 128).mean() >= 0.5, "underpainted corner")
    for band in (a[:y, x:-x], a[-y:, x:-x], a[y:-y, :x].T, a[y:-y, -x:].T):
        require((band.max(axis=0) >= 128).all(), "broken frame band")


# Only the exact recipes shipped in 0328221 predate join validation.
# The digest includes both hashes, so every retake must pass both checks.
_frozen = set(Path(__file__).with_name("pre-join.sha256").read_text().split())


def audit_joins(image, inset, row):
    if sha256(",".join(row.values()).encode()).hexdigest() in _frozen:
        return
    y, x = inset
    a = np.asarray(image.getchannel("A"))
    for name, band, boundary, depth in (
        ("top", a[:y], x, "corner_height"),
        ("bottom", a[-y:], x, "corner_height"),
        ("left", a.T[:x], y, "corner_width"),
        ("right", a.T[-x:], y, "corner_width"),
    ):
        left, top, right, bottom = map(int, row[name].split())
        thickness = bottom - top if depth == "corner_height" else right - left
        require(thickness == int(row[depth]), f"{name} corner/strip scale mismatch")
        # Compare both endpoints at half alpha, allowing half a CSS pixel
        # of natural variation on a painted edge at 4x density.
        for side in (band, band[:, ::-1]):
            paint = side[:, boundary - 1:boundary + 1] >= 128
            require(paint.any(axis=0).all(), f"{name} empty corner join")
            for edge in (paint, paint[::-1]):
                first, second = edge.argmax(axis=0)
                require(abs(first - second) <= 2, f"{name} corner join {first} vs {second}")


def export(image, fmt, kib, *, quality=82):
    require(fmt in ("PNG", "WEBP"), "choose PNG or WebP")
    data = BytesIO()
    image.save(data, fmt, quality=quality, method=6, optimize=True)
    require(data.tell() <= kib * 1024, f"{data.tell()} bytes exceeds {kib} KiB")
    return data.getvalue()
