import * as T from 'three'
import area from '../data/porur.json'
import { Batch, bounds, edges, type Block, type Point, type Polygon } from './geometry'
import { architecture } from './buildings'
import { shadowLayer } from './lighting'

export function neighborhood(scene: T.Scene) {
  let seed = 94667
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const buildings = new Batch(),
    extras = new Batch()
  const size = 1024,
    scale = 4
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * scale
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)
  ctx.fillStyle = '#e5dfd2'
  ctx.fillRect(0, 0, size, size)
  ctx.translate(size / 2, size / 2)
  ctx.lineCap = ctx.lineJoin = 'round'
  function pathTo(path: Polygon, closed = false) {
    ctx.beginPath()
    for (const [x, z] of path) ctx.lineTo(x, z)
    if (closed) ctx.closePath()
  }
  function line(path: Polygon, width: number, stroke: string, closed = false) {
    pathTo(path, closed)
    ctx.lineWidth = width
    ctx.strokeStyle = stroke
    ctx.stroke()
  }
  pathTo(area.boundary, true)
  ctx.fillStyle = '#e9e2d2'
  ctx.fill()
  for (let i = 0; i < 9800; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#806c4b14' : '#fbf5e124'
    const radius = 0.28 + rand() * 0.95
    ctx.fillRect((rand() - 0.5) * size, (rand() - 0.5) * size, radius, radius)
  }
  const blocks: Block[] = [
    ...area.buildings,
    ...area.candidates.map((block) => ({ ...block, study: true })),
  ]
  for (const { polygon, study } of blocks) {
    line(polygon, 5.6, study ? '#cbbda6' : '#d1c9ba', true)
    line(polygon, 5, study ? '#eee2cb' : '#e9e0d2', true)
  }
  for (const [extra, color] of [
    [3.3, '#c2b9a6'],
    [2.8, '#f1e8d6'],
    [0.78, '#a0a7a8'],
    [0, '#939fa4'],
  ] as const) {
    for (const street of area.streets) line(street.points, street.width + extra, color)
  }
  ctx.lineCap = 'butt'
  for (const { points, width } of area.streets) {
    if (width >= 7) {
      for (const { at, length } of edges(points, false)) {
        for (const sign of [-1, 1]) {
          const offset = sign * (width * 0.5 - 0.39)
          line([at(0, offset), at(length, offset)], 0.21, '#e4e2d6')
        }
      }
    }
    ctx.setLineDash(width >= 7 ? [3.6, 2.9] : [2.1, 3.6])
    line(points, width >= 7 ? 0.31 : 0.19, width >= 7 ? '#f5e7bf' : '#e7e6db')
    ctx.setLineDash([])
    if (width >= 7) continue
    for (const { at, length, angle } of edges(points, false)) {
      if (length < 10 || Math.hypot(...at(length / 2, 0)) > 220) continue
      for (let i = 5 + rand() * 12; i < length - 3; i += 10 + rand() * 22) {
        if (width < 7 && rand() < 0.65) continue
        const v = (rand() < 0.5 ? -1 : 1) * width * 0.24
        const tint = ['#f7ecdb', '#ddbc65', '#607a83', '#b96653', '#e4e4db'][Math.floor(rand() * 5)]
        extras.add(at(i, v), 0.53, 4, 0.94, 1.74, angle, tint)
        extras.add(at(i, v), 1.08, 2.63, 0.52, 1.54, angle, '#889396')
        extras.add(at(i, v), 1.38, 1.72, 0.18, 1.44, angle, tint)
      }
    }
  }
  ctx.setLineDash([])
  for (const block of area.buildings) {
    const { x, z } = bounds(block.polygon)
    architecture(buildings, block, false, block.study || Math.hypot(x, z) < 175, rand)
  }
  scene.add(buildings.mesh())

  // Small occupancy raster for placing trees in gaps without intersecting
  // roads, buildings or each other.
  const mask = document.createElement('canvas')
  mask.width = mask.height = 640
  const m = mask.getContext('2d')!
  m.translate(320, 320)
  for (const { width, points } of area.streets) {
    m.beginPath()
    for (const [x, z] of points) m.lineTo(x, z)
    m.lineWidth = width + 3
    m.stroke()
  }
  for (const { polygon } of blocks) {
    m.beginPath()
    for (const [x, z] of polygon) m.lineTo(x, z)
    m.closePath()
    m.lineWidth = 4
    m.fill()
    m.stroke()
    line(polygon, 5, '#4745400c', true)
    line(polygon, 2.9, '#47454012', true)
    line(polygon, 1.4, '#4745401d', true)
  }
  const occupied = m.getImageData(0, 0, 640, 640).data
  function tree([x, z]: Point) {
    const cell = Math.round(x) + 320 + 640 * (Math.round(z) + 320)
    if (occupied[4 * cell + 3] !== 0 || Math.abs(x) > 308 || Math.abs(z) > 308) return
    const r = 1.78 + rand() * 1.96
    for (let i = -5; i <= 5; i++)
      for (let j = -5; j <= 5; j++) {
        if (i * i + j * j < 30) occupied[4 * (cell + i + j * 640) + 3] = 255
      }
    const h = r * (2.3 + rand())
    const tint = ['#829672', '#759466', '#9ca46a', '#8aa875', '#81a285'][Math.floor(rand() * 5)]
    const pos = [x, z]
    extras.add(pos, h * 0.29, 0.47, h * 0.58, 0.47, 0, '#a19980')
    if (rand() < 0.12 && Math.hypot(x, z) < 210) {
      extras.add(pos, h * 0.58, 0.43, h * 1.13, 0.43, 0, '#968066')
      const turn = rand() * Math.PI * 2
      for (let i = 0; i < 5; i++) {
        const heading = turn + (i * Math.PI * 2) / 5
        extras.leaf(
          [x + Math.cos(heading) * r * 0.64, z + Math.sin(heading) * r * 0.64],
          h * 1.09,
          r * 1.55,
          0.56,
          r * 0.55,
          heading,
          tint,
        )
      }
      return
    }
    extras.foliage(pos, h * 0.7, r * 2.14, h * 0.77, tint, rand() * 6)
    if (Math.hypot(x, z) < 184) {
      extras.foliage([x + r * 0.55, z - r * 0.4], h * 0.6, r * 1.49, h * 0.51, tint, rand() * 6)
      extras.foliage([x - r * 0.47, z + r * 0.4], h * 0.63, r * 1.53, h * 0.59, tint, rand() * 6)
    }
    ctx.fillStyle = '#465d4625'
    ctx.beginPath()
    ctx.arc(x, z, r * 0.88, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const { points, width } of area.streets) {
    for (const { at, length } of edges(points, false)) {
      for (let i = rand() * 15; i < length; i += 7 + rand() * 13)
        tree(at(i, (width * 0.5 + 3) * (rand() < 0.5 ? 1 : -1)))
    }
  }
  for (let i = 0; i < 2300; i++) tree([(rand() - 0.5) * 516, (rand() - 0.5) * 516])
  const streetscape = extras.mesh()
  streetscape.layers.enable(shadowLayer)
  scene.add(streetscape)
  ctx.setLineDash([])
  line(area.boundary, 2.6, '#faf0dab8', true)
  ctx.setLineDash([3.4, 2.5])
  line(area.boundary, 0.95, '#617e76', true)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const ground = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshLambertMaterial({ map }))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)
  return map
}

