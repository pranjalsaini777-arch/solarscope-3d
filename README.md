# SolarScope 3D

Explore 266 mapped buildings near Arcot Road in Porur, Chennai, and compare the 24 ranked solar sites. All solar estimates have **low confidence**. Confirm roof condition, usable area, shade, structural capacity, access, ownership and electrical details on site.

## Run the demo

Open `dist/SolarScope-3D.html` directly in Chrome or Edge. The single file includes the map data, 3D engine, font and controls. It can start without an internet connection. If WebGL is unavailable, the app switches to the interactive 2D map.

To build from source, use a current Node.js installation with npm. The project was tested with Node 26 and npm 11.

```sh
npm ci
npm run dev
```

`npm run build` type-checks the app and builds both the static site in `dist/` and the portable file. Use `npm run preview` to preview the static site. No credentials, API billing, backend or live map requests are required.

## Try a survey decision

1. Select **POR-04** and open **Assumptions & limits**. It starts at 92, but the available span and structural capacity need verification.
2. Search for **POR-21** in Site ranking. Bookmark both candidates and compare them. POR-21 starts at 87.
3. Return to POR-04, choose **Scenario** and lower usable roof area from 77% to 40%. Its score falls to 75 and POR-21 moves ahead. Open **Survey shortlist** to see the new order and download a CSV.
4. Reset the scenario and play the sun animation. Follow the shadows as the light moves from morning to evening and back. Select **266 mapped buildings** to find another footprint by name or ID.

Drag to orbit in 3D, right-drag to pan, and scroll or pinch to zoom. In 2D, drag to pan. With the canvas focused, arrow keys rotate the scene or pan the map. Shift plus an arrow key pans the 3D view. Reset view fits the study area. At smaller scales, nearby score labels hide to keep other roofs visible. Every candidate is still selectable from its footprint or the ranking.

The shortlist stays in the current tab through reloads if the browser allows session storage. Scenario adjustments last until reset or reload. The CSV includes each selected site's current inputs, confidence, survey question and source way ID.

## Inputs and calculations

- The [data notes](src/data/README.md) document the 15 December 2026 [OpenStreetMap](https://www.openstreetmap.org/copyright) extract, ODbL attribution, original WGS84 geometries, projection and offline rebuild. The 340 × 292 m study area includes all 266 mapped footprints that touch its boundary or lie inside it. The 1,266 other buildings provide visual context. Buildings absent from OpenStreetMap may be missing.
- Each [local site profile](src/analysis/sites/) supplies illustrative usable share, shade loss, annual yield, roof layout, survey access, constraints and questions. Heights, scene details, sun direction, shadow lengths and the suggested panel arrangement are illustrative. No rooftop irradiance or structural measurements were available.
- The [model defaults](src/analysis/profiles.ts) and [calculations](src/analysis/index.ts) are independent of the renderer. The score adds up to 35 points for usable area, 25 for sunlight, 20 for remaining light after shade, 10 for roof suitability and 10 for access. Area and yield saturate at 600 m² and 1,800 kWh/kWp per year. Scores of 70 and above are high, 45–69 medium and lower scores need review. Equal scores sort by building ID.
- Capacity is usable area times 0.16 kWp/m², capped at 120 kWp. Annual kWh is capacity times assumed specific yield times the unshaded share times system efficiency, rounded to the nearest 10 kWh. The default system efficiency is 85%. The efficiency control affects energy alone.

## Verification

```sh
npm test
npm run test:e2e
npm run build
npm run check:portable
node scripts/porur.mjs
```

The browser checks use an installed Google Chrome. The end-to-end suite starts a local server automatically and tests selection, ranking, search, scenario changes, two-site comparison, shortlist persistence, CSV download, WebGL fallback and phone controls. The portable check opens the file from disk in an offline browser and checks for external requests. The data script validates footprint geometry and rebuilds the projected dataset from the bundled GeoJSON.

