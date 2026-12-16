"""Half-offset a clean 2x crop and feather its own bleed across both cuts."""

import numpy as np
from PIL import Image

from .frames import require, resize


def heal_axis(stock, bleed):
    # The stock includes bleed beyond both ends of the repeat. Half-offset
    # the core so the discontinuity lands in the middle, away from the wrap.
    n = len(stock) - 2 * bleed
    require(0 < 2 * bleed < n and n % 2 == 0, "invalid repeat or bleed")
    half = n // 2
    shifted = np.roll(stock[bleed:-bleed], half, axis=0)
    # Continue the original paint through the join from each direction.
    t = (np.arange(2 * bleed) + .5) / (2 * bleed)
    weight = (.5 - .5 * np.cos(t * np.pi))[:, None, None]
    shifted[half - bleed:half + bleed] = (
        stock[-2 * bleed:] * (1 - weight) + stock[:2 * bleed] * weight
    )
    return np.roll(shifted, -half, axis=0)


def swatch(image, box, size, key, bleed=32):
    left, top, right, bottom = box
    width, height = size
    require(right - left == 2 * width and bottom - top == 2 * height, "tile needs 2x stock")
    require(min(left, top, image.width - right, image.height - bottom) >= bleed,
            "bleed outside source")
    crop = image.crop((left - bleed, top - bleed, right + bleed, bottom + bleed))
    rgb = np.asarray(crop.convert("RGB"), dtype=np.float32)
    high, low = (1, 2) if key == "ffff00" else (2, 1)
    cast = np.minimum(rgb[:, :, 0], rgb[:, :, high]) - rgb[:, :, low]
    require(cast.max() < 150, "key inside swatch or bleed")
    rgb /= 255
    linear = np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)
    joined = heal_axis(heal_axis(linear, bleed).swapaxes(0, 1), bleed).swapaxes(0, 1)
    srgb = np.where(joined <= .0031308, joined * 12.92, 1.055 * joined ** (1 / 2.4) - .055)
    master = np.rint(srgb * 255).clip(0, 255).astype("uint8")
    # Give the Lanczos kernel real neighbours across all four edges.
    padded = np.pad(master, ((8, 8), (8, 8), (0, 0)), mode="wrap")
    filtered = resize(Image.fromarray(padded).convert("RGBA"), (width + 8, height + 8))
    return Image.fromarray(master), filtered.crop((4, 4, width + 4, height + 4))