// Keep the street activity deterministic when the time slider moves backwards.
export function createTraffic(scene: T.Scene) {
  const routes = area.streets
    .filter(({ width }) => width >= 7)
    .map(({ width, points }) => {
      const segments = edges(points, false)
      const length = segments.reduce((sum, segment) => sum + segment.length, 0)
      const distance = Math.min(
        ...segments.map((segment) => Math.hypot(...segment.at(segment.length / 2, 0))),
      )
      return { segments, length, width, distance }
    })
    .filter(({ length, distance }) => length > 55 && distance < 185)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 8)
  const cars = routes.flatMap((route, index) =>
    Array.from({ length: route.length >= 110 ? 3 : 1 }, (_, car) => ({
      route,
      offset: (car + 0.4 + (index % 3) / 4) * 29 + index * 11,
      speed: (car % 2 === 0 ? 1 : -1) * (30 + (index % 4) * 7),
      tint: ['#dec076', '#e1e3df', '#688498', '#b96858', '#f4d7ad'][(index + car) % 5],
    })),
  )
  const body = new T.InstancedMesh(
    new T.BoxGeometry(3.67, 0.73, 1.64),
    new T.MeshLambertMaterial(),
    cars.length,
  )
  const windows = new T.InstancedMesh(
    new T.BoxGeometry(2.13, 0.45, 1.47),
    new T.MeshLambertMaterial({ color: '#4a626d' }),
    cars.length,
  )
  const roofs = new T.InstancedMesh(
    new T.BoxGeometry(1.67, 0.12, 1.41),
    new T.MeshLambertMaterial(),
    cars.length,
  )
  const parts = [body, windows, roofs]
  for (const part of parts) {
    part.frustumCulled = false
    part.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(part)
  }
  const color = new T.Color()
  for (const [index, car] of cars.entries()) {
    body.setColorAt(index, color.set(car.tint))
    roofs.setColorAt(index, color)
  }
  const placement = new T.Object3D()
  return (hour: number) => {
    for (const [index, car] of cars.entries()) {
      const { route, offset, speed } = car
      const along = T.MathUtils.euclideanModulo(offset + (hour - 6) * speed, route.length)
      let start = 0
      for (const segment of route.segments) {
        if (along > start + segment.length) {
          start += segment.length
          continue
        }
        const heading = Math.sign(speed)
        const [x, z] = segment.at(along - start, route.width * -0.24 * heading)
        const life = Math.min(1, along / 4, (route.length - along) / 4)
        placement.scale.setScalar(Math.max(0.025, life))
        placement.rotation.y = -segment.angle + (speed < 0 ? Math.PI : 0)
        for (const [part, y] of [
          [body, 0.42],
          [windows, 0.97],
          [roofs, 1.24],
        ] as const) {
          placement.position.set(x, y * life, z)
          placement.updateMatrix()
          part.setMatrixAt(index, placement.matrix)
        }
        break
      }
    }
    for (const part of parts) part.instanceMatrix.needsUpdate = true
  }
}
