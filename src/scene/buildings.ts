import * as T from 'three'
import { Batch, edges, plan, type Block } from './geometry'

const finishes = [
  { wall: '#dcc5a8', roof: '#c9b097', trim: '#f3e6d2', accent: '#a5755f' },
  { wall: '#e1c0b2', roof: '#c9a49a', trim: '#f4ddd3', accent: '#ab6e58' },
  { wall: '#b6c8bb', roof: '#aebdb6', trim: '#dfece1', accent: '#54847b' },
  { wall: '#dbcba9', roof: '#cbc6ae', trim: '#f5e8c7', accent: '#b08b5f' },
  { wall: '#b7c9cb', roof: '#aabdbf', trim: '#dde8e7', accent: '#557f90' },
  { wall: '#d8cec0', roof: '#c5bbb0', trim: '#eee5d7', accent: '#938372' },
]
const candidateFinish = { wall: '#efefeb', roof: '#ffffff', trim: '#f8fafb', accent: '#69757d' }

function buildingSeed({ polygon }: Block) {
  const [x, z] = polygon[0]
  return Math.abs(Math.round(x * 113) ^ Math.round(z * 79))
}

function roofPlan(block: Block) {
  const p = plan(block.polygon, block.holes)
  const seed = buildingSeed(block)
  const side = seed % 2 ? 1 : -1
  const row = seed % 4 < 2 ? 1 : -1
  const roomWidth = Math.min(4.5, p.width * 0.24)
  const roomDepth = Math.min(3.8, p.depth * 0.24)
  const room = [side, -side]
    .map((i) => ({
      x: p.x + i * (p.width / 2 - roomWidth / 2 - 1.6),
      z: p.z + row * (p.depth / 2 - roomDepth / 2 - 1.6),
      width: roomWidth,
      depth: roomDepth,
    }))
    .find(
      ({ x, z, width, depth }) =>
        width >= 2.2 && depth >= 2 && p.fits(x, z, width + 0.45, depth + 0.45),
    )
  const tankSize = seed % 3 === 0 ? 1.7 : 1.25
  const tank = [
    [p.x - side * (p.width / 2 - 2.2), p.z - row * (p.depth / 2 - 2.1)],
    [p.x, p.z - row * (p.depth / 2 - 2.1)],
  ]
    .map(([x, z]) => ({ x, z, width: tankSize, depth: tankSize }))
    .find(({ x, z, width, depth }) => room && p.fits(x, z, width + 0.5, depth + 0.5))
  return { p, room, tank }
}

export function architecture(
  batch: Batch,
  block: Block,
  candidate: boolean,
  detail: boolean,
  random: () => number,
) {
  const { polygon, height: h } = block
  const seed = buildingSeed(block)
  const finish = candidate ? candidateFinish : finishes[seed % finishes.length]
  const inStudy = candidate || block.study
  batch.body(
    block,
    inStudy ? finish.wall : seed % 2 === 0 ? '#d7d4c9' : '#ddd8ce',
    inStudy ? finish.roof : seed % 2 === 0 ? '#cecac0' : '#d1cbc0',
  )
  if (!detail) return

  const sides = edges(polygon)
  const front = sides.reduce((longest, side) => (side.length > longest.length ? side : longest))
  const sign = T.ShapeUtils.isClockWise(polygon.map(([x, z]) => new T.Vector2(x, z))) ? 1 : -1
  const floors = Math.max(1, Math.round(h / 3.3))
  const storey = h / floors
  const isShopfront = seed % 5 === 0
  const glass = candidate ? '#a4afb5' : inStudy ? '#687f87' : '#a3aca8'
  const darkGlass = candidate ? '#808f98' : '#445b67'
  const trim = inStudy ? finish.trim : '#e5dfd4'
  for (const edge of sides) {
    const { at, length, angle } = edge
    if (length < 0.4) continue
    const middle = length / 2
    const parapet = inStudy ? 0.67 : 0.39
    batch.add(at(middle, 0), h + parapet / 2, length + 0.04, parapet, 0.26, angle, trim)
    if (inStudy) {
      batch.add(at(middle, 0), h + parapet, length + 0.08, 0.15, 0.37, angle, finish.trim)
      batch.add(at(middle, sign * 0.037), h - 0.27, length, 0.24, 0.21, angle, finish.accent)
    }
    if (length < 3 || (!inStudy && random() < 0.24)) continue
    const bays = Math.max(1, Math.round(length / (isShopfront ? 4.1 : 3.05)))
    const pitch = length / bays
    for (let floor = 0; floor < floors; floor++) {
      for (let bay = 0; bay < bays; bay++) {
        const x = pitch * (bay + 0.5)
        const door = floor === 0 && edge === front && (isShopfront || bay === Math.floor(bays / 2))
        const width = Math.min(pitch * (door ? 0.7 : 0.57), door ? 3.2 : 2.15)
        const height = Math.min(storey - 0.45, door ? 2.5 : 1.3)
        const y = door ? height / 2 + 0.13 : storey * (floor + 0.57)
        batch.face(at, x, y, width + 0.25, height + 0.24, sign * 0.025, sign, trim)
        batch.face(at, x, y, width, height, sign * 0.04, sign, glass)
        if (!inStudy) continue
        batch.face(at, x, y + height * 0.32, width, height * 0.29, sign * 0.05, sign, darkGlass)
        batch.face(at, x, y, 0.09, height, sign * 0.054, sign, trim)
        if (edge === front && (floor > 0 || door)) {
          const depth = door ? 0.88 : 0.52
          batch.add(
            at(x, (sign * depth) / 2),
            y + height / 2 + 0.22,
            width + 0.48,
            0.16,
            depth,
            angle,
            door && isShopfront ? finish.accent : trim,
          )
        }
        if (edge === front && floor > 0 && seed % 4 === 1 && bay % 2 === 0) {
          batch.add(at(x, sign * 0.44), y - height / 2 - 0.23, width + 0.6, 0.21, 1.06, angle, trim)
          batch.face(at, x, y - height / 2 + 0.22, width + 0.58, 0.66, sign * 0.95, sign, finish.accent)
        }
      }
    }
  }

  const { p, room, tank } = roofPlan(block)
  if (room) {
    const roomHeight = inStudy ? 2.45 : 1.9
    batch.add(
      p.at(room.x, room.z),
      h + roomHeight / 2,
      room.width,
      roomHeight,
      room.depth,
      p.angle,
      finish.trim,
    )
    batch.add(
      p.at(room.x, room.z),
      h + roomHeight,
      room.width + 0.32,
      0.19,
      room.depth + 0.32,
      p.angle,
      seed % 4 === 1 ? finish.accent : finish.trim,
    )
  }
  if (tank && inStudy) {
    batch.add(p.at(tank.x, tank.z), h + 0.16, tank.width + 0.3, 0.32, tank.depth + 0.3, p.angle, trim)
    batch.cylinder(p.at(tank.x, tank.z), h + 0.79, tank.width, 0.97, '#354751')
    batch.cylinder(p.at(tank.x, tank.z), h + 1.3, tank.width * 0.87, 0.12, '#52646c')
  }
}
export function outline({ polygon, height }: Block) {
  const ring = new Batch()
  for (const edge of edges(polygon)) {
    ring.add(
      edge.at(edge.length / 2, 0),
      height + 0.57,
      edge.length + 0.74,
      0.42,
      0.97,
      edge.angle,
      '#ffffff',
    )
    ring.add(edge.at(edge.length / 2, 0), 0.16, edge.length + 1.35, 0.3, 1.7, edge.angle, '#ffffff')
    ring.add(edge.at(0, 0), height / 2, 0.48, height, 0.48, edge.angle, '#ffffff')
  }
  const mesh = ring.mesh(new T.MeshBasicMaterial({ color: 0xffffff }))
  mesh.castShadow = false
  return mesh
}

