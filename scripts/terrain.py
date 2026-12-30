import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageChops
from relief import prepare
import json
from scipy.ndimage import map_coordinates, gaussian_filter

W, H = 7168, 5120
dem = np.hstack([np.array(Image.open("/tmp/0%d.tif" % lon)) for lon in [12, 13]])


def sample(step):
    x, y = np.meshgrid(
        np.arange(-W * 2, W * 2 + 1, step), np.arange(-H * 2, H * 2 + 1, step)
    )
    u = (1.035 + x / 50000) * 1800
    v = (0.589 + y / 111320) * 3600
    return map_coordinates(dem, [v, u], order=3, mode="nearest")


height = sample(16)
print(height.min(), height.max(), height[500:550, 1050:1120].max(), flush=True)
(height * 4).round().astype("<u2").tofile("public/heights.bin")
wood, water, clear, road = [
    Image.open("/tmp/" + i + ".png") for i in ("wood", "water", "clear", "road")
]
pistes = Image.open("/tmp/pistes.png")
clear = ImageChops.lighter(clear, pistes)
pistes = pistes.filter(ImageFilter.GaussianBlur(0.65))
clear = clear.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1))


def clamp(x):
    return np.clip(x, 0, 1)


rng = np.random.default_rng(42)


def noise(n):
    return Image.fromarray(
        rng.standard_normal((H // n, W // n), dtype=np.float32)
    ).resize((W, H), Image.Resampling.BICUBIC)


big, small, fine = noise(32), noise(7), noise(2)
shadows = Image.new("L", (W, H))
draw = ImageDraw.Draw(shadows)
for x, z, w, d, a, h in json.load(open("public/are.json"))["buildings"]:
    corners = [
        (
            W // 2 + (x + i * w * np.cos(a) - j * d * np.sin(a)) / 4,
            H // 2 + (z + i * w * np.sin(a) + j * d * np.cos(a)) / 4,
        )
        for i, j in [(-0.5, -0.5), (-0.5, 0.5), (0.5, 0.5), (0.5, -0.5)]
    ]
    for i, p in enumerate(corners):
        q = corners[i - 1]
        draw.polygon(
            [
                p,
                q,
                (q[0] + h * 0.82, q[1] - h * 0.24),
                (p[0] + h * 0.82, p[1] - h * 0.24),
            ],
            180,
        )
shadows = shadows.filter(ImageFilter.GaussianBlur(0.68))
out = Image.new("RGB", (W, H))
trees = []
hmap = Image.fromarray(height).resize((W, H), Image.Resampling.BICUBIC)
prepare()
detail = np.load("/tmp/filtered.npy", mmap_mode="r")
location = (1792, 1536)
hmap.paste(Image.fromarray(detail[::2, ::2]), location)
cover = np.load("/tmp/world.npy")
canopy = Image.new("L", (W, H))
canopy.paste(Image.fromarray((cover[::2, ::2] == 10).astype("uint8") * 255), location)
canopy = canopy.filter(ImageFilter.GaussianBlur(1.25))
known = Image.new("L", (W, H))
ImageDraw.Draw(known).rectangle((1824, 1568, 5600, 3552), fill=255)
known = known.filter(ImageFilter.GaussianBlur(16))
for y in range(0, H, 256):

    def read(im):
        return np.array(im.crop((0, y - 16, W, y + 272)), np.float32)

    h = read(hmap)
    a, b, c = map(read, [big, small, fine])
    rand = rng.standard_normal(h.shape, dtype=np.float32)
    wet = read(water) / 255
    cut = read(clear) / 255
    forest = (
        clamp((790 - h + 55 * a + 20 * b) / 140)
        * clamp(0.76 + 0.17 * a + 0.11 * b + 0.6 * read(wood) / 255)
        * (1 - cut)
        * (1 - wet)
    )
    groomed = read(pistes) / 255
    blend = read(known) / 255
    measured = read(canopy) / 255 * (1 - cut) * (1 - wet)
    forest += (measured - forest) * blend
    rockiness = clamp((h - 670) / 300)
    dz, dx = np.gradient(
        h
        + (a * 4 + b * 1.1 + c * 0.4 + rand * 0.13)
        * (0.25 + rockiness)
        * (1 - 0.72 * blend)
        * (1 - groomed),
        4,
    )
    slope = np.hypot(dx, dz)
    rock = (
        clamp((slope - 0.55 + 0.12 * b + 0.07 * c + 0.034 * rand) * 5)
        * rockiness
        * (1 - cut)
    )
    light = clamp((0.30 + 1.12 * dx - 0.13 * dz) / np.sqrt(1 + slope**2))
    light = clamp(light * 1.75 + 0.02 * rand)
    relief = h - gaussian_filter(h, 6)
    light = clamp(light + 0.058 * relief + 0.068 * groomed)
    # Low sun from the west, with softer shadows at longer distances.
    cast = np.zeros_like(h)
    for step in (3, 7, 12, 20, 30, 44, 63, 90, 132, 180, 254, 365):
        obstacle = np.roll(h, step, axis=1) - h - step * 1.03
        obstacle[:, :step] = 0
        cast = np.maximum(cast, clamp(obstacle / (3 + 0.08 * step)))
    light *= 1 - 0.76 * cast
    light *= 1 - read(shadows) / 220
    shade = clamp(0.12 + 0.26 * b + 0.35 * c + 0.19 * rand + 0.38)
    dark = clamp(forest * (0.63 + 0.55 * shade + 0.28 * rand))
    # Blue ice, wind-blown snow and a pale frozen shoreline.
    shore = clamp((1 - gaussian_filter(wet, 7)) * 2.5)
    ice = clamp(0.28 + shore * 0.66 + a * 0.038 + b * 0.023)
    street = read(road) / 255
    rgb = []
    for l, r, k, f, w in zip(
        [98, 134, 181], [267, 265, 259], [41, 47, 60], [22, 43, 61], [72, 131, 165]
    ):
        val = l + (r - l) * light
        val = np.minimum(val, 226 + 0.38 * (val - 226) + 1.8 * rand)
        val = val * (1 - rock) + (k + light * 82 + rand * 11) * rock
        val = val * (1 - dark) + (f + light * 43) * dark
        val = val * (1 - wet) + (w + (234 - w) * ice + rand * 2) * wet
        val = val * (1 - street * 0.66) + street * 67
        rgb.append(val[16:-16].clip(0, 255).astype("uint8"))
    out.paste(Image.fromarray(np.stack(rgb, 2)), (0, y))
    yy, xx = np.where((rng.random(forest.shape) < 0.083 * forest) & (cut < 0.08))
    yy += y - 16
    mask = (
        (yy >= y) & (yy < y + 256) & (abs(yy - H / 2) < 990) & (abs(xx - W / 2) < 2100)
    )
    trees.append(np.stack([xx[mask] * 4 - W * 2, yy[mask] * 4 - H * 2], 1))
np.concatenate(trees).astype("<i2").tofile("public/trees.bin")
out.save("public/winter.jpg", quality=90)
out.resize((1400, 1000)).save("/tmp/terrain.jpg")
