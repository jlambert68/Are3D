"""Check the shipped grid against 1 m source tiles and draw the coverage."""

from collections import Counter
import gzip
import json
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates
from download import cache, radius, tile
from model import out
from inventory import table

grid = np.frombuffer(gzip.decompress((out / "relief.bin").read_bytes()), "<u2")
grid = grid.reshape(4609, 4609).cumsum(axis=1, dtype=np.uint16).astype("f") / 8
features = json.loads((out / "features.json").read_bytes())["features"]


def heights(points):
    return map_coordinates(
        grid, (np.asarray(points).T[::-1] + np.array([[6144], [3072]])) / 2, order=1
    )


def check():
    winter = table("winter")
    directory = table("dining")
    assert len(winter) == 99 and len(directory) == 27
    assert sum(v["listing"] == "winter" for v in directory) == 25
    assert Counter(
        (r["kind"], r["name"], r["sector"], r["grade"]) for r in winter
    ) == Counter(
        (f["kind"], f["name"], f["zone"], f.get("level", ""))
        for f in features
        if f["cat"] in ("Slopes", "Trails", "Lifts")
    )
    assert Counter((r["slug"], r["name"]) for r in directory) == Counter(
        (f["listing"], f["name"]) for f in features if f.get("listing")
    )
    named = [f for f in features if f.get("uid")]
    assert len(set(f["uid"] for f in named)) == len(named)
    assert Counter(f["kind"] for f in features if f["cat"] == "Lifts") == {
        "chair_lift": 9,
        "platter": 8,
        "gondola": 3,
        "magic_carpet": 3,
    }
    assert len({f["name"] for f in features if f["cat"] == "Dining"}) == 52
    assert {
        f["name"] for f in features if f["cat"] == "Slopes" and f.get("areaOnly")
    } == {"Funny Slope", "Quartz Park"}
    assert {
        f["name"] for f in features if f["cat"] == "Slopes" and f.get("approx")
    } == {"Azurite", "Calcite", "Diable", "Diablotin"}
    print(Counter(f["cat"] for f in features))
    for f in features:
        if f["cat"] not in ("Slopes", "Trails", "Lifts"):
            continue
        for path in f["paths"]:
            assert (len(path) == 1) == bool(f.get("areaOnly")), f["name"]
            assert all(-3072 <= x < 6144 and -6144 <= z < 3072 for x, z in path), f[
                "name"
            ]
            if len(path) == 1:
                continue
            assert np.all(heights(path) > 600)
            if f["name"] in ("Les Cascades", "Serpentine"):
                print(
                    f["name"],
                    round(np.linalg.norm(np.diff(path, axis=0), axis=1).sum()),
                    "m",
                    heights([path[0], path[-1]]),
                )
    assert sum(f["cat"] == "Slopes" and not f.get("areaOnly") for f in features) == 63
    # Compare against a regular 7 m sample, rotating through even and odd pixels.
    errors = []
    for j in range(3):
        for i in range(3):
            data = np.fromfile(cache / f"MNT-{i}-{j}.bil", "<f4").reshape(tile, tile)
            y, x = np.mgrid[0:tile:7, 0:tile:7]
            points = np.stack(
                (x + i * tile - radius, y + j * tile - radius), axis=-1
            ).reshape(-1, 2)
            inside = np.max(np.abs(points), axis=1) < radius - 176
            errors.append(np.abs(data[y, x].flatten() - heights(points))[inside])
    errors = np.concatenate(errors)
    print(
        "Processed vs source (metres)",
        len(errors),
        "median and p95",
        np.percentile(errors, [50, 95]),
    )
    lift = next(
        f for f in features if f["cat"] == "Lifts" and f["name"] == "Grandes Platières"
    )["paths"][0]
    run = next(f for f in features if f["name"] == "Serpentine")["paths"][0]
    stations = heights([lift[0], lift[-1]])
    assert 1580 < stations[0] < 1620 and 2460 < stations[1] < 2490
    assert np.linalg.norm(np.subtract(run[0], lift[-1])) < 100
    print(
        "Station elevations",
        stations,
        "Serpentine endpoints",
        heights([run[0], run[-1]]),
    )
    print(
        "Total asset bytes", sum(f.stat().st_size for f in out.iterdir() if f.is_file())
    )


def coverage():
    x, y, right, bottom = -3072, -6144, 6144, 3072
    body = [
        f'<rect x="{x}" y="{y}" width="{right-x}" height="{bottom-y}" fill="white" stroke="#899ab4" stroke-width="14" stroke-dasharray="55 35"/>'
    ]
    for f in features:
        if f["cat"] == "Dining" or f.get("areaOnly"):
            x, z = f["paths"][0][0]
            color = "#984bb8" if f["cat"] == "Dining" else "#bd491d"
            body.append(f'<circle cx="{x}" cy="{z}" r="32" fill="{color}"/>')
            continue
        if f["cat"] not in ["Slopes", "Lifts"]:
            continue
        color = (
            "#bd491d"
            if f.get("approx")
            else "#81a8cd" if f["cat"] == "Slopes" else "#283f5a"
        )
        if f["name"] in ("Serpentine", "Les Cascades"):
            color = "#007d69"
        for path in f["paths"]:
            points = " ".join(f"{x:.0f},{z:.0f}" for x, z in path)
            body.append(
                f'<polyline points="{points}" stroke="{color}" stroke-width="19" fill="none"/>'
            )
    svg = (
        """<svg xmlns="http://www.w3.org/2000/svg" width="640" height="704" viewBox="0 0 640 704">
<title>Flaine coverage, north up</title>
<rect width="640" height="704" fill="#eaf1f8"/>
<g transform="translate(220 426) scale(.064)">"""
        + "".join(body)
        + """</g>
<g font-family="sans-serif" font-size="15" font-weight="600">
<text x="20" y="24" fill="#283f5a">Flaine · 9.22 km terrain grid</text>
<text x="560" y="24" fill="#283f5a">N ↑</text>
<text x="20" y="632" fill="#283f5a">Dashed line shows the 2 m terrain boundary</text>
<text x="20" y="660" fill="#bd491d">Estimated / pin</text>
<text x="160" y="660" fill="#007d69">Serpentine · Cascades</text>
<text x="350" y="660" fill="#476e96">Other pistes</text>
<text x="470" y="660" fill="#283f5a">Lifts</text>
<text x="530" y="660" fill="#984bb8">Dining</text>
<text x="20" y="686" font-size="12" font-weight="400" fill="#435971">© OpenStreetMap contributors · ODbL 1.0 · January 2027 · For coverage review only</text>
</g></svg>"""
    )
    Path("docs/flaine-coverage.svg").write_text(svg + "\n")


if __name__ == "__main__":
    check()
    coverage()
