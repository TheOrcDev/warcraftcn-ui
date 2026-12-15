"""Shared processing and validation for 4x frame exports."""

from io import BytesIO

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFilter, ImageOps


def require(condition, message):
    if not condition:
        raise ValueError(message)


def matte(source, key, tolerance, holes):
    """Flood only the outside and nominated holes. Keep enclosed highlights."""
    require(0 <= tolerance < 128, "invalid key tolerance")
    rgba = np.array(source.convert("RGBA"))
    color = np.array(ImageColor.getrgb(key), dtype=np.float32)
    rgb = rgba[:, :, :3].astype(np.float32)
    distance = np.max(abs(rgb - color), axis=2)
    mask = ImageOps.expand(Image.fromarray((distance <= tolerance).astype("uint8")), 1, 1)
    ImageDraw.floodfill(mask, (0, 0), 2)
    for x, y in holes:
        require(0 <= x < source.width and 0 <= y < source.height, "hole outside source")
        require(mask.getpixel((x + 1, y + 1)), "hole is not key color")
        ImageDraw.floodfill(mask, (x + 1, y + 1), 2)
    clear = np.asarray(mask)[1:-1, 1:-1] == 2
    rgba[clear] = 0
    # Undo key spill on blended pixels bordering a removed region.
    rim = np.asarray(
        Image.fromarray(clear.astype("uint8")).filter(ImageFilter.MaxFilter(7))
    ).astype(bool)
    rim &= distance > tolerance
    edge = rim & (distance < 220)
    alpha = np.maximum(distance[edge] / 255, 1 / 255)
    rgba[edge, :3] = np.clip(color + (rgb[edge] - color) / alpha[:, None], 0, 255)
    rgba[edge, 3] = np.rint(rgba[edge, 3] * alpha)
    # For saturated keys, suppress residual excess over the opposite channels.
    high = color == 255
    if high.any() and (color == 0).any():
        colors = rgba[rim, :3].astype(float)
        excess = colors[:, high].min(axis=1) - colors[:, color == 0].max(axis=1)
        colors[:, high] -= np.maximum(excess, 0)[:, None]
        rgba[rim, :3] = colors
    return Image.fromarray(rgba)


def resize(image, size):
    """One linear-light Lanczos pass on premultiplied planes."""
    if image.size == size:
        return image.copy()
    pixels = np.asarray(image, dtype=np.float32) / 255
    rgb, alpha = pixels[:, :, :3], pixels[:, :, 3:]
    linear = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    planes = np.concatenate((linear * alpha, alpha), axis=2)
    result = np.stack(
        [
            np.asarray(Image.fromarray(p).resize(size, Image.Resampling.LANCZOS))
            for p in planes.transpose(2, 0, 1)
        ],
        axis=2,
    )
    alpha = np.clip(result[:, :, 3:], 0, 1)
    linear = np.clip(result[:, :, :3] / np.maximum(alpha, 1e-6), 0, 1)
    rgb = np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055)
    return Image.fromarray(np.rint(np.concatenate((rgb, alpha), axis=2) * 255).astype("uint8"))


def assemble(image, size, inset, crops):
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
            crop = image.crop((left, top, left + w, top + h))
            # Average along straight stock so repeats can clip at any pixel.
            profile = resize(crop, (1 if col == 1 else dw, 1 if row == 1 else dh))
            frame.paste(profile.resize((dw, dh), Image.Resampling.NEAREST), (xs[col], ys[row]))
    return frame


def audit_frame(image, inset):
    y, x = inset
    a = np.asarray(image.convert("RGBA"))[:, :, 3]
    require(a[y:-y, x:-x].max() <= 1, "paint inside aperture")
    for band in (a[:y], a[-y:]):
        for corner in (band[:, :x], band[:, -x:]):
            require((corner >= 128).mean() >= 0.5, "underpainted corner")
    for band in (a[:y, x:-x], a[-y:, x:-x], a[y:-y, :x].T, a[y:-y, -x:].T):
        require((band.max(axis=0) >= 128).all(), "broken frame band")


def export(image, fmt, kib):
    require(fmt in ("PNG", "WEBP"), "choose PNG or WebP")
    data = BytesIO()
    image.save(data, fmt, quality=82, method=6, optimize=True)
    require(data.tell() <= kib * 1024, f"{data.tell()} bytes exceeds {kib} KiB")
    return data.getvalue()
