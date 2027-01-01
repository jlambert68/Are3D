"""Cache source data separately from the Swedish pipeline. Run from repo root."""

from pathlib import Path
import concurrent.futures
import json
import time
import requests

cache = Path("/tmp/flaine")
cache.mkdir(exist_ok=True)
origin = (986000, 6550500)
radius = 3072
tile = 2048


def fetch(name, url, size=None):
    out = cache / name
    if out.exists() and (not size or out.stat().st_size == size):
        return
    for attempt in range(4):
        try:
            r = requests.get(url, headers={"User-Agent": "Are3DMap/1.0"}, timeout=120)
            r.raise_for_status()
            if size and len(r.content) != size:
                raise ValueError(r.content[:200])
            out.write_bytes(r.content)
            print(name, len(r.content), flush=True)
            return
        except (requests.RequestException, ValueError):
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))


def grid(task, tile=tile, prefix=""):
    name, i, j = task
    x = origin[0] - radius + tile * i
    y = origin[1] + radius - tile * j
    layer = f"IGNF_LIDAR-HD_{name}_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93"
    # Pixel centers match integer Lambert-93 coordinates across tile boundaries.
    b = f"{x-.5},{y-tile+.5},{x+tile-.5},{y+.5}"
    fetch(
        f"{prefix}{name}-{i}-{j}.bil",
        f"https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS={layer}&STYLES=&CRS=EPSG:2154&BBOX={b}&WIDTH={tile}&HEIGHT={tile}&FORMAT=image/x-bil%3Bbits%3D32",
        tile * tile * 4,
    )


def subdivide(task):
    import numpy as np

    name, i, j = task
    out = cache / f"{name}-{i}-{j}.bil"
    if out.exists():
        return
    size = tile // 2
    pieces = []
    for y in range(j * 2, j * 2 + 2):
        row = []
        for x in range(i * 2, i * 2 + 2):
            grid((name, x, y), size, "sub-")
            row.append(
                np.fromfile(cache / f"sub-{name}-{x}-{y}.bil", "<f4").reshape(
                    size, size
                )
            )
        pieces.append(row)
    np.block(pieces).tofile(out)


# Outer sectors use the same LiDAR products requested at 2 m spacing.
def outer_grid(task):
    name, i, j = task
    x = origin[0] - radius + tile * i
    y = origin[1] + radius - tile * j
    layer = f"IGNF_LIDAR-HD_{name}_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93"
    b = f"{x-1},{y-tile+1},{x+tile-1},{y+1}"
    fetch(
        f"outer-{name}-{i}-{j}.bil",
        f"https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS={layer}&STYLES=&CRS=EPSG:2154&BBOX={b}&WIDTH=1024&HEIGHT=1024&FORMAT=image/x-bil%3Bbits%3D32",
        1024 * 1024 * 4,
    )


if __name__ == "__main__":
    fetch(
        "osm.xml",
        "https://api.openstreetmap.org/api/0.6/map?bbox=6.655,45.965,6.735,46.025",
    )
    for lat in [45, 46]:
        east = f"Copernicus_DSM_COG_10_N{lat}_00_E007_00_DEM"
        fetch(
            f"{lat}E7.tif",
            f"https://copernicus-dem-30m.s3.amazonaws.com/{east}/{east}.tif",
        )
        key = f"Copernicus_DSM_COG_10_N{lat}_00_E006_00_DEM"
        fetch(
            f"{lat}.tif", f"https://copernicus-dem-30m.s3.amazonaws.com/{key}/{key}.tif"
        )
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        list(
            pool.map(
                subdivide,
                [(n, i, j) for n in ("MNT", "MNH") for j in range(3) for i in range(3)],
            )
        )

    for name, bounds in [
        ("north", "6.645,46.018,6.724,46.045"),
        ("lower", "6.718,45.975,6.800,46.028"),
        ("upper", "6.723,46.025,6.800,46.059"),
    ]:
        fetch(name + ".xml", "https://api.openstreetmap.org/api/0.6/map?bbox=" + bounds)
    fetch(
        "outer-buildings.json",
        "https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&SRSNAME=EPSG:2154&BBOX=982900,6547400,992150,6556650,EPSG:2154&outputFormat=application/json",
    )
    bd = json.loads((cache / "outer-buildings.json").read_bytes())
    assert bd["numberReturned"] == bd["numberMatched"]
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(
            pool.map(
                outer_grid,
                [
                    (n, i, j)
                    for n in ("MNT", "MNH")
                    for j in range(-2, 3)
                    for i in range(5)
                    if i >= 3 or j < 0
                ],
            )
        )
