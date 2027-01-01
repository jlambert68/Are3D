"""Reconcile the operator's winter sectors with OSM paths and resort listings."""

import csv
import math
import re
import unicodedata
from pathlib import Path
from shapely.geometry import LineString
from shapely.ops import linemerge


def table(name):
    with Path(__file__).with_name(name + ".tsv").open() as f:
        return list(csv.DictReader(f, delimiter="\t"))


def key(name):
    return re.sub("[^a-z0-9]", "", unicodedata.normalize("NFD", name.lower()))


# Match operator signs, old OSM names and common search spellings.
names = {
    "Méphisto inférieure": ["Méphisto", "Mephisto lower"],
    "Méphisto supérieure": ["Mephisto upper"],
    "Stade de slalom": ["Stade"],
    "La Forêt": ["Forêt"],
    "Grands Vans": ["Grand Vans"],
    "Les Cascades": ["Cascades", "Piste des Cascades", "Sixt"],
    "Télébenne": ["Télébenne de Flaine Supérieur"],
    "Quartz Park": ["Ze Quartz Park", "Quartz"],
    "Urban Zone": ["Urban’Z", "Balacha Park"],
    "Funny Slope": ["Tourmaline Boarder", "Boardercross"],
    "Ballacha": ["Balacha"],
    "L’Arbaron": ["Arbaron fond"],
    "Lindars Nord": ["Lindars"],
    "Grandes Platières": ["DMC", "DMC des Grandes Platières"],
}
# No standalone centerline in the snapshot. Show the area or the access point.
areas = {
    "Funny Slope": (278, -1730),
    "Quartz Park": (1504, -540),
    "Au fil de l’Aup bas": (-433, -997),
    "Au fil de l’Aup haut": (-895, -473),
    "Montée d’Aujon nocturne": (-433, -997),
    "Montée du Lapiaz": (-210, -944),
    "Montée des Lindars": (719, 850),
    "Montée des Platières": (719, 850),
    "Montée des Grands Vans par Vernant": (-634, -2872),
}


def slopes(ways):
    by_name = {}
    for way_id, t, pts in ways:
        if len(pts) < 2 or pts[0] == pts[-1] or t.get("area") == "yes":
            continue
        name = t.get("piste:name") or t.get("name", "")
        kind = t.get("aerialway") or t.get("piste:type")
        # An unnamed red continuation starts at the end of Azurite.
        if way_id == "30791535":
            name = "Azurite"
        if name == "Stade" and pts[0][1] < -3000:
            continue
        if name == "Piste des Cascades":
            continue  # short parallel connection at Sixt
        if name == "Diablotin" and kind == "downhill":
            # OSM groups three signed sections. Divide at shared junctions,
            # preserving the actual geometry and marking the association.
            a, b = [
                min(range(len(pts)), key=lambda i: math.dist(pts[i], p))
                for p in [(-103, -412), (-24, -640)]
            ]
            assert 0 < a < b < len(pts) - 1
            by_name[kind, "calcite"] = [(way_id, t, pts[a : b + 1])]
            by_name[kind, "diable"] = [(way_id, t, pts[b:])]
            pts = pts[: a + 1]
        if name:
            by_name.setdefault((kind, key(name)), []).append((way_id, t, pts))
    for row in table("winter"):
        n, k = row["name"], row["kind"]
        cat = (
            "Slopes"
            if k == "downhill"
            else "Trails" if k in ("nordic", "skitour") else "Lifts"
        )
        aliases = names.get(n, [])
        f = dict(
            name=n,
            kind=k,
            cat=cat,
            zone=row["sector"],
            aliases=aliases + [row["operator"]],
            ref="",
            uid=k + "-" + key(n),
        )
        if row["grade"]:
            f["level"] = row["grade"]
        if n in areas or k == "nordic":
            f.update(paths=[[areas.get(n, (-1493, -1920))]], areaOnly=True)
        else:
            matches = next(
                (by_name[k, key(x)] for x in [n] + aliases if (k, key(x)) in by_name),
                None,
            )
            if not matches:
                raise ValueError("Missing operator feature " + n)
            f["osmWays"] = [int(i) for i, t, p in matches]
            if cat == "Lifts":
                assert len(matches) == 1
                _, tags, path = matches[0]
                f["paths"] = [path]
                capacity = int(tags.get("aerialway:occupancy", "0"))
                if 1 <= capacity <= 16:
                    f["seats"] = capacity
                if n == "Grandes Platières":
                    f["doubleCable"] = True
                if n == "Télébenne":
                    f["openCabin"] = True
                if k == "magic_carpet":
                    f["covered"] = True
            else:
                joined = linemerge([LineString(p) for _, _, p in matches])
                f["paths"] = [
                    list(p.coords) for p in getattr(joined, "geoms", [joined])
                ]
                if n in ("Diablotin", "Calcite", "Diable", "Azurite"):
                    f["approx"] = True
        yield f


# Additional published businesses without a precise entrance coordinate.
# Positions indicate only the district or facility named in the listing.
extras = [
    ("Restaurant du Golf", "restaurant", (-1510, -1970)),
    ("Bistro Le Refuge", "restaurant", (-1120, -1620)),
    ("Auberge de Vernant", "restaurant", (-634, -2872)),
    ("Le White Pub", "pub", (-280, -1240)),
    ("Pizzeria Chez Lili", "restaurant", (-205, -1230)),
    ("BAM Pub", "pub", (-220, -1240)),
]


def dining(pois, project):
    osm = {key(f["name"]): f for f in pois}
    for venue in table("dining"):
        name = venue["name"]
        osm.pop(key("Restaurant le Bauhaus" if name == "Le Bauhaus" else name), None)
        x, z = project(float(venue["lon"]), float(venue["lat"]))
        kind = {
            "bar-du-rockypop-flaine": "bar",
            "munchies-bar": "bar",
            "black-side-cafe": "cafe",
        }.get(venue["slug"], "restaurant")
        aliases = {
            "Chez Pierrot": ["Pizzeria Chez Pierrot"],
            "Rocky Buffet": ["RockyPop Flaine Buffet"],
            "1967": ["Le 1967"],
        }.get(name, [])
        for label in {"Le Lapiaz": ["La Cascade"], "La Joyeuse": ["Les Covagnes"]}.get(
            name, []
        ):
            previous = osm.get(key(label))
            if previous and math.dist(previous["paths"][0][0], (x, z)) < 6:
                aliases.append(osm.pop(key(label))["name"])
        yield dict(
            name=name,
            cat="Dining",
            kind=kind,
            paths=[[(x, z)]],
            ref="",
            listing=venue["slug"],
            aliases=aliases,
            uid="venue-" + venue["slug"],
            summerOnly=venue["listing"] == "summer",
        )
    for f in osm.values():
        f["uid"] = "osm-" + key(f["name"])
        yield f
    for name, kind, point in extras:
        if key(name) not in osm:
            yield dict(
                name=name,
                cat="Dining",
                kind=kind,
                paths=[[point]],
                ref="",
                approx=True,
                uid="venue-" + key(name),
            )
