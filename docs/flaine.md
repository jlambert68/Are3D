# Flaine in 3D

Choose **Flaine** from the resort menu. Use the bottom cards for the village, ski sectors and overview. Open the camera to hide overlays and move between eight scenic viewpoints. Try **DMC** to see a twin-cable gondola up close and **Les Platières** to see its arrival at the summit.

![Grandes Platières lift line and upper station](flaine-summit.jpg)

![The Forum and La Forêt from the village](flaine-forum.jpg)

![Gondola carriers and steel support on the DMC](flaine-lift.jpg)

## Coverage on 1 January 2027

The scope is the five sectors of Flaine listed by [Grand Massif](https://www.grand-massif.com/infos-ouverture-pistes/), including the Vernant and Gers bowls and the Cascades descent to Sixt. Other Grand Massif resorts have their own inventories and are outside this release. The [2026–27 piste map](https://www.grand-massif.com/content/uploads/2026/11/Grand_Massif_Plan_Pistes.pdf) served as a visual reference. The scene uses a dated snapshot without live operations or snow reports. Use the [official map](https://www.flaine.com/en/piste-map/) and local signs when skiing.

| Layer | Contents |
| --- | --- |
| Slopes | 65 entries across five sectors. 63 profiles with 71 individual lines, plus two fun zones marked by area |
| Lifts | 23 mapped alignments with 9 chairlifts, 3 gondola lines including the open Télébenne, 8 surface lifts and 3 covered conveyors |
| Trails & links | 7 ski touring routes and 4 Nordic trails, each represented by an area pin |
| Restaurants | 52 venues including bars and cafés. All 25 entries in the winter dining guide are linked from their cards |
| Other places | 20 lodging entries, 19 shops, 13 services and 16 peaks |
| Structures and forest | 970 building footprints and 233,998 estimated crowns with local height samples |
| Detailed grid | 4,609 × 4,609 heights at 2 m spacing encoded in eighths of a metre. The outer 176 m blend into the regional mesh |
| Surrounding mountains | A regional 16 m grid and a 128 m horizon mesh shaded from a 32 m raster |
| Web assets | 31.5 MB for Flaine including thumbnails before HTTP compression |

![Flaine area overview with the grid boundary and the routes to Sixt](flaine-coverage.svg)

### Search and reliability

Search accepts unaccented names and aliases such as `Mephisto`, `DMC` and `Sixt`. Filter by area, type or piste grade. The [winter register](../scripts/flaine/winter.tsv) records operator names, sectors and grades. Grades come from the operator snapshot, including red for Les Cascades. The selected line uses a separate gradient based on terrain along the mapped centerline. The profile samples at intervals of at most 8 m and computes slope over roughly 60 m. The color does not express official difficulty or current conditions.

- **Les Cascades** has 10.65 km of horizontal centerline in the extract, from about 2,381 m down to 774 m. This measurement excludes the onward journey from Sixt. Distances reflect OpenStreetMap geometry and can differ from advertised ski distances.
- **Diablotin, Calcite and Diable** share a single source line. The split between their names uses nearby junctions. **Azurite** includes an unnamed continuation. The four cards flag those assignments as approximate. Separate branches remain distinct. The shorter parallel approach at Sixt is excluded.
- **Funny Slope and Quartz Park** use [fun zone](https://www.flaine.com/en/freeride-fun-zones/) area markers. [Touring trailheads and conveyors](https://www.flaine.com/wp-content/uploads/2024/06/FLAINE-DP-2024-2025_FR_mailing.pdf#page=7) and the [Nordic ski area](https://www.siflaine.com/Domaine-nordique) informed the remaining area pins. Some share a starting area. No profiles are inferred from pins. This release adds no French off-piste or FPV routes.
- **Dining** combines the [Flaine directory](https://www.flaine.com/commerces-services/bars-restaurants/?season=winter), OpenStreetMap, the [village directory](https://www.flaine.com/wp-content/uploads/2025/10/Flaine-plan-station_2025-26.pdf#page=2) and [opening week information](https://www.flaine.com/ouverture-grand-massif-2026-premieres-descentes-bons-plans/). The [directory register](../scripts/flaine/dining.tsv) includes two additional summer listings, labeled in the app. La Cascade and Les Covagnes are aliases for nearly coincident points at Le Lapiaz and La Joyeuse. Six venues have approximate district pins. Other businesses may have moved or closed. The summer Refuge de Platé marker sits 18 m beyond the fine grid on the regional terrain.
- **Lift models** use OpenStreetMap lines, known tower positions and chair capacity where available. Intermediate supports, station interiors, cable heights, seats and carriers are estimated. The generator samples both sides of the cable path every 3 m or less and raises supports where needed. These are visual models without engineering or navigation accuracy.

### Control points

- The ground sampler gives **1,601 m** and **2,473 m** at the two mapped Grandes Platières stations. The mapped summit nearby samples at **2,479 m**. The operator’s panoramic map uses a rounded 2,500 m label. The [Flaine walking guide](https://www.flaine.com/randonnee-pedestre/itineraires-randonnee-flaine/) describes the high point at 2,477 m. The model preserves sampled terrain elevations.
- Serpentine’s main mapped line starts about 60 m from the upper lift station. Its 4.74 km traverse descends from approximately 2,479 m to 1,680 m. The other two segments remain separate. The line ends above the village. No connection to the lower station was invented.
- Comparing the encoded terrain against 685,584 regularly spaced 1 m source samples outside the blend band gave 0.049 m median and 0.318 m 95th percentile absolute differences. These numbers measure processing changes only. The mesh spacing increases with camera distance. Elevations and slope profiles use the same height field at natural vertical scale.
- Lift hardware, support heights, cable sag, roof forms, window layouts, concrete paneling, snow cover and tree species are illustrative. BD TOPO supplies outlines and roof/ground altitudes or height attributes where available. Heights otherwise use floor estimates. The two large lift terminals use taller spans than the village apartments. Elevation data may contain residual survey artifacts. The scene is a reconstruction for visualization.

## Sources and reuse

- © IGN France, downloaded 1 January 2027. [LiDAR HD](https://geoservices.ign.fr/sites/default/files/2025-03/DC_LiDAR_HD_1-0.pdf#page=8) MNT bare ground and MNH height rasters sampled via Géoplateforme WMS at 1 m in the core and 2 m in the outer sectors, plus [BD TOPO](https://geoservices.ign.fr/sites/default/files/2025-01/DC_BDTOPO_3-4.pdf) building features via WFS. Adapted under [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). The download date does not establish a single survey date. The horizontal origin is 986,000 E and 6,550,500 N in Lambert-93 (EPSG 2154). Local x runs east and z south. Elevations use IGN69, relative to 1,600 m in the renderer.
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), downloaded 1 January 2027. The derived [feature database](../public/flaine/features.json) and coverage diagram are available under ODbL 1.0. Building geometry is separate in [buildings.json](../public/flaine/buildings.json).
- Surrounding terrain adapted from [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/). Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA, all rights reserved. The regional surface was reprojected and locally aligned to IGN elevations using a median offset of +0.501 m over 7,402 high, gentle terrain samples. This is an empirical seam correction. The inner grid uses IGN heights directly.

## Packages and verification

The production web build runs under `/Are3D/`. It fetches detailed assets for the selected region. Picker thumbnails are shared. Switching between regions releases the previous scene by loading a new document. Each map retains separate bookmarks. The viewer remembers a new region after successful initialization. A failed transfer offers retry and the picker.

`npm run portable` generates the combined `Are3D.html` (91.3 MB) and two local regional exports in the ignored `offline/` directory, `Flaine3D.html` (43.7 MB) and `Are3D.html` (49.3 MB). Each regional file offers only its embedded destinations. Open them directly in a modern WebGL 2 browser. External guide links require connectivity.

### Local comparison

One local Chrome run with SwiftShader software rendering, a fresh context per map and a local Vite preview. Time starts at resort selection and ends two animation frames after the first labels. The frame rate covers 12 alternating wheel inputs. The memory column is the highest sampled JavaScript heap size during initialization and zoom. This excludes GPU and native allocations and can vary with garbage collection.

| Viewport | Map | Load | Frames/s | Sampled JS heap |
| --- | --- | ---: | ---: | ---: |
| Desktop 1140 × 770 | Åre | 3.58 s | 1.64 | 345 MiB |
| Desktop 1140 × 770 | Flaine | 2.92 s | 1.49 | 190 MiB |
| Emulated phone 390 × 810 | Åre | 3.24 s | 3.46 | 348 MiB |
| Emulated phone 390 × 810 | Flaine | 2.64 s | 2.67 | 276 MiB |

Frame rates were low on this software renderer. Flaine loaded faster and rendered fewer frames per second in both comparisons. Physical phone performance and hardware GPU memory remain unmeasured.

## Rebuild and verify

The committed assets work without Python or external services. To rebuild with Python, install NumPy, SciPy, Pillow, Shapely, Requests and the GDAL Python bindings. Run from the repository root.

```sh
python3 scripts/flaine/download.py
python3 scripts/flaine/model.py
python3 scripts/flaine/terrain.py
python3 scripts/flaine/audit.py
npm run build
node test-flaine.mjs capture
npm run portable
node test-flaine.mjs
node test-flaine.mjs offline
node test-flaine-data.mjs
node test-regional.mjs
node test-touch.mjs flaine
node test-touch.mjs
node test.mjs resorts
node test.mjs
node test-performance.mjs
```

Source files are cached in `/tmp/flaine`. The two TSV files are reviewed snapshots. Refresh them from the linked directories before updating a season. Review operator spelling, source IDs, split lines, coverage and dates whenever upstream data changes. The audit checks names, grades, coverage, directory IDs and sample elevations, then redraws the coverage diagram. The capture step writes 17 thumbnails and three scene images from Chrome. The French pipeline writes map assets only under `public/flaine/`. The Swedish pipeline retains its existing paths.
