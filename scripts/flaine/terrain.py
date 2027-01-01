"""Generate Flaine's terrain and winter materials from IGN ground and height rasters."""

import gzip
import json
import numpy as np
from osgeo import gdal
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur, map_coordinates, maximum_filter
from download import cache, origin, radius, tile
from model import out

gdal.UseExceptions()
rng = np.random.default_rng(945)
clip = lambda a: np.clip(a, 0, 1)


def lidar(name):
    # Keep the 1 m source in the central bowl. The outer LiDAR WMS
    # tiles are already sampled on the same 2 m grid used by the app.
    out_grid = np.empty((4608, 4608), dtype="f")
    for j in range(-2, 3):
        for i in range(5):
            if i >= 3 or j < 0:
                raster = np.fromfile(
                    cache / f"outer-{name}-{i}-{j}.bil", "<f4"
                ).reshape(1024, 1024)
            else:
                fine = np.fromfile(cache / f"{name}-{i}-{j}.bil", "<f4").reshape(
                    tile, tile
                )
                raster = (
                    blur(fine, 0.72)[::2, ::2]
                    if name == "MNT"
                    else fine.reshape(1024, 2, 1024, 2).max(axis=(1, 3))
                )
            row = (j + 2) * 1024 - 512
            col = i * 1024
            out_grid[max(0, row) : row + 1024, col : col + 1024] = raster[
                max(0, -row) :, : min(1024, 4608 - col)
            ]
    assert np.isfinite(out_grid).all()
    if name == "MNT":
        assert out_grid.min() > 400 and out_grid.max() < 3100
        return np.pad(out_grid, ((0, 1), (0, 1)), mode="edge")
    return out_grid


def copernicus(dx, dz, step):
    x, y = origin
    pad = step / 2
    data = gdal.Warp(
        "",
        [str(f) for f in sorted(cache.glob("4*.tif"))],
        format="MEM",
        dstSRS="EPSG:2154",
        outputBounds=(x - dx - pad, y - dz - pad, x + dx + pad, y + dz + pad),
        xRes=step,
        yRes=step,
        resampleAlg="cubic",
        dstNodata=-9999,
    ).ReadAsArray()
    assert data.min() > 0
    return data


def prepare():
    h = lidar("MNT")
    base = copernicus(14336, 10240, 16)
    # Estimate local vertical bias against IGN69 on low-slope open high ground.
    sample = h[1536::8, :3073:8]
    ref = base[448:833, 704:1089]
    mask = (sample > 2100) & (np.hypot(*np.gradient(sample)) < 3.2)
    bias = np.median((sample - ref)[mask])
    print("Copernicus local median adjustment (m)", bias, mask.sum(), flush=True)
    base += bias
    np.rint(base * 4).astype("<u2").tofile(out / "heights.bin")
    np.rint(copernicus(43008, 40960, 128) + bias).astype("<u2").tofile(
        out / "outer.bin"
    )
    axis = np.arange(4608 + 1, dtype="f")
    edge = np.minimum(axis, 4608 - axis)
    for i in range(0, len(h), 256):
        y = axis[i : i + 256, None]
        mix = clip(np.minimum(edge[i : i + 256, None], edge[None, :]) / 88)
        coarse = map_coordinates(
            base, np.broadcast_arrays(256 + y / 8, 704 + axis[None, :] / 8), order=1
        )
        h[i : i + 256] = coarse + mix * (h[i : i + 256] - coarse)
    q = np.rint(h * 8).astype("<u2")
    q[:, 1:] -= q[:, :-1]
    (out / "relief.bin").write_bytes(
        gzip.compress(q.tobytes(), compresslevel=6, mtime=0)
    )
    for x, z in [(-44, -1132), (2041, 932), (2088, 972), (2084, 973), (-49, -1389)]:
        print(
            "control",
            x,
            z,
            h[round((z + 6144) / 2), round((x + radius) / 2)],
            flush=True,
        )
    return h[:-1, :-1].copy(), base


def shadows(h, step):
    # Caster at (-480,310,195), matching the close-up directional light.
    shade = h.copy()
    for dx in np.unique(np.geomspace(1, 2700 / step, 62).astype(int)):
        dz = round(dx * 195 / 480)
        view = shade[: len(h) - dz, dx:]
        np.maximum(view, h[dz:, :-dx] - dx * step * 310 / 480, out=view)
    return blur(clip((shade - h) / 4), 1.25)


