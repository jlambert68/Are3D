# Adding Flaine, France

**Status** — Phases 1–4 have local web and offline builds. See [Flaine coverage, known gaps and measurements](flaine.md) for the dated inventory, geometry checks, desktop and emulated mobile comparison and export instructions. Physical device testing and public deployment remain open. The following roadmap records the original scope.

## First release

Open on Flaine village with the ski bowl and Grandes Platières visible. Cover the village, ski area, uplifts, named pistes, connections, restaurants and services. Keep the surrounding peaks in the skyline. Show where a link leaves the modeled area. Expansion to the rest of Grand Massif can follow independently.

Start with the [Flaine piste map](https://www.flaine.com/en/piste-map/) and [Grand Massif trail map](https://www.grand-massif.com/en/trail-map/) as reference checks for a dated inventory. One important boundary case is the [Cascades descent to Sixt](https://www.grand-massif.com/en/the-5-stations/flaine-in-winter/). If the end lies beyond coverage, show the continuation to Sixt and label any local profile as partial. Do not copy the operators’ artwork or trace their geometry without permission.

## 1. Prove coverage on one lift and one run

Start with the Grandes Platières lift corridor, a connected descent and the village at its base. This sample tests cliffs, buildings, cable clearances and slopes before processing the entire area.

- Get a dated extract from [OpenStreetMap](https://www.openstreetmap.org/copyright) with ski routes, piste areas, aerialways, towers, stations, paths, buildings, restaurants and services. Compare names, grades, endpoints and connections with the operator inventory. Record gaps and conflicting tags.
- Check tile availability and reuse terms in Haute-Savoie for [IGN RGE ALTI](https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_RGE-ALTI). Target 1 m source terrain. Inspect [IGN LiDAR HD](https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_NUAGES-DE-POINTS-LIDAR-HD) for finer ground detail where available. Confirm local coverage, dates, gaps and snow artifacts before choosing a source. Compare mobile performance with a 2 m render grid.
- Check [IGN BD TOPO](https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-TOPO) for building outlines and heights. Track the source, version, attribution, redistribution terms and processing steps for each dataset. Keep OSM derivatives identifiable and provide the required database and credits.
- Project all French sources to a common metric grid using Lambert-93 (EPSG:2154). Verify vertical datums against the source metadata and normalize heights before combining tiles. Convert to local east/south coordinates for the renderer. Check station elevations and control points at both ends of the lift.

**Exit check** — Produce a reproducible sample scene, source register, map of missing coverage and measured download size. Resolve visible alignment errors and licensing gaps before extending the area.

## 2. Separate map data from the viewer

This work can run alongside the pilot. Prove the changes with Åre first.

- Extend `resorts.js` so each destination points to a map ID and a named starting view. Give each map a manifest with version, local origin, grid sizes, bounds, height decoding, camera limits, area definitions, views, credit links, country and available features. Preserve existing saved Åre selections.
- Update `scene.js`, `mountain.js` and `main.js` to read the manifest. Move Åre’s coordinates, height offsets, zone tests, village markers, summit labels and scenic views out of shared logic. Use the same height sampler for rendering and profiles, with visual exaggeration applied only to the scene.
- Give `scripts/model.py`, `terrain.py` and `relief.py` per-map inputs and output directories. Add a French elevation importer. Keep Swedish source processing and manual corrections scoped to Åre. A Flaine build must leave Åre’s assets unchanged.
- Resolve URLs through the Vite base and load only the selected map. Reuse the scene when switching within Åre. On a country change, start a fresh viewer for the new map to release the previous WebGL resources. Save the choice after successful initialization. On failure, offer retry and a return to the picker.
- Keep existing Åre bookmarks under `saved` and give Flaine a separate key. Reset search, filters and active routes between maps. Hide the Åre home marker, FPV trip, off-piste guides and SkiStar links in France.

**Exit check** — Existing Åre tests pass. A second test manifest can load with different grid dimensions and views, without requesting Åre terrain or showing Swedish labels.

## 3. Build and verify the full Flaine scene

After the pilot and viewer changes, extend the pipeline to the agreed coverage boundary.

1. Generate near terrain, lower-resolution distant peaks, winter textures, forest and piste masks. Tune rock, snow and tree cover to the local terrain. Inspect steep ridges from village, lift and summit viewpoints.
2. Model the [distinctive architecture of Flaine](https://www.grand-massif.com/en/the-5-stations/flaine-in-winter/) with stepped blocks, flat roofs, recessed balconies and concrete façades. Use surveyed dimensions where available. Check buildings on slopes from street level.
3. Build lifts from mapped station and tower positions. Review sag, carrier types and clearance over terrain. Document estimated positions and details.
4. Join route fragments by stable IDs and retain branches. Preserve French spelling and support accent-insensitive search. Keep official piste grades separate from local steepness colors and profiles calculated from terrain. Include only sourced off-piste lines and disclose uncertainty.
5. Check every lift and named piste against the dated inventory. Resolve duplicates and list missing or partial features. Test restaurant, service and lodging filters. Capture original map thumbnails for the picker and scenic views.

**Exit check** — Each in-scope lift and piste is accounted for in the inventory, including any documented gaps. Check that selecting a run highlights the correct geometry and that elevation, distance and slope agree with sampled terrain.

## 4. Package and release

- Compare first load, frame rate and peak memory with Åre on the same phone and desktop. Reduce distant mesh and texture detail first if needed. Verify touch tilt, pinch, rotation, search, profiles and saved places on both maps.
- Test first visit, switching countries in both directions, reload, stale preferences, blocked storage and an interrupted map download. Inspect requests under the GitHub Pages path `/Are3D/` for missing files and accidental downloads of the other region.
- Update `scripts/portable.mjs` to export a standalone file per region. Include only embedded destinations in each offline picker. Verify both files with network access disabled.
- Remove the Pilot badge only after these checks pass. Publish the coverage boundary, source dates, known gaps and credits with the release. A separate local FPV tour can follow once a complete lift and descent have been checked.

**Rollback** — Disable the Flaine entry if its assets become unavailable. A stored choice for a disabled destination should reopen the picker and retain all bookmarks.