// A mipmapped face keeps the cell grid legible at inspection scale without
// introducing shimmer or hundreds of subpixel bars at neighborhood scale.
export function solarMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#849ab1'
  ctx.fillRect(0, 0, 128, 64)
  const blue = ctx.createLinearGradient(0, 0, 128, 64)
  blue.addColorStop(0, '#193556')
  blue.addColorStop(1, '#25486a')
  ctx.fillStyle = blue
  ctx.fillRect(2, 2, 124, 60)
  ctx.fillStyle = '#7496bc'
  ctx.fillRect(63, 2, 2, 60)
  for (let i = 1; i < 6; i++) ctx.fillRect(2, 2 + 10 * i, 124, 1)
  for (let i = 1; i < 12; i++) ctx.fillRect(2 + 10.33 * i, 2, 1, 60)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshLambertMaterial({ map })
}

// Keep rows aligned with each roof's main edge. Use an illustrative rack
// pitch including maintenance gaps, and exclude cells crossing the parapet.
export function panels(block: Block, usable: number, material: T.MeshLambertMaterial) {
  const { polygon, height } = block
  const { p, room, tank } = roofPlan(block)
  const fixtures = [room, tank]
  const nx = Math.max(1, Math.floor((p.width - 3.8) / 2.34))
  const nz = Math.max(1, Math.floor((p.depth - 3.8) / 1.74))
  const cells = []
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const x = p.x + (i - (nx - 1) / 2) * 2.34,
        z = p.z + (j - (nz - 1) / 2) * 1.74
      const clear = fixtures.every(
        (fixture) =>
          !fixture ||
          Math.abs(x - fixture.x) >= (fixture.width + 3.14) / 2 ||
          Math.abs(z - fixture.z) >= (fixture.depth + 2.1) / 2,
      )
      if (clear && p.fits(x, z, 4.1, 2.8))
        cells.push({
          x,
          z,
          distance: Math.max(Math.abs(x - p.x) / p.width, Math.abs(z - p.z) / p.depth),
        })
    }
  }
  cells.sort((a, b) => a.distance - b.distance)
  // Scale the displayed array by the available fraction of this footprint.
  const footprint = Math.abs(T.ShapeUtils.area(polygon.map(([x, z]) => new T.Vector2(x, z))))
  const visible = cells.slice(0, Math.round((cells.length * usable) / footprint))
  const mesh = new T.InstancedMesh(new T.BoxGeometry(2.33, 0.18, 1.29), material, visible.length)
  const placement = new T.Object3D()
  placement.rotation.set(0.17, -p.angle, 0, 'YXZ')
  visible.forEach(({ x, z }, index) => {
    const [a, b] = p.at(x, z)
    placement.position.set(a, height + 0.51, b)
    placement.updateMatrix()
    mesh.setMatrixAt(index, placement.matrix)
  })
  mesh.castShadow = true
  return mesh
}