def winter(h, step, details=None):
    def noise(scale):
        shape = tuple(max(2, round(n / scale)) for n in h.shape)
        a = Image.fromarray(rng.standard_normal(shape, dtype="f"))
        return np.asarray(a.resize(h.shape[::-1], Image.Resampling.BICUBIC))

    dz, dx = np.gradient(h, step)
    slope = np.hypot(dx, dz)
    light = (0.53 + 0.82 * dx - 0.33 * dz) / np.sqrt(1 + slope * slope)
    shade = shadows(h, step)
    crest = np.clip((h - blur(h, 7)) / (step * 2), -1, 1)
    fleck = noise(1)
    grain = noise(5) * 0.6 + noise(24) * 0.4
    rock = clip((slope - 0.61 + grain * 0.14 + fleck * 0.07 + crest * 0.18) * 3.1)
    wood = clip((1850 - h) / 370 + grain * 0.32) * clip(1.7 - slope * 1.6)
    if details is not None:
        wood, piste, shadow = details
        rock *= 1 - piste * 0.93
        shade = np.maximum(shade, shadow)
    else:
        piste = 0
    sun = clip(light * 0.74 + 0.28) * (1 - shade * 0.79)
    value = crest * 13 + fleck * 3 + grain * 5 + piste * 12
    rgb = np.empty((*h.shape, 3), dtype="uint8")
    for c, (sky, beam, stone, needle) in enumerate(
        [(145, 108, 75, 53), (166, 87, 79, 73), (194, 61, 87, 88)]
    ):
        snow = sky + beam * sun + value
        exposed = stone + sun * 55 + grain * 14 + fleck * 13 + crest * 19
        ground = snow * (1 - rock) + rock * exposed
        rgb[:, :, c] = np.clip(
            ground * (1 - wood) + wood * (needle + sun * 36 + fleck * 11), 0, 255
        )
    return Image.fromarray(rgb)


def landuse(h):
    features = json.loads((out / "features.json").read_bytes())
    buildings = json.loads((out / "buildings.json").read_bytes())

    def coords(path):
        return [((x + radius) / 2, (z + 6144) / 2) for x, z in path]

    clear = Image.new("L", h.shape)
    draw = ImageDraw.Draw(clear)
    for poly in json.loads((cache / "clearings.json").read_bytes()):
        draw.polygon(coords(poly), 255)
    for f in features["features"]:
        if f["cat"] == "Slopes" and not f.get("areaOnly"):
            for p in f["paths"]:
                draw.line(coords(p), 255, width=14, joint="curve")
    piste = blur(np.array(clear, dtype="f") / 255, 2)
    for f in features["features"]:
        if f["cat"] == "Lifts":
            for p in f["paths"]:
                draw.line(coords(p), 255, width=6)
    for w, road in features["streets"]:
        draw.line(coords(road), 255, width=w * 3)
    blocks = Image.new("F", h.shape)
    roof = ImageDraw.Draw(blocks)
    for xy, _, _, _, height, _ in buildings["footprints"]:
        poly = coords(zip(xy[::2], xy[1::2]))
        draw.polygon(poly, 255)
        roof.polygon(poly, height)
    canopy = lidar("MNH")
    valid = (
        (canopy > 3)
        & (canopy < 36)
        & (h < 2200)
        & (maximum_filter(np.asarray(clear), 6) == 0)
    )
    canopy *= valid
    wood = blur(clip((canopy - 1) / 7), 0.9) * 0.81
    # Keep dominant crowns at a separation of roughly six metres.
    crowns = canopy + rng.random(h.shape, dtype="f") * 0.6
    y, x = np.where(valid & (crowns == maximum_filter(crowns, 4)))
    trees = np.stack([x * 2 - radius, y * 2 - 6144, np.rint(canopy[y, x])], axis=1)
    # Thin distant stands beyond the lift corridors without losing canopy shading.
    far = (trees[:, 1] < -4500) | (trees[:, 0] > 3700)
    trees = trees[~far | (trees[:, 2] >= 17) | (rng.random(len(trees)) < 0.32)]
    trees.astype("<i2").tofile(out / "trees.bin")
    print(len(trees), "crowns", flush=True)
    cast = np.maximum(np.asarray(blocks), canopy)
    shadow = np.zeros_like(h)
    for dx in range(1, 43):
        dz = round(dx * 195 / 480)
        view = shadow[: len(h) - dz, dx:]
        np.maximum(view, cast[dz:, :-dx] - dx * 2 * 310 / 480, out=view)
    return wood, piste, blur(clip(shadow / 4), 1.1) * 0.68


if __name__ == "__main__":
    h, base = prepare()
    winter(base[:-1, :-1], 16).save(out / "winter.jpg", quality=93)
    wood, pistes, shade = landuse(h)
    # Work in overlapping strips to limit peak memory for the larger terrain.
    bowl = Image.new("RGB", h.shape)
    for row in range(0, len(h), 768):
        a, b = max(0, row - 128), min(len(h), row + 768 + 640)
        piece = winter(h[a:b], 2, (wood[a:b], pistes[a:b], shade[a:b]))
        bowl.paste(piece.crop((0, row - a, len(h), row - a + 768)), (0, row))
    bowl.resize((4096, 4096), Image.Resampling.LANCZOS).save(
        out / "bowl.jpg", quality=92
    )
    # Shade the skyline at native DEM scale, finer than the distant geometry.
    winter(copernicus(43008, 40960, 32), 32).save(out / "skyline.jpg", quality=90)
