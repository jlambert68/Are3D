"""Lambert-93 vector import for the Flaine map."""

import collections
import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path
from osgeo import osr
from shapely.geometry import Polygon, LineString, box
from inventory import slopes, dining
from download import cache, origin

osr.UseExceptions()
out = Path("public/flaine")
out.mkdir(exist_ok=True)
boundary = box(-2910, -6090, 5930, 2900)


def write(name, data):
    (out / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))


def buildings():
    blocks, footprints = [], []
    for f in json.loads((cache / "outer-buildings.json").read_bytes())["features"]:
        p = f["properties"]
        if p["etat_de_l_objet"] != "En service":
            continue
        for ring, *_ in f["geometry"]["coordinates"]:
            poly = Polygon([(x - origin[0], origin[1] - y) for x, y, *_ in ring])
            if not poly.is_valid or poly.area < 8 or not boundary.contains(poly):
                continue
            poly = poly.simplify(0.35)
            rect = poly.minimum_rotated_rectangle
            x, z = rect.centroid.coords[0]
            a, b, c = list(rect.exterior.coords)[:3]
            w, d = math.dist(a, b), math.dist(b, c)
            yaw = math.atan2(b[1] - a[1], b[0] - a[0])
            coords = [
                round(v, 1) for point in list(poly.exterior.coords)[:-1] for v in point
            ]
            # BD TOPO heights reference the low eave. Prefer roof altitude on slopes.
            ground = p["altitude_minimale_sol"]
            roof = p["altitude_maximale_toit"]
            levels = p["nombre_d_etages"]
            height = p["hauteur"] or (levels or 1) * 3
            if ground and roof and 2.4 < roof - ground < 65:
                height = roof - ground
            height = round(max(2.5, min(60, height)), 1)
            flat = poly.area > 315 or height > 12
            # Station buildings have much taller internal spans than apartments.
            station = (
                min(math.dist((x, z), p) for p in [(-44, -1132), (2041, 932)]) < 25
                and poly.area > 550
            )
            floors = 2 if station else max(1, round(height / 3.15))
            blocks.append(
                [round(x, 1), round(z, 1), round(w, 1), round(d, 1), round(yaw, 4)]
            )
            footprints.append(
                [
                    coords,
                    "station" if station else "block" if flat else "chalet",
                    "flat" if flat else "gabled",
                    floors,
                    height,
                    0,
                ]
            )
    write("buildings.json", dict(buildings=blocks, footprints=footprints))
    print(len(blocks), "buildings")


def extract():
    source, target = osr.SpatialReference(), osr.SpatialReference()
    source.ImportFromEPSG(4326)
    source.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    target.ImportFromEPSG(2154)
    transform = osr.CoordinateTransformation(source, target)
    # Merge overlapping extracts by OSM type and ID, including way nodes beyond the bbox.
    elements = {}
    for file in ("osm", "north", "lower", "upper"):
        for el in ET.parse(cache / (file + ".xml")).getroot():
            if el.tag in ("node", "way"):
                elements[el.tag, el.get("id")] = el

    def project(lon, lat):
        x, y, _ = transform.TransformPoint(lon, lat)
        return (round(x - origin[0], 1), round(origin[1] - y, 1))

    points = {
        n.get("id"): project(float(n.get("lon")), float(n.get("lat")))
        for n in elements.values()
        if n.tag == "node"
    }
    features, streets, pylons = [], [], []
    clearings = []
    ways = []
    venues = []

    def add(cat, name, kind, paths, **kwargs):
        features.append(
            dict(cat=cat, name=name, kind=kind, paths=paths, ref="", **kwargs)
        )

    for el in elements.values():
        tags = {i.get("k"): i.get("v") for i in el.findall("tag")}
        if not tags or el.tag not in ("node", "way"):
            continue
        name = tags.get("piste:name") or tags.get("name", "")
        aerial = tags.get("aerialway")
        if el.tag == "node":
            x, z = points[el.get("id")]
            if aerial == "pylon":
                pylons.append((x, z))
        else:
            pts = [points[n.get("ref")] for n in el.findall("nd")]
            if len(pts) < 2:
                continue
            line = LineString(pts)
            x, z = line.centroid.coords[0]
            if not boundary.intersects(line):
                continue
            if tags.get("highway") in (
                "primary",
                "secondary",
                "tertiary",
                "unclassified",
                "residential",
                "service",
                "living_street",
            ):
                if boundary.contains(line):
                    streets.append([1 if tags["highway"] == "service" else 2, pts])
            if aerial or tags.get("piste:type"):
                if (
                    tags.get("piste:type") == "downhill"
                    and pts[0] == pts[-1]
                    and len(pts) > 3
                ):
                    clearings.append(pts)
                ways.append((el.get("id"), tags, pts))
                continue
        if not name:
            continue
        core = -2750 < x < 2800 and -2800 < z < 2700
        if not core and name not in (
            "Bar des Cascades",
            "Le Rouet",
            "Croc blanc",
            "Refuge du Lac de Gers",
            "Les Molliets",
            "Alpage de l'Airon - Ferme Navillod",
            "Alpage de l’Airon - Ferme Navillod",
            "Tête des Saix",
            "Tête Pelouse",
        ):
            continue
        point = [[(round(x, 1), round(z, 1))]]
        amenity = tags.get("amenity")
        if tags.get("natural") == "peak":
            add("Peaks", name, "peak", point)
        elif amenity in ("restaurant", "fast_food", "bar", "pub", "cafe", "food_court"):
            venues.append(
                dict(name=name, cat="Dining", kind=amenity, paths=point, ref="")
            )
        elif name == "Refuge du Lac de Gers" and tags.get("building"):
            venues.append(
                dict(
                    name=name,
                    cat="Dining",
                    kind="restaurant",
                    paths=point,
                    ref="",
                    aliases=["Restaurant du refuge du Lac de Gers"],
                )
            )
        elif tags.get("tourism") in (
            "hotel",
            "chalet",
            "apartment",
            "hostel",
            "alpine_hut",
        ):
            add("Lodging", name, tags["tourism"], point)
        elif tags.get("shop"):
            add("Shops", name, tags["shop"], point)
        elif amenity in (
            "pharmacy",
            "clinic",
            "doctors",
            "ski_school",
            "parking",
            "bus_station",
            "atm",
        ):
            add("Services", name, amenity, point)
    features.extend(dining(venues, project))
    features.extend(slopes(ways))
    for f in features:
        assert all(
            -3072 <= x < 6144 and -6144 <= z < 3250
            for path in f["paths"]
            for x, z in path
        ), f["name"]
    print(collections.Counter(f["cat"] for f in features))
    for f in features:
        if f["cat"] == "Peaks" or f["name"] in ("Grandes Platières", "Serpentine"):
            print(f["name"], [(path[0], path[-1], len(path)) for path in f["paths"]])
    (cache / "clearings.json").write_text(json.dumps(clearings))
    write("features.json", dict(features=features, streets=streets, pylons=pylons))


if __name__ == "__main__":
    buildings()
    extract()
