"""Fuse ArcticDEM with the surrounding elevation grid and encode scanline deltas."""

import gzip
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates


def prepare():
    base = np.fromfile("public/heights.bin", "<u2").reshape(1281, 1793)
    h = np.load("/tmp/arctic.npy") - np.load("/tmp/geoid.npy")
    classes = np.load("/tmp/world.npy")
    # Estimate ground below canopy and buildings. Reject high residuals in
    # successive local fits, preserving the unfiltered rock faces above treeline.
    ground = gaussian_filter(h, 6)
    for radius in (5, 4, 3):
        ground = gaussian_filter(np.minimum(h, ground + 0.3), radius)
    built = (classes == 50) | (classes == 10)
    strength = gaussian_filter(built.astype("f"), 4)
    strength = np.maximum(strength, np.clip((820 - h) / 380, 0, 0.85))
    h = gaussian_filter(h, 0.72) * (1 - strength) + ground * strength
    assert np.isfinite(h).all() and h.min() > 300 and h.max() < 1500
    # Feather the outer 256 m back onto the exact bilinear parent surface.
    for i in range(0, len(h), 256):
        y, x = np.mgrid[i : min(i + 256, len(h)), : h.shape[1]]
        mix = np.clip(
            np.minimum(np.minimum(x, 7680 - x), np.minimum(y, 4096 - y)) / 128, 0, 1
        )
        coarse = (
            map_coordinates(base.astype("f"), [384 + y / 8, 448 + x / 8], order=1) / 4
        )
        h[i : i + 256] = coarse + mix * (h[i : i + 256] - coarse)
    quantized = np.rint(h * 8).astype("<u2")
    quantized[:, 1:] -= quantized[:, :-1]
    with open("public/relief.bin", "wb") as file:
        file.write(gzip.compress(quantized.tobytes(), compresslevel=6, mtime=0))
    np.save("/tmp/filtered", h)


if __name__ == "__main__":
    prepare()
