import { useLayoutEffect, useRef } from 'react'
import area from '../data/porur.json'
import { mappedBuildings } from '../study'
import type { SceneProps } from './types'

type Point = { x: number; y: number }
type Camera = Point & { zoom: number }
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

function trace(points: number[][], path = new Path2D(), closed = true) {
  path.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) path.lineTo(points[i][0], points[i][1])
  if (closed) path.closePath()
  return path
}

function center(points: number[][]) {
  const mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2
  return { x: mid(points.map((p) => p[0])), y: mid(points.map((p) => p[1])) }
}

// Anchors follow the named OSM ways. Keep text upright in the north-up view.
const labels: [string, number, number, number, number][] = [
  ['Arcot Road', 4, 17, -56, 0],
  ['1st Cross Street', -82, -25, 87, 1.2],
  ['2nd Cross Street', -187, -1, 0, 1.2],
  ['Thiruvalluvar Street', 22, 144, 85, 1.5],
  ['Rajagopal Street', 73, 144, -90, 1.3],
  ['Badrachalam Street', 104, 145, 89, 1.6],
  ['Arcot Road', 152, -86, -26, 1.35],
  ['Mount Poonamallee Highway', -212, 114, 30, 1.1],
]

function createMap(canvas: HTMLCanvasElement, initial: SceneProps) {
  const ctx = canvas.getContext('2d')!
  const buildings = new Path2D()
  for (const { polygon } of area.buildings) trace(polygon, buildings)
  const streets = new Map<number, Path2D>()
  for (const { points, width } of area.streets)
    streets.set(width, trace(points, streets.get(width), false))
  const roof = ({ id, polygon }: { id: string; polygon: number[][] }) => ({
    id,
    path: trace(polygon),
    ...center(polygon),
  })
  const candidates = area.candidates.map(roof)
  const mapped = mappedBuildings.map(roof)
  const roofs = [...candidates, ...mapped]
  const boundary = trace(area.boundary)
  const home = { ...center(area.boundary), zoom: 1 }
  const span = (axis: number) => {
    const coords = area.boundary.map((p) => p[axis])
    return Math.max(...coords) - Math.min(...coords)
  }
  const extent = [span(0), span(1)]
  let props = initial,
    camera = home,
    anchor = { x: 0, y: 0 }
  let width = 0,
    height = 0,
    fit = 1,
    ratio = 1,
    frame = 0,
    animation = 0
  let hover: string | null = null
  const scale = () => camera.zoom * fit
  const screen = (p: Point) => ({
    x: anchor.x + (p.x - camera.x) * scale(),
    y: anchor.y + (p.y - camera.y) * scale(),
  })
  const world = (p: Point) => ({
    x: camera.x + (p.x - anchor.x) / scale(),
    y: camera.y + (p.y - anchor.y) / scale(),
  })

  function draw() {
    frame = 0
    const s = scale()
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.fillStyle = '#f8f7f2'
    ctx.fillRect(0, 0, width, height)
    ctx.save()
    ctx.translate(anchor.x, anchor.y)
    ctx.scale(s, s)
    ctx.translate(-camera.x, -camera.y)
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.fillStyle = '#edf2eb'
    ctx.fill(boundary)
    ctx.fillStyle = '#e5e4de'
    ctx.fill(buildings)
    ctx.lineWidth = 0.85 / s
    ctx.strokeStyle = '#d7d7cf'
    ctx.stroke(buildings)
    for (const casing of [true, false]) {
      for (const [w, path] of streets) {
        ctx.lineWidth = w + (casing ? 2 / s : 0)
        ctx.strokeStyle = casing ? '#c6c8c4' : w >= 7 ? '#d0d3d1' : '#dadcd9'
        ctx.stroke(path)
      }
    }
    ctx.fillStyle = '#aebebc'
    ctx.strokeStyle = '#778c8b'
    ctx.lineWidth = 0.7 / s
    for (const { path } of mapped) {
      ctx.fill(path)
      ctx.stroke(path)
    }
    ctx.setLineDash([6 / s, 5 / s])
    ctx.lineWidth = 1.5 / s
    ctx.strokeStyle = '#48685fc2'
    ctx.stroke(boundary)
    ctx.setLineDash([])
    const emphasized = mapped.filter(({ id }) => id === props.selected || id === hover)
    for (const { id, path } of [...candidates, ...emphasized]) {
      const selected = id === props.selected
      ctx.save()
      if (selected || hover === id) {
        ctx.shadowBlur = 9 * ratio
        ctx.shadowColor = '#253e3680'
        ctx.lineWidth = (selected ? 6 : 4) / s
        ctx.strokeStyle = '#fff'
        ctx.stroke(path)
      }
      ctx.shadowBlur = 0
      ctx.fillStyle = props.colors[id] ?? '#3f8194'
      ctx.fill(path, 'evenodd')
      ctx.restore()
    }
    ctx.restore()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const [name, x, y, angle, threshold] of labels) {
      if (s < threshold) continue
      const p = screen({ x, y })
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate((angle * Math.PI) / 180)
      ctx.font =
        name === 'Arcot Road'
          ? '600 12px "Inter Variable", sans-serif'
          : '500 11px "Inter Variable", sans-serif'
      ctx.strokeStyle = '#ffffffdb'
      ctx.lineWidth = 3
      ctx.strokeText(name, 0, 0)
      ctx.fillStyle = '#5d6565'
      ctx.fillText(name, 0, 0)
      ctx.restore()
    }
    props.onProject(Object.fromEntries([...candidates, ...emphasized].map((r) => [r.id, screen(r)])), 0)
  }
  function redraw() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    ratio = Math.min(devicePixelRatio, 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    const { left, right, top, bottom } = props.inset
    anchor = { x: (width + left - right) / 2, y: (height + top - bottom) / 2 }
    fit = Math.max(
      0.1,
      Math.min((width - left - right) / extent[0], (height - top - bottom) / extent[1]),
    )
    redraw()
  }
  function move(next: Camera) {
    camera = {
      x: clamp(next.x, -320, 320),
      y: clamp(next.y, -320, 320),
      zoom: clamp(next.zoom, 0.6, 8),
    }
    redraw()
  }
  function update(next: SceneProps) {
    const prev = props
    props = next
    const { command, selected } = props
    const { left, right, top, bottom } = prev.inset
    if (
      left !== next.inset.left ||
      right !== next.inset.right ||
      top !== next.inset.top ||
      bottom !== next.inset.bottom
    )
      resize()
    if (selected !== prev.selected || roofs.some((r) => prev.colors[r.id] !== props.colors[r.id]))
      redraw()
    if (!command || command.serial === prev.command?.serial || command.type === 'north') return
    const roof = roofs.find((r) => r.id === selected)
    let target = home
    if (command.type === 'focus' && roof)
      target = { x: roof.x, y: roof.y, zoom: roof.id.startsWith('MAP-') ? 4.1 : 3.2 }
    if (command.type === 'zoomIn' || command.type === 'zoomOut')
      target = { ...camera, zoom: camera.zoom * (command.type === 'zoomIn' ? 1.35 : 1 / 1.35) }
    const start = camera,
      time = performance.now()
    cancelAnimationFrame(animation)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return move(target)
    function step(now: number) {
      const t = clamp((now - time) / 300, 0, 1)
      if (t === 1) return move(target)
      const lerp = (a: number, b: number) => a + (b - a) * (1 - (1 - t) ** 3)
      move({
        x: lerp(start.x, target.x),
        y: lerp(start.y, target.y),
        zoom: lerp(start.zoom, target.zoom),
      })
      animation = requestAnimationFrame(step)
    }
    animation = requestAnimationFrame(step)
  }
  const pointers = new Map<number, Point>()
  let tap: Point | null = null
  function point(e: MouseEvent) {
    const box = canvas.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  function hit(p: Point) {
    const { x, y } = world(p)
    ctx.save()
    ctx.resetTransform()
    const id = roofs.find((r) => ctx.isPointInPath(r.path, x, y, 'evenodd'))?.id ?? null
    ctx.restore()
    return id
  }
  function setHover(id: string | null) {
    canvas.style.cursor = pointers.size ? 'grabbing' : id ? 'pointer' : 'grab'
    if (hover === id) return
    hover = id
    props.onHover(id)
    redraw()
  }
  function transform(from: Point, to: Point, factor: number) {
    const p = world(from)
    const zoom = clamp(camera.zoom * factor, 0.6, 8)
    move({ x: p.x - (to.x - anchor.x) / (fit * zoom), y: p.y - (to.y - anchor.y) / (fit * zoom), zoom })
  }
  const controller = new AbortController()
  const options = { signal: controller.signal }
  canvas.addEventListener(
    'keydown',
    (e) => {
      const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
      const y = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
      if (!x && !y) return
      e.preventDefault()
      cancelAnimationFrame(animation)
      move({ ...camera, x: camera.x + (x * 28) / scale(), y: camera.y + (y * 28) / scale() })
    },
    options,
  )
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      cancelAnimationFrame(animation)
      const factor = e.deltaMode === 0 ? 0.0018 : 0.045
      transform(point(e), point(e), Math.exp(-e.deltaY * factor))
    },
    { ...options, passive: false },
  )
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || pointers.size >= 2) return
      cancelAnimationFrame(animation)
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, point(e))
      tap = pointers.size === 1 ? point(e) : null
      setHover(null)
    },
    options,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const p = point(e),
        from = pointers.get(e.pointerId)
      if (!from) {
        if (!pointers.size && e.pointerType !== 'touch') setHover(hit(p))
        return
      }
      if (tap && distance(tap, p) < 4) return
      tap = null
      const other = [...pointers.values()].find((v) => v !== from)
      if (other)
        transform(
          midpoint(from, other),
          midpoint(p, other),
          distance(p, other) / Math.max(distance(from, other), 1),
        )
      else transform(from, p, 1)
      pointers.set(e.pointerId, p)
    },
    options,
  )
  function release(e: PointerEvent) {
    if (!pointers.delete(e.pointerId)) return
    const id = e.type === 'pointerup' ? hit(point(e)) : null
    if (tap && id && distance(tap, point(e)) < 4) props.onSelect(id)
    tap = null
    setHover(e.pointerType === 'mouse' ? id : null)
  }
  canvas.addEventListener('pointerup', release, options)
  canvas.addEventListener('lostpointercapture', release, options)
  canvas.addEventListener('pointerleave', () => setHover(null), options)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {
    update,
    dispose() {
      controller.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      cancelAnimationFrame(animation)
    },
  }
}

export default function Map2D(props: SceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const map = useRef<ReturnType<typeof createMap> | null>(null)
  useLayoutEffect(() => {
    const instance = createMap(canvas.current!, props)
    map.current = instance
    return instance.dispose
  }, [])
  useLayoutEffect(() => map.current?.update(props))
  return (
    <canvas
      ref={canvas}
      tabIndex={0}
      aria-label="Porur rooftop map"
      style={{ display: 'block', width: '100%', height: '100%', touchAction: 'none', cursor: 'grab' }}
    />
  )
}
