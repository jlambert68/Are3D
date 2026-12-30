"""Extract and reproject just the resort window from cloud-optimized GeoTIFFs."""

from osgeo import gdal
import numpy as np

gdal.UseExceptions()
gdal.SetConfigOption("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
gdal.SetConfigOption("GDAL_HTTP_MULTIRANGE", "SERIAL")


def extract(name, url, window):
    path = "/tmp/are-" + name + ".tif"
    gdal.Translate(
        path,
        "/vsicurl/" + url,
        projWin=window,
        creationOptions=["TILED=YES", "COMPRESS=DEFLATE"],
    )
    return path


def warp(name, sources, algorithm="bilinear"):
    # Pixel centres coincide with even local coordinates, including both edges.
    bounds = [
        13.035 - 7169 / 50000,
        63.411 - 4097 / 111320,
        13.035 + 8193 / 50000,
        63.411 + 4097 / 111320,
    ]
    out = gdal.Warp(
        "",
        sources,
        format="MEM",
        dstSRS="EPSG:4326",
        outputBounds=bounds,
        width=7681,
        height=4097,
        resampleAlg=algorithm,
        errorThreshold=0.01,
    )
    np.save("/tmp/" + name, out.ReadAsArray())


base = "https://pgc-opendata-dems.s3.us-west-2.amazonaws.com/arcticdem/mosaics/v4.1/2m/25_65/"
tiles = []
for tile in ["1_2", "2_2"]:
    url = base + "25_65_" + tile + "_2m_v4.1_dem.tif"
    src = gdal.Open("/vsicurl/" + url)
    _, _, _, top, _, dy = src.GetGeoTransform()
    bottom = top + dy * src.RasterYSize
    tiles.append(
        extract(
            tile, url, [2477225, min(top, -1541300), 2496025, max(bottom, -1562100)]
        )
    )
warp("arctic", tiles)
warp("geoid", ["/usr/share/proj/egm96_15.gtx"])
cover = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N63E012_Map.tif"
warp("world", [extract("forest", cover, [12.81, 63.48, 13.255, 63.35])], "near")
