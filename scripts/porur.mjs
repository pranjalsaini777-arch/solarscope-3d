/**
 * node scripts/porur.mjs rebuilds the demo from the bundled WGS84 extract.
 * To update the extract, pass a downloaded OSM map.json file as argument 1.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const file = (name) => new URL('../src/data/porur.' + name, import.meta.url)
const origin = [80.156922, 13.03622]
// Local tangent approximation for WGS84 at 13.03622° N. Screen y increases south.
const project = ([lon, lat]) => [
  +((lon - origin[0]) * 108469).toFixed(2),
  +((origin[1] - lat) * 110631).toFixed(2),
]
const roofs = [
  1052431753, 635156301, 1052910663, 1052912691, 1052432904, 1052432908, 1052725698, 1052403267,
  1052926462, 1052622080, 1052621397, 1052399945, 1052910670, 1052911517, 1052910688, 1052400397,
  1052908172, 1052708452, 1052913385, 1052403265, 1052908195, 1052913388, 1052426416, 1052430177,
]
const heights = [
  12, 17, 11, 15, 14, 9, 10, 13, 9, 8, 6, 11, 12, 9, 10, 14, 8, 11, 13, 12, 16, 7, 10, 13,
]
const boundary = [
  [-170, -146],
  [169, -139],
  [170, 136],
  [-168, 146],
]
const widths = {
  motorway: 10,
  trunk: 9,
  primary: 8,
  secondary: 7,
  tertiary: 7,
  residential: 5,
  unclassified: 5,
  service: 3.8,
  living_street: 4,
  footway: 1.8,
  path: 1.5,
  pedestrian: 3,
}

function extract(path) {
  const { elements } = JSON.parse(readFileSync(path))
  const nodes = new Map(elements.filter((e) => e.type === 'node').map((n) => [n.id, [n.lon, n.lat]]))
  const features = []
  for (const { type, tags, id, nodes: refs, timestamp } of elements) {
    if (type !== 'way' || !tags) continue
    const building =
      tags.building && tags.building !== 'no' && refs.length >= 4 && refs.at(-1) === refs[0]
    const highway = tags.highway
    if (
      !building &&
      (!highway ||
        tags.area === 'yes' ||
        tags.tunnel === 'yes' ||
        !Object.hasOwn(widths, highway.replace(/_link$/, '')))
    )
      continue
    const line = refs.map((n) => nodes.get(n))
    if (!line.some((p) => project(p).every((v) => Math.abs(v) < 460))) continue
    const geometry = building
      ? { type: 'Polygon', coordinates: [line] }
      : { type: 'LineString', coordinates: line }
    features.push({
      type: 'Feature',
      properties: {
        osmWay: id,
        timestamp,
        name: tags.name,
        ...(building ? { building: tags.building } : { highway }),
      },
      geometry,
    })
  }
  return {
    type: 'FeatureCollection',
    source: '© OpenStreetMap contributors',
    sourceDate: new Date().toISOString().slice(0, 10),
    url: 'https://api.openstreetmap.org/api/0.6/map.json?bbox=80.143,13.030,80.168,13.049',
    license: 'https://www.openstreetmap.org/copyright',
    features,
  }
}

function side([x, y], [u, v], [a, b]) {
  return (u - x) * (b - y) - (v - y) * (a - x)
}

function edges(ring) {
  return ring.map((start, index) => [start, ring[(index + 1) % ring.length]])
}

function contains(ringEdges, [x, y]) {
  let inside = false
  for (const [[a, b], [c, d]] of ringEdges) {
    if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) inside = !inside
  }
  return inside
}

function segmentsMeet(a, b, c, d) {
  // Axis checks distinguish contact from separated collinear segments.
  const rangesOverlap = [0, 1].every(
    (i) =>
      Math.max(Math.min(a[i], b[i]), Math.min(c[i], d[i])) <=
      Math.min(Math.max(a[i], b[i]), Math.max(c[i], d[i])),
  )
  return rangesOverlap && side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0
}

const studyEdges = edges(boundary)
function touchesStudy(polygon) {
  // A footprint can cross the study boundary without either ring containing a vertex.
  const footprintEdges = edges(polygon)
  return (
    polygon.some((point) => contains(studyEdges, point)) ||
    boundary.some((point) => contains(footprintEdges, point)) ||
    footprintEdges.some(([a, b]) => studyEdges.some(([c, d]) => segmentsMeet(a, b, c, d)))
  )
}

const raw = process.argv[2] ? extract(process.argv[2]) : JSON.parse(readFileSync(file('geojson')))
const { features, ...meta } = raw
const candidates = [],
  buildings = [],
  streets = []
for (const {
  properties: { osmWay, highway, building, name },
  geometry: { coordinates },
} of features) {
  if (highway) {
    streets.push({
      points: coordinates.map(project),
      width: widths[highway.replace(/_link$/, '')],
      name,
    })
    continue
  }
  const polygon = coordinates[0].slice(0, -1).map(project)
  const i = roofs.indexOf(osmWay)
  if (i === -1) {
    const study = touchesStudy(polygon)
    buildings.push({
      polygon,
      height: 6 + (osmWay % 7),
      osmWay,
      building,
      name,
      study,
      id: study ? 'MAP-' + osmWay : undefined,
    })
  } else {
    candidates[i] = { id: 'POR-' + String(i + 1).padStart(2, '0'), polygon, height: heights[i], osmWay }
  }
}
assert.equal(candidates.length, heights.length)
assert.equal(new Set(roofs).size, roofs.length)
// A separating axis proves the two rings cannot intersect, even for concave footprints.
function separated(p, q) {
  return p.some(([x, y], i) => {
    const [u, v] = p[(i + 1) % p.length]
    const projectNormal = ([a, b]) => a * (v - y) - b * (u - x)
    const a = p.map(projectNormal)
    const b = q.map(projectNormal)
    return Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a)
  })
}
for (const i of roofs.keys()) {
  const { polygon, id } = candidates[i]
  for (const other of candidates.slice(0, i)) {
    assert(
      separated(polygon, other.polygon) || separated(other.polygon, polygon),
      `Check separation of ${id} and ${other.id}`,
    )
  }
  assert.equal(new Set(polygon.map((p) => p.join())).size, polygon.length)
  for (const [j, a] of polygon.entries()) {
    const b = polygon[(j + 1) % polygon.length]
    boundary.forEach((p, k) => assert(side(p, boundary[(k + 1) % boundary.length], a) > 0))
    polygon.forEach((c, k) => {
      const d = polygon[(k + 1) % polygon.length]
      if (a !== c && a !== d && b !== c && b !== d)
        assert(side(a, b, c) * side(a, b, d) > 0 || side(c, d, a) * side(c, d, b) > 0)
    })
  }
  console.log(
    id,
    Math.abs(
      polygon.reduce((sum, a, j) => sum + side([0, 0], a, polygon[(j + 1) % polygon.length]), 0),
    ) / 2,
  )
}
const studyBuildingCount = candidates.length + buildings.filter(({ study }) => study).length
const data = {
  origin,
  candidates,
  buildings,
  streets,
  boundary,
  studyBuildingCount,
  source: meta.source,
  sourceDate: meta.sourceDate,
}
console.log(meta, { studyBuildingCount, contextBuildings: buildings.length, streets: streets.length })
if (process.argv[2]) writeFileSync(file('geojson'), JSON.stringify(raw) + '\n')
writeFileSync(file('json'), JSON.stringify(data) + '\n')
