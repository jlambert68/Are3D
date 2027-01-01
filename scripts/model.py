import json, re, math, collections, xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import map_coordinates, gaussian_filter
from shapely.geometry import Polygon, LineString
from shapely.ops import linemerge

data = json.load(open("/tmp/1.json"))["elements"]
xml = ET.parse("/tmp/osmxml")
nodes = {
    n.get("id"): dict(lat=float(n.get("lat")), lon=float(n.get("lon")))
    for n in xml.iter("node")
}
for w in xml.iter("way"):
    if w.find("tag[@k='railway'][@v='funicular']") != None:
        data.append(
            dict(
                type="way",
                id=w.get("id"),
                geometry=[nodes[n.get("ref")] for n in w.findall("nd")],
                tags={"name": "Å33 - Bergbanan", "aerialway": "funicular"},
            )
        )
W, H = 7168, 5120


def local(p):
    return (round((p["lon"] - 13.035) * 50000), round((63.411 - p["lat"]) * 111320))


def pixels(g):
    return [(W // 2 + x // 4, H // 2 + y // 4) for x, y in g]


def geometry(e):
    return [local(p) for p in e.get("geometry", []) if p]


def mask():
    return Image.new("L", (W, H))


wood, water, clear, road = mask(), mask(), mask(), mask()
features = {}
buildings = []
footprints = []
pylons = []
pistes = mask()
streets = []


def add(cat, name, kind, g, ref="", level="", approx=False):
    if not g:
        return
    key = (cat, name.lower(), ref, g[0] if len(g) == 1 else None)
    if key not in features:
        features[key] = dict(
            cat=cat, name=name, kind=kind, ref=ref, level=level, paths=[], approx=approx
        )
    f = features[key]
    if len(g) > 1 or not f["paths"]:
        f["paths"].append(g)
    if approx:
        f["approx"] = True
    if level and not f["level"]:
        f["level"] = level


refs = {
    1: "Byspåret",
    2: "Hamrebacken",
    3: "Mullfjällsbacken",
    4: "Träningsbacken",
    5: "SkiStar Snow Park",
    6: "Träningsbacken Puckeln",
    7: "Torpbacken",
    8: "Dalbacken",
    9: "Leråbacken",
    11: "Englandsbacken",
    12: "Gunnilbacken",
    13: "Vildmarksstigen",
    14: "Tegebacken",
    15: "Tegesvängen",
    16: "Tegeleden",
    17: "Minitege",
    18: "Fjällbacken",
    19: "Bergesvängen",
    20: "Lillåleden",
    36: "Ripleden",
    39: "Rödhaken",
    44: "Rödbranten",
    50: "Bräckeleden",
    78: "VM leden",
    80: "Tusenmetersbacken",
    83: "Tväråvalvsbacken",
    101: "Tottbryggan",
    111: "Hermelinbacken",
    112: "Björnbacken",
    114: "Vargenbacken",
    115: "Lokattsbacken",
    116: "Mårdbacken",
    117: "Nallebacken",
    118: "Järvbacken",
    119: "Järvsvängen",
    120: "Björnlandet",
    121: "Örnleden",
    122: "Örnbacken",
    123: "Getvalsbacken",
}
grades = {
    str(i): k
    for k, nums in enumerate(
        [
            [1, 7, 8, 17, 31, 37, 38, 39, 85, 111, 114, 115, 116, 117, 121, 122],
            [
                11,
                12,
                13,
                16,
                18,
                19,
                20,
                32,
                33,
                34,
                36,
                40,
                43,
                46,
                47,
                48,
                49,
                50,
                78,
                82,
                84,
                87,
                88,
                90,
                101,
                104,
                105,
                106,
                107,
                109,
                112,
                118,
                119,
                120,
                123,
            ],
            [
                2,
                3,
                4,
                9,
                14,
                15,
                35,
                41,
                42,
                44,
                55,
                57,
                58,
                60,
                72,
                73,
                74,
                75,
                76,
                77,
                80,
                81,
                83,
                86,
                89,
                102,
                103,
                108,
                110,
            ],
            [6, 56, 59, 71, 79],
        ]
    )
    for i in nums
}
suggest = {
    36166783: 83,
    36166787: 50,
    315322000: 50,
    32647687: 116,
    32647705: 122,
    213557267: 115,
    32647675: 118,
    1443001329: 117,
    1433880554: 123,
    32647647: 121,
}
parents = {
    m["ref"]: e["tags"]
    for e in data
    if e["type"] == "relation" and e.get("tags", {}).get("piste:type") == "downhill"
    for m in e["members"]
}
for e in data:
    t = e.get("tags", {})
    n = t.get("name", "")
    g = geometry(e)
    land = t.get("landuse")
    nat = t.get("natural")
    if t.get("aerialway") == "pylon" and e["type"] == "node":
        pylons.append(local(e))
    piste = (
        t.get("piste:type") == "downhill"
        and t.get("area") == "yes"
        and t.get("piste:grooming") != "backcountry"
    )
    if piste or nat in ("water", "wood") or land == "forest":
        canvas = pistes if piste else water if nat == "water" else wood
        if e["type"] == "relation":
            for role in ["outer", "inner"]:
                parts = [
                    geometry(m)
                    for m in e["members"]
                    if m.get("role") == role and len(geometry(m)) > 1
                ]
                if not parts:
                    continue
                lines = linemerge(parts)
                for l in getattr(lines, "geoms", [lines]):
                    if l.is_closed:
                        ImageDraw.Draw(canvas).polygon(
                            pixels(l.coords), 255 if role == "outer" else 0
                        )
        elif len(g) > 2 and g[0] == g[-1]:
            ImageDraw.Draw(canvas).polygon(pixels(g), 255)
    if e["type"] == "relation":
        continue
    if e["type"] == "node":
        g = [local(e)]
    if not g:
        continue
    x, y = np.mean(g, axis=0).round().astype(int).tolist()
    if abs(x) > 11000 or abs(y) > 7400:
        continue
    a = t.get("amenity")
    tour = t.get("tourism")
    shop = t.get("shop")

    def poi(c, k):
        add(c, n or k.replace("_", " ").title(), k, [(x, y)])

    if a in ("restaurant", "bar", "pub", "cafe", "fast_food", "biergarten"):
        poi("Dining", a)
    if (
        tour
        in (
            "hotel",
            "hostel",
            "guest_house",
            "motel",
            "apartment",
            "wilderness_hut",
            "chalet",
        )
        and n
    ):
        poi("Lodging", tour)
    if nat == "peak" and n:
        poi("Peaks", "peak")
    if shop and n:
        poi("Shops", shop)
    if a in (
        "toilets",
        "parking",
        "pharmacy",
        "clinic",
        "ski_school",
        "shelter",
        "charging_station",
    ) and (a != "parking" or n or t.get("access") != "private"):
        poi("Services", a)
    if len(g) < 2:
        continue
    pix = pixels(g)
    if "building" in t and len(g) > 3:
        box = Polygon(g).minimum_rotated_rectangle
        if box.geom_type == "Polygon" and box.area > 16:
            p, q, r = list(box.exterior.coords)[:3]
            footprints.append(
                [
                    [
                        v
                        for pt in e["geometry"]
                        if pt
                        for v in (
                            round((pt["lon"] - 13.035) * 50000, 1),
                            round((63.411 - pt["lat"]) * 111320, 1),
                        )
                    ],
                    t["building"],
                    t.get("roof:shape", ""),
                    t.get("building:levels", ""),
                    t.get("height", ""),
                    t.get("roof:height", ""),
                ]
            )
            buildings.append(
                [
                    round(box.centroid.x),
                    round(box.centroid.y),
                    round(math.dist(p, q)),
                    round(math.dist(q, r)),
                    round(math.atan2(q[1] - p[1], q[0] - p[0]), 2),
                    (
                        int(float(t.get("building:levels", "2")) * 3)
                        if t.get("building:levels", "2").isdigit()
                        else 6
                    ),
                ]
            )
            ImageDraw.Draw(clear).polygon(pix, 255)
    if t.get("highway") in (
        "trunk",
        "primary",
        "secondary",
        "tertiary",
        "unclassified",
        "residential",
        "service",
        "living_street",
        "track",
    ):
        w = (
            3
            if t["highway"] in ("trunk", "primary", "secondary")
            else 1 if t["highway"] in ("service", "track") else 2
        )
        streets.append([w, g])
        ImageDraw.Draw(road).line(pix, 200 if w > 1 else 120, w)
        ImageDraw.Draw(clear).line(pix, 255, w + 3)
    lift = t.get("aerialway")
    if lift and lift not in ("station", "zip_line") and y > -6000:
        if not n:
            n = "ÅR1 - Rullband Rödkullen" if x > 0 else "DR2 - Rullband Tegefjäll"
        if n.startswith("Tusen"):
            n = "H28 - " + n
        code, n = re.split(" (?:- )?", n, maxsplit=1)
        add("Lifts", n, lift, g, code)
        if "aerialway:occupancy" in t:
            features[("Lifts", n.lower(), code, None)]["seats"] = int(
                t["aerialway:occupancy"]
            )
        ImageDraw.Draw(clear).line(pix, 255, 4)
    p = t.get("piste:type", "")
    if p and t.get("area") != "yes" and y > -6100:
        t = {**parents.get(e["id"], {}), **t}
        ref = t.get("piste:ref", t.get("ref", ""))
        name = t.get("piste:name", t.get("name", ""))
        d = t.get("piste:difficulty", "")
        if p.startswith("downhill") or p in ["alpine", "snow_park"]:
            m = re.match(r"(\d+) (.*)", name)
            if m:
                ref, name = m.groups()
            if not ref:
                ref = next(
                    (str(i) for i, v in refs.items() if v.lower() == name.lower()), ""
                )
            if name == "Vargbacken":
                ref = "114"
            if name == "Bräckevägen":
                ref = "50"
            if name == "Björnenvägen":
                ref = "105"
            if name == "Långsvängen Lågzon":
                ref = "34"
            if name == "VM-vägen":
                ref = "78"
            if not ref and e["id"] in suggest:
                ref = str(suggest[e["id"]])
            if ref.isdigit():
                name = refs.get(int(ref), name)
            off_piste = d == "freeride" or t.get("piste:grooming") == "backcountry"
            if off_piste:
                fallback = "Freeride " if d == "freeride" else "Ski link "
                add("OffPiste", name or fallback + str(e["id"])[-4:], "freeride", g)
            elif name == "Skutan till Huså":
                # This section is tagged classic, and continues outside the map.
                add("Trails", name, "piste", g)
            elif name or ref:
                add(
                    "Slopes",
                    name or "Piste " + ref,
                    p,
                    g,
                    ref,
                    (
                        ["Green", "Blue", "Red", "Black"][grades.get(ref, 0)]
                        if ref in grades
                        else "Other"
                    ),
                    e["id"] in suggest or ref == "50",
                )
            else:
                add(
                    "Trails",
                    "Ski link " + str(e["id"])[-4:],
                    p,
                    g,
                    "",
                    dict(
                        novice="Green",
                        easy="Blue",
                        intermediate="Red",
                        advanced="Black",
                    ).get(d, "Other"),
                )
            if not off_piste:
                width = int(t["width"]) if t.get("width", "").isdigit() else 28
                ImageDraw.Draw(pistes).line(
                    pix, 255, max(2, round(width / 4)), joint="curve"
                )
        else:
            add("Trails", name or p.title() + " " + str(e["id"])[-4:], p, g)
for e in data:
    if e["type"] == "relation" and e.get("tags", {}).get("name") == "Tottbryggan":
        for m in e["members"]:
            add("Slopes", "Tottbryggan", "downhill", geometry(m), "101", "Blue")
for r, x, y in [
    (119, 13.165, 63.386),
    (115, 13.152, 63.389),
    (117, 13.156, 63.389),
    (121, 13.171, 63.385),
    (123, 13.12, 63.406),
]:
    if not any(f["ref"] == str(r) for f in features.values()):
        add(
            "Slopes",
            refs[r],
            "downhill",
            [local(dict(lon=x, lat=y))],
            str(r),
            ["Green", "Blue"][grades[str(r)]],
            True,
        )
add(
    "Lifts",
    "Vesslan Rullband Björnen",
    "magic_carpet",
    [local(dict(lon=13.153, lat=63.388))],
    "BR1",
    "",
    True,
)
# The OSM polygons around the ravines delimit areas, not downhill lines.
# Supplement with approximate local points from the cited Freeride maps.
# Never connect these to adjacent routes or cut a piste through the forest.
for route in json.loads(
    Path(__file__).with_name("ravines.json").read_text(encoding="utf-8")
):
    name = route["name"]
    key = ("OffPiste", name.lower(), "", None)
    if key not in features:
        add("OffPiste", name, "freeride", route["line"], approx=True)
        features[key]["guide"] = {"slug": route["source"], "drop": route["drop"]}
    if "labelAt" in route:
        features[key]["labelAt"] = route["labelAt"]
    features[key]["group"] = "Ravinerna"
for f in features.values():
    if f["cat"] == "OffPiste" and f["name"] == "Susabäcken":
        f["group"] = "Ravinerna"

print(
    len(buildings),
    collections.Counter(f["cat"] for f in features.values()),
    set(grades) - set(f["ref"] for f in features.values()),
)
json.dump(
    dict(
        features=list(features.values()),
        buildings=buildings,
        footprints=footprints,
        pylons=pylons,
        streets=streets,
    ),
    open("public/are.json", "w"),
    separators=(",", ":"),
    ensure_ascii=False,
)
for k in ("wood", "water", "clear", "road", "pistes"):
    globals()[k].save("/tmp/" + k + ".png")
