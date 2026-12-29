from PIL import Image
import requests, numpy as np
from scipy.ndimage import map_coordinates

for lon in ["012", "013"]:
    tile = f"Copernicus_DSM_COG_10_N63_00_E{lon}_00_DEM"
    response = requests.get(
        f"https://copernicus-dem-30m.s3.amazonaws.com/{tile}/{tile}.tif", timeout=120
    )
    response.raise_for_status()
    open("/tmp/" + lon + ".tif", "wb").write(response.content)
dem = np.hstack([np.array(Image.open("/tmp/0%d.tif" % lon)) for lon in [12, 13]])
x, y = np.meshgrid(np.arange(-43008, 43009, 128), np.arange(-40960, 40961, 128))
a = map_coordinates(
    dem, [(0.589 + y / 111320) * 3600, (1.035 + x / 50000) * 1800], order=1
)
a.round().astype("<u2").tofile("public/outer.bin")
