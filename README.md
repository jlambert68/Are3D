# Åre 3D

For offline use, keep **Are3D.html** beside the **regions/** folder containing **are.js** and **flaine.js**. Open the HTML file directly in a modern WebGL 2 browser. Only the selected region loads. Each region is also available as a self-contained file after running `npm run portable`.

On your first visit, choose **Åre**, **Björnen**, **Duved & Tegefjäll** or **Flaine**. The first three share one Åre valley map. Flaine opens a separate French Alps map. Click the name at the top left to switch. The browser remembers your last selection, including area changes from the bottom cards. Overview and scenic views preserve that selection. If browser storage is disabled, the picker opens on every visit.

## Flaine

Use **Forum** to inspect the village and **Grandes Platières** to see the upper slopes. For unobstructed views, open the camera and select [Flaine Forum](docs/flaine-forum.jpg) or [Les Platières](docs/flaine-summit.jpg). Search for **Serpentine** to explore the slope profile. The camera button returns to the interactive map.

Flaine has separate bookmarks, terrain, buildings, search results and views. The web app waits for a new or remembered selection before downloading the 3D engine and regional map. Switching countries opens a fresh scene and releases the previous one. The five Flaine sectors include 23 lifts, 65 downhill and activity entries, and 52 places to eat or drink. Two fun zones and 11 Nordic or touring entries have area markers only. Search accepts French names with or without accents. Try **DMC**, **Vernant**, **Gers** and **Les Cascades**. See the [coverage, sources and build instructions](docs/flaine.md) and [implementation plan](docs/flaine-plan.md).

### Flaine off-piste

Open **Layers → Off-piste routes** or search for `hors-piste`, `freeride` or `offpist`. Open **More → Off-piste routes** for [12 mapped descent sections](docs/flaine.md#off-piste-layer-added-2-january-2027). Filter by [Gers](docs/flaine-gers.jpg) for Tête Pelouse, Lac de Gers and Véret NE, or [Désert de Platé](docs/flaine-plate.jpg) for four sections around the plateau. These approximate Camptocamp excerpts omit access and return routes. No live avalanche or snow data is included. Do not use for navigation.

## Map controls

Drag to pan, right-drag or Shift-drag to rotate and tilt, and scroll to zoom. On touchscreens, drag with one finger to pan, pinch to zoom or twist to rotate. Slide two fingers up together to tilt toward the horizon, or down for a top-down view. The compass resets north. The target resets the current view. Use the cards along the bottom to move between areas. Tap a line, marker or search result to inspect and save it. Saved places are local to the browser.

Use the **camera** button for unobstructed views, including Åreskutan, Åre torg, VM 8:an and Gondolen. The bottom cards switch viewpoints. Pan, zoom and rotate as usual. Press **Escape** or **×** to return to the map.

## Åre off-piste routes

Turn on **Layers → Off-piste routes** to show dashed magenta lines alongside the pistes. Select the layer name under **Layers** or **More** to frame the routes and filter by area. Search also accepts `offpist`, `off-piste` and `freeride`. Select a route to inspect its estimated slope or elevation profile and save it.

Choose **Ravinerna** from the area filter or search for that name to see [Östra ravinen](https://www.freeride.se/skidorter/are/offpist/ostra-ravinen.7159/), [Västra ravinen](https://www.freeride.se/skidorter/are/offpist/vastra-ravinen.7095/), [Mårtens brant](https://www.freeride.se/skidorter/are/offpist/martens-brant.7160/), [Tottskogen](https://www.freeride.se/skidorter/are/offpist/tottskogen.7161/) and Susabäcken. The four new lines in `scripts/ravines.json` are approximate sketches from the linked Freeride maps, rounded to about 10 m in local coordinates. They are separate from the OSM data. The lower part of Västra ravinen overlaps the existing Susabäcken line. Each detail card links to the original guide and shows its reported drop separately from the elevation model. For Östra ravinen the guide gives 211 m and the model estimates 298 m.

The remaining 12 lines, including Susabäcken, are tagged as freeride or backcountry in OpenStreetMap. Unnamed lines have generated labels. Area boundaries alone are excluded. Ski touring and the section of Skutan till Huså tagged as classic remain in **Trails & links**. The map has no live snow or avalanche information. Route colors indicate local steepness only. Do not use these lines for navigation.

## Development

Use Node.js 24 and run `npm ci`, then `npm run dev`. The client uses Three.js, Lucide, Inter and Vite. Run `npm run build` for the static site in dist, or `npm run portable` to regenerate the launcher, its two scripts in `regions/` and two independent HTML files in `offline/`. Open `offline/Flaine3D.html` for France or `offline/Are3D.html` for Sweden. Run `npm test` with Chrome installed, setting CHROME_PATH if needed. After packaging, `node test.mjs offline` runs the same browser checks with networking disabled. Run `node test.mjs resorts` and `node test.mjs resorts offline` to check the picker and saved selections. Run `node test-touch.mjs` to check touch gestures in mobile Chrome emulation. Use `node test.mjs offpiste` and `node test.mjs offpiste offline` to check the off-piste layer.

## GitHub Pages

Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The workflow in `.github/workflows/deploy.yml` builds on pushes to `master` and publishes only `dist/`. The offline files are independent of Pages.

Run `npm test` to check the production build at `/Are3D/` before pushing. If the repository is renamed, update the base in `vite.config.js` and the expected path in `test.mjs`. Public assets loaded at runtime use the same Vite base as the JavaScript and CSS.

Check [deployment runs](https://github.com/jlambert68/Are3D/actions/workflows/deploy.yml) for the commit being published. Once deployment succeeds, open [Åre 3D](https://jlambert68.github.io/Are3D/). The map includes the home marker and tour starting location.

## Åre coverage and limitations

This is a visualization for exploring the resort. Check [SkiStar](https://www.skistar.com/en/ski-destinations/are/winter-in-are/weather-and-slopes/) for current operating information. Data are a snapshot. Search includes some unnumbered links, trails and off-piste features. The displayed counts describe database entries. They include parks, duplicate lift numbers and some unnamed points, and may differ from official totals. Approximate route associations are identified in the detail view. Two listings (Järvsvängen and Vesslan) have approximate point locations only. Area filters use approximate zones. Projected path lengths include component segments and may include overlaps.

Local coordinates are metres east and south of 13.035° E, 63.411° N, with a 370 m height origin. The resort uses a filtered 2 m ArcticDEM grid over 15.36 × 8.19 km. The map uses 1.36× vertical exaggeration. The slope profiles and FPV route use unexaggerated heights. ArcticDEM captures the visible surface. Roofs, trees and stereo matching errors can affect elevation even after filtering. The outer 256 m blend into Copernicus GLO-30, resampled at 16 m intervals. The mesh spacing varies with zoom and distance from the view centre.

Snow, exposed rock, trees, water and lighting are modeled. Forest placement uses ESA WorldCover and mapped clearings. Groomed runs use mapped area polygons where available and estimated widths along line features. Building walls follow 3,484 OSM outlines. Facades, rooflines and heights are estimated where tags are missing. Lift structures follow mapped paths and use mapped pylon positions where available. Heights, spacing between unmapped towers, carriers, cable sag and station geometry are illustrative. The FPV scene uses a smoothed route and its own moving lift models.

## Åre source assets

The data files in public are ready to use. Optional regeneration on Linux requires Python with requests, numpy, Pillow, scipy, shapely, GDAL with Python bindings and the PROJ EGM96 grid at `/usr/share/proj/egm96_15.gtx`. Run the following from the project root.

```sh
python3 scripts/osm.py
python3 scripts/elevation.py
python3 scripts/arctic.py
python3 scripts/model.py
python3 scripts/terrain.py
```

Intermediate files go to /tmp. A fresh download can change features, so recheck manual assignments against the new snapshot. The terrain step filters canopy and roof elevations, applies a geoid correction, and writes the local grid as gzip-compressed, row-differenced 16-bit heights at ⅛ m intervals. Browsers decode this asset using DecompressionStream. Run `node test.mjs views` and `node test.mjs scenic` after building to capture the twelve thumbnails in /tmp.

Porter, Claire, et al. (2023), [ArcticDEM, Version 4.1](https://doi.org/10.7910/DVN/3VDC4W), Harvard Dataverse V1, mosaics accessed 2026-12-30 via [AWS Open Data](https://registry.opendata.aws/pgc-arcticdem/). DEMs provided by the Polar Geospatial Center under NSF-OPP awards 1043681, 1559691, 1542736, 1810976, and 2129685. Reprojected, filtered and blended under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Forest mask adapted from [ESA WorldCover 2021 v200](https://doi.org/10.5281/zenodo.7254221), © ESA WorldCover project, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Derived feature database in public/are.json under the same license. Run and lift references were cross-checked against SkiStar's area lists.

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. [Source and license](https://registry.opendata.aws/copernicus-dem/).

## Hem till Åre • FPV

Välj **Hem** för att markera Övre Hermelinen 4 i Björnen och visa rutten. **FPV · Hem till Åre** startar turen direkt. Du kan pausa med mellanslag, dra i tidslinjen, välja en etapp i menyn uppe till vänster och återgå till kartan med Escape. Välj separata uppspelningshastigheter för skidåkning och liftar. Liftreglaget styr också Bergbanan.

Rutten är en simulerad färd på cirka 6,64 km. Den går från Björnen via B40, Hermelinbacken, B37, Fjällblicken och Fjällgården till Bergbanans station vid Åre torg. Den utgår från kartunderlag och använder uppskattade anslutningar, bland annat från huset och vid liftbytena. Husmarkören bygger på adresspunkten för [Övre Hermelinen 4B](https://www.hitta.se/j%C3%A4mtlands%2Bl%C3%A4n/%C3%A5re/bj%C3%B6rnen%2B%C3%B6vre%2Bhermelinen%2B4b/omr%C3%A5de/63.386505%3A13.160022). Kartan och den fristående filen innehåller hemadressen. [Fjällgården beskriver förbindelsen med Åre torg](https://www.fjallgarden.se/bergbanan).

I FPV-läget används terrängens naturliga höjdskala med lokalt utjämnad snöyta. Granar, husfasader, spår, liftstolar, skyltar och stationer är modellerade. Använd inte simuleringen för navigering. Kontrollera skyltning, öppettider och aktuellt pistläge på plats.

Run `npm run portable` followed by `node test-tour.mjs` to check the packaged tour in offline Chrome. Route geometry depends on the included feature snapshot. Verify the referenced segments if regenerating the OSM data.

## Lutningsprofil

Välj en nedfart direkt på kartan eller via sökningen. Dra längs grafen, använd vänster- och högerpil eller peka på den markerade pisten för att se samma punkt i kartan och diagrammet. Välj **Höjd** för höjdprofilen och **Brantast** för att markera den högsta beräknade nedförslutningen. Delar utan gemensam ändpunkt har separata profiler. För Järvsvängen finns bara en kartpunkt och ingen beräknad profil.

Profilen använder den oförstorade höjdmodellen. Längs den kartlagda linjen tas ett prov minst var åttonde meter. Lutningen beräknas som höjdskillnaden delad med det horisontella avståndet längs linjen, över ungefär 60 meter med kortare intervall vid ändpunkterna. Medelvärdet beräknas från hela delens fallhöjd och horisontella längd. Negativa värden anger motlut. Färgerna bygger på lutningens storlek och övergår mjukt vid 8°, 15° och 25° med två graders toning på vardera sidan. Skalan är vald för visualiseringen och ändrar inte den registrerade svårighetsgraden.

I skidområdet används en filtrerad ytmodell med två meters rutavstånd. Utanför området används en grövre modell med cirka 30 meters grundupplösning. Träd, byggnader, snötäcke och preparering kan påverka skillnaden mellan modellen och verklig pist. Diagrammet är inte en exakt mätning av snöytan.

Run `npm run portable` followed by `node test-profile.mjs` to check the slope calculation, split paths and interaction in the standalone file.
