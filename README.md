# Åre 3D

Open **Are3D.html** directly in a modern WebGL 2 browser. It contains all map assets. No API credentials or network connection are required to explore it.

Drag to pan, right-drag or Shift-drag to rotate and tilt, and scroll to zoom. On touchscreens, drag, pinch or twist. The compass resets north. The target resets the current view. Use the cards along the bottom to move between areas. Tap a line, marker or search result to inspect and save it. Saved places are local to the browser.

## Development

Use Node.js 24 and run `npm ci`, then `npm run dev`. The client uses Three.js, Lucide, Inter and Vite. Run `npm run build` for the static site in dist, or `npm run portable` to also regenerate the standalone file. Run `npm test` with Chrome installed, setting CHROME_PATH if needed. After packaging, `node test.mjs offline` runs the same browser checks with networking disabled.

## GitHub Pages

Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The workflow in `.github/workflows/deploy.yml` builds on pushes to `master` and publishes only `dist/`. The standalone HTML is independent of Pages.

Run `npm test` to check the production build at `/Are3D/` before pushing. If the repository is renamed, update the base in `vite.config.js` and the expected path in `test.mjs`. Public assets loaded at runtime use the same Vite base as the JavaScript and CSS.

Check [deployment runs](https://github.com/jlambert68/Are3D/actions/workflows/deploy.yml) for the commit being published. Once deployment succeeds, open [Åre 3D](https://jlambert68.github.io/Are3D/). The map includes the home marker and tour starting location.

## Coverage and limitations

This is a visualization for exploring the resort. Check [SkiStar](https://www.skistar.com/en/ski-destinations/are/winter-in-are/weather-and-slopes/) for current operating information. Data are a snapshot. Search includes some unnumbered links, trails and off-piste features. The displayed counts describe database entries. They include parks, duplicate lift numbers and some unnamed points, and may differ from official totals. Approximate route associations are identified in the detail view. Two listings (Järvsvängen and Vesslan) have approximate point locations only. Area filters use approximate zones. Projected path lengths include component segments and may include overlaps.

Local coordinates are metres east and south of 13.035° E, 63.411° N. Copernicus GLO-30 is resampled onto a 16 m grid, rendered with 1.36× vertical exaggeration and a 370 m local height origin. Far mountains use a coarser grid. Snow, trees, water appearance, lighting, lift structures and building shapes are modeled. Building footprints are simplified to oriented boxes. This is not a photographic scan.

## Source assets

The data files in public are ready to use. Optional regeneration on Linux requires Python with requests, numpy, Pillow, scipy and shapely. From the project root run scripts/osm.py, scripts/elevation.py, scripts/model.py and scripts/terrain.py in that order with Python. Intermediate files are written to /tmp. A fresh download can change features, so recheck manual assignments against the new snapshot. The thumbnails are local captures of the six views. Run `node test.mjs views` after building to capture them in /tmp.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Derived feature database in public/are.json under the same license. Run and lift references were cross-checked against SkiStar's area lists.

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. [Source and license](https://registry.opendata.aws/copernicus-dem/).

## Hem till Åre • FPV

Välj **Hem** för att markera Övre Hermelinen 4 i Björnen och visa rutten. **FPV · Hem till Åre** startar turen direkt. Du kan pausa med mellanslag, dra i tidslinjen, välja en etapp i menyn uppe till vänster och återgå till kartan med Escape. Välj separata uppspelningshastigheter för skidåkning och liftar. Liftreglaget styr också Bergbanan.

Rutten är en simulerad färd på cirka 6,65 km. Den går från Björnen via B40, Hermelinbacken, B37, Fjällblicken och Fjällgården till Bergbanans station vid Åre torg. Den utgår från kartunderlag och använder uppskattade anslutningar, bland annat från huset och vid liftbytena. Husmarkören bygger på adresspunkten för [Övre Hermelinen 4B](https://www.hitta.se/j%C3%A4mtlands%2Bl%C3%A4n/%C3%A5re/bj%C3%B6rnen%2B%C3%B6vre%2Bhermelinen%2B4b/omr%C3%A5de/63.386505%3A13.160022). Kartan och den fristående filen innehåller hemadressen. [Fjällgården beskriver förbindelsen med Åre torg](https://www.fjallgarden.se/bergbanan).

I FPV-läget används terrängens naturliga höjdskala med lokalt utjämnad snöyta. Granar, husfasader, spår, liftstolar, skyltar och stationer är modellerade. Använd inte simuleringen för navigering. Kontrollera skyltning, öppettider och aktuellt pistläge på plats.

Run `npm run portable` followed by `node test-tour.mjs` to check the packaged tour in offline Chrome. Route geometry depends on the included feature snapshot. Verify the referenced segments if regenerating the OSM data.

## Lutningsprofil

Välj en nedfart direkt på kartan eller via sökningen. Dra längs grafen, använd vänster- och högerpil eller peka på den markerade pisten för att se samma punkt i kartan och diagrammet. Välj **Höjd** för höjdprofilen och **Brantast** för att markera den högsta beräknade nedförslutningen. Delar utan gemensam ändpunkt har separata profiler. För Järvsvängen finns bara en kartpunkt och ingen beräknad profil.

Profilen använder den oförstorade höjdmodellen. Längs den kartlagda linjen tas ett prov minst var åttonde meter. Lutningen beräknas som höjdskillnaden delad med det horisontella avståndet längs linjen, över ungefär 60 meter med kortare intervall vid ändpunkterna. Medelvärdet beräknas från hela delens fallhöjd och horisontella längd. Negativa värden anger motlut. Färgerna bygger på lutningens storlek och övergår mjukt vid 8°, 15° och 25° med två graders toning på vardera sidan. Skalan är vald för visualiseringen och ändrar inte den registrerade svårighetsgraden.

Modellens grundupplösning är cirka 30 meter. Träd, byggnader, snötäcke och preparering kan påverka skillnaden mellan modellen och verklig pist. Diagrammet är inte en exakt mätning av snöytan.

Run `npm run portable` followed by `node test-profile.mjs` to check the slope calculation, split paths and interaction in the standalone file.
