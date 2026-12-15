import * as T from 'three'

export type Point = number[]
export type Polygon = Point[]
export type Block = { polygon: Polygon; height: number; study?: boolean; holes?: Polygon[] }

export function inside([x, z]: Point, polygon: Polygon) {
  let result = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = polygon[i],
      [c, d] = polygon[j]
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) result = !result
  }
  return result
}

export function bounds(polygon: Polygon) {
  const xs = polygon.map((p) => p[0]),
    zs = polygon.map((p) => p[1])
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    z0 = Math.min(...zs),
    z1 = Math.max(...zs)
  return { x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, width: x1 - x0, depth: z1 - z0 }
}

export function edges(poly: Polygon, closed = true) {
  return poly.slice(0, closed ? poly.length : -1).map(([x, z], i) => {
    const [a, b] = poly[(i + 1) % poly.length]
    const angle = Math.atan2(b - z, a - x)
    return { x, z, angle, length: Math.hypot(a - x, b - z), at: frame(x, z, angle) }
  })
}

export function frame(x: number, z: number, angle: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return (u: number, v: number) => [x + c * u - s * v, z + s * u + c * v]
}

export function plan(poly: Polygon, holes: Polygon[] = []) {
  const { x, z, angle } = edges(poly).sort((a, b) => b.length - a.length)[0]
  const inverse = frame(0, 0, -angle)
  const local = poly.map(([a, b]) => inverse(a - x, b - z))
  const voids = holes.map((ring) => ring.map(([a, b]) => inverse(a - x, b - z)))
  const box = bounds(local)
  const fits = (u: number, v: number, w: number, d: number) =>
    [-1, 0, 1].every((i) =>
      [-1, 0, 1].every((j) => {
        const point = [u + (w * i) / 2, v + (d * j) / 2]
        return inside(point, local) && !voids.some((ring) => inside(point, ring))
      }),
    )
  return { ...box, angle, at: frame(x, z, angle), fits }
}

// Bake repeated details into a single colored buffer per layer to cap draw calls.
const cube = new T.BoxGeometry().toNonIndexed()
const crown = new T.IcosahedronGeometry(0.5, 0)
const drum = new T.CylinderGeometry(0.5, 0.5, 1, 12).toNonIndexed()
const color = new T.Color()
export class Batch {
  positions: number[] = []
  colors: number[] = []
  add(
    [x, z]: Point,
    y: number,
    w: number,
    h: number,
    d: number,
    angle: number,
    tint: string,
    shape = cube,
  ) {
    const a = Math.cos(angle),
      b = Math.sin(angle)
    const p = shape.attributes.position
    const { r, g, b: blue } = color.set(tint)
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * w,
        v = p.getZ(i) * d
      this.positions.push(x + u * a - v * b, y + p.getY(i) * h, z + u * b + v * a)
      this.colors.push(r, g, blue)
    }
  }
  cylinder(pos: Point, y: number, w: number, h: number, tint: string) {
    this.add(pos, y, w, h, w, 0, tint, drum)
  }
  foliage(pos: Point, y: number, w: number, h: number, tint: string, angle: number) {
    this.add(pos, y, w, h, w, angle, tint, crown)
  }
  leaf(pos: Point, y: number, w: number, h: number, d: number, angle: number, tint: string) {
    this.add(pos, y, w, h, d, angle, tint, crown)
  }
  face(
    at: ReturnType<typeof frame>,
    x: number,
    y: number,
    width: number,
    height: number,
    offset: number,
    sign: number,
    tint: string,
  ) {
    const [a, b] = at(x - width / 2, offset)
    const [c, d] = at(x + width / 2, offset)
    const low = y - height / 2,
      high = y + height / 2
    const { r, g, b: blue } = color.set(tint)
    if (sign > 0)
      this.positions.push(a, low, b, c, low, d, c, high, d, a, low, b, c, high, d, a, high, b)
    else this.positions.push(c, low, d, a, low, b, a, high, b, c, low, d, a, high, b, c, high, d)
    for (let i = 0; i < 6; i++) this.colors.push(r, g, blue)
  }
  body({ polygon, height: h, holes = [] }: Block, wall: string, roof: string) {
    const contour = polygon.map(([x, z]) => new T.Vector2(x, z))
    const cutouts = holes.map((ring) => ring.map(([x, z]) => new T.Vector2(x, z)))
    const points = [polygon, ...holes].flat()
    const faces = T.ShapeUtils.triangulateShape(contour, cutouts)
    color.set(roof)
    for (const [a, b, c] of faces) {
      for (const index of [c, b, a]) {
        const [x, z] = points[index]
        this.positions.push(x, h, z)
        this.colors.push(color.r, color.g, color.b)
      }
    }
    color.set(wall)
    for (const ring of [polygon, ...holes]) {
      const clockwise = T.ShapeUtils.isClockWise(ring.map(([x, z]) => new T.Vector2(x, z)))
      const outward = ring === polygon ? clockwise : !clockwise
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length]
        const [x, z] = outward ? a : b,
          [u, v] = outward ? b : a
        this.positions.push(x, 0, z, u, 0, v, u, h, v, x, 0, z, u, h, v, x, h, z)
        for (const shade of [0.72, 0.72, 1, 0.72, 1, 1]) {
          this.colors.push(color.r * shade, color.g * shade, color.b * shade)
        }
      }
    }
  }
  mesh(material: T.Material = new T.MeshLambertMaterial({ vertexColors: true })) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}
