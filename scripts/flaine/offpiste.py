"""Reproject reviewed downhill excerpts from Camptocamp's shared guidebook.

The overlay is a separate CC BY-SA 3.0 work. Never ingest personal outings
or infer missing links between the ski tours and marked pistes.
"""
import json
from pathlib import Path
from osgeo import osr
from download import cache, fetch, origin

osr.UseExceptions()
# Document, geometry revision, inclusive vertex range, display name, area, short label, label side and fractional distance.
# End at the first return to piste terrain, the next ascent or the refuge area.
sections = [
    # Reverse only the documented same-way return via Gers, and omit the
    # marked crossing between the two excerpts. Indexes are zero based.
    (48191, 7, 46, 40, "Tête Pelouse · Versant nord", "Gers", "Pelouse N", 1, .32),
    (48191, 7, 37, 20, "Combe de Gers · Lac de Gers", "Gers", "Lac de Gers", 1, .62),
    (48526, 3, 21, 30, "Col du Colonney · Chalets de Platé", "Désert de Platé", "Chalets", -1, .76),
    (48526, 3, 40, 44, "Col de la Portette · Versant NE", "Désert de Platé", "Portette", 1, .55),
    (47921, 7, 2, 49, "Châteaux de Cran · Versant est", "Désert de Platé", "Cran E", 1, .43),
    (341096, 5, 0, 6, "Grandes Platières · Refuge de Platé", "Désert de Platé", "Platières", 1, .29),
    (48768, 3, 28, 35, "Couloir Central", "Aup de Véran", "Central", -1, .5),
    (50396, 4, 27, 37, "Couloir à Paulo", "Aup de Véran", "Paulo", 1, .5),
    (53084, 5, 19, 24, "Tête de Véret · Couloir NE", "Gers", "Véret NE", -1, .54),
    (46923, 8, 136, 174, "Combe de Monthieu", "Colonney", "Monthieu", -1, .50),
    (48183, 4, 79, 95, "Lindars · Versant nord", "Lindars", "Lindars N", 1, .82),
    (49626, 4, 25, 32, "Lindars · Refuge de Platé", "Lindars", "Platé", 1, .74),
]

names = {
    48768: ["Aup de Véran central"],
    50396: ["Couloir NW à Paulo", "Paulo NW"],
    53084: ["Vernant"],
    46923: ["Tête du Colonney", "Col de Monthieu"],
    48183: ["Tête des Lindars depuis Flaine"],
    49626: ["Tête des Lindars", "Désert de Platé"],
    341096: ["Le Sautet"],
}


def build():
    source, target = osr.SpatialReference(), osr.SpatialReference()
    source.ImportFromEPSG(3857)
    target.ImportFromEPSG(2154)
    transform = osr.CoordinateTransformation(source, target)
    features = []
    for rid, version, start, end, name, zone, short, side, at in sections:
        filename = f"c2c-{rid}.json"
        fetch(filename, f"https://api.camptocamp.org/routes/{rid}")
        doc = json.loads((cache / filename).read_bytes())
        geometry = doc["geometry"]
        data = json.loads(geometry["geom_detail"])
        # Some records wrap a single continuous line in a MultiLineString.
        if data["type"] == "MultiLineString" and len(data["coordinates"]) == 1:
            data = {"type": "LineString", "coordinates": data["coordinates"][0]}
        if (
            doc["document_id"] != rid
            or doc["license"]["id"] != "CC-BY-SA-3.0"
            or "skitouring" not in doc["activities"]
            or geometry["version"] != version
            or data["type"] != "LineString"
            or len(data["coordinates"]) <= max(start, end)
        ):
            raise ValueError(f"Review route {rid} before using its geometry")
        step = 1 if start < end else -1
        vertices = [data["coordinates"][j][:2] for j in range(start, end + step, step)]
        aliases = names.get(rid, []) + [short]
        if zone == "Gers":
            aliases += ["Combe de Gers", "Tête Pelouse" if rid == 48191 else "Véret"]
        path = [
            [round(x - origin[0], 1), round(origin[1] - y, 1)]
            for x, y, _ in transform.TransformPoints(vertices)
        ]
        features.append(
            dict(
                uid=f"c2c-{rid}-{start}" if rid in (48191, 48526) else f"c2c-{rid}",
                cat="OffPiste",
                kind="freeride",
                ref="",
                name=name,
                zone=zone,
                aliases=aliases + ["hors piste", "ski touring", "Camptocamp"],
                paths=[path],
                approx=True,
                shortName=short,
                labelSide=side,
                labelAt=at,
                guide=dict(
                    route=rid,
                    geometryVersion=version,
                    vertices=[start, end],
                    attribution=doc["license"]["attribution_url"],
                ),
            )
        )
    payload = dict(
        credit="Camptocamp.org contributors, 2 January 2027. Selected descent sections reprojected to local Lambert-93. See guide.attribution for each history.",
        license="https://creativecommons.org/licenses/by-sa/3.0/",
        features=features,
    )
    Path("public/flaine/offpiste.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    )


if __name__ == "__main__":
    build()
