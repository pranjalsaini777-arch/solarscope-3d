# Porur street and building extract

The [OpenStreetMap map export](https://api.openstreetmap.org/api/0.6/map.json?bbox=80.143,13.030,80.168,13.049) was downloaded on 15 December 2026. Map data © OpenStreetMap contributors, available under the [Open Database License 1.0](https://www.openstreetmap.org/copyright). Both the filtered extract and its projected derivative are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Each feature retains the original way ID and way edit timestamp. A way edit date does not establish the date of a site survey.

The demo follows Arcot Road northeast of Porur Junction, Chennai. The study boundary spans 340 m east to west and 292 m north to south. The map includes all 266 OpenStreetMap building footprints that touch or intersect the boundary, including 33 that cross it. It keeps the complete outline of each building at the edge.

The 24 buildings with `POR-` IDs have illustrative solar profiles. The other 242 study buildings have `MAP-` IDs derived from their OpenStreetMap way IDs. Each record stores its `osmWay`, which links to the original feature. POR-01 is [OpenStreetMap way 1052431753](https://www.openstreetmap.org/way/1052431753). Another 1,266 footprints and 233 street segments provide wider map context.

A [buffered OpenStreetMap API query](https://api.openstreetmap.org/api/0.6/map.json?bbox=80.1545,13.0342,80.1593,13.0383) on 15 December 2026 returned the same geometry for all 266 study buildings. The query contained zero building multipolygons or explicitly mapped building parts. Physical buildings missing from the source map can still be absent.

- `porur.geojson` contains longitude and latitude in WGS84. The extract includes closed building ways and selected highway ways with at least one vertex inside a 920 m square. It excludes multipolygon assembly, underground streets and area highways. Long ways can extend outside the square. Map coverage may be incomplete.
- `porur.json` contains local metres east and south from [80.156922, 13.036220]. WGS84 scale at the origin is approximated by 108,469 m per longitude degree and 110,631 m per latitude degree. Locations are rounded to 0.01 m for rendering. The map is suitable for visual estimates.
- Candidate heights were assigned manually. Surrounding heights are 6–12 m based on the way ID. Street widths are assigned by road class. All three are illustrative. Overpasses and crossings are flattened.

Run `node scripts/porur.mjs` from the project root to rebuild the projected file entirely offline. The script checks all 24 candidate rings for repeated vertices, self-intersections, separation from other candidates and containment within the study boundary. To refresh, download the linked export and run `node scripts/porur.mjs path/to/map.json` on the download date. Recheck way IDs and locations after a refresh.
