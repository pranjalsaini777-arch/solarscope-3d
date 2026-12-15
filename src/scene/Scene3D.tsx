import { useEffect, useRef } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import area from '../data/porur.json'
import { Batch, bounds, edges, inside, type Block } from './geometry'
import { createTraffic, neighborhood } from './neighborhood'
import { architecture, outline, panels, solarMaterial } from './buildings'
import { daylight, shadowLayer } from './lighting'
import type { SceneProps } from './types'

type SiteBlock = Block & { id: string }
type ContextBlock = Block & { id?: string; study?: boolean }
const studyBlocks = (area.buildings as ContextBlock[]).filter(
  (block): block is SiteBlock => block.study === true && Boolean(block.id),
)
const tilt = 0.66,
  angle = -0.265
const { sin, cos } = Math
const extent = bounds(
  [...area.candidates, ...studyBlocks, { polygon: area.boundary, height: 0 }].flatMap(
    ({ polygon, height }) =>
      polygon.flatMap(([x, z]) =>
        [0, height + 2].map((y) => [
          x * cos(angle) - z * sin(angle),
          (x * sin(angle) + z * cos(angle)) * cos(tilt) - y * sin(tilt),
        ]),
      ),
  ),
)
const origin = new T.Vector3(
  extent.x * cos(angle) + (extent.z * sin(angle)) / cos(tilt),
  0,
  -extent.x * sin(angle) + (extent.z * cos(angle)) / cos(tilt),
)

function anchor({ polygon, height, holes = [] }: Block) {
  const { x, z } = bounds(polygon)
  if (inside([x, z], polygon) && !holes.some((hole) => inside([x, z], hole)))
    return new T.Vector3(x, height + 1, z)

  const points = polygon.map(([x, z]) => new T.Vector2(x, z))
  const openings = holes.map((hole) => hole.map(([x, z]) => new T.Vector2(x, z)))
  const faces = T.ShapeUtils.triangulateShape(points, openings)
  const vertices = points.concat(openings.flat())
  let best = 0
  const center = new T.Vector3(x, height + 1, z)
  for (const face of faces) {
    const [a, b, c] = face.map((i) => vertices[i])
    const size = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))
    if (size <= best) continue
    best = size
    center.set((a.x + b.x + c.x) / 3, height + 1, (a.y + b.y + c.y) / 3)
  }
  return center
}

function edgeBand(block: Block, rise: number, width: number, color: string) {
  const batch = new Batch()
  for (const ring of [block.polygon, ...(block.holes ?? [])]) {
    for (const edge of edges(ring)) {
      batch.add(
        edge.at(edge.length / 2, 0),
        rise,
        edge.length + width,
        0.23,
        width,
        edge.angle,
        '#ffffff',
      )
    }
  }
  const material = new T.MeshBasicMaterial({
    color,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
  })
  const mesh = batch.mesh(material)
  mesh.castShadow = mesh.receiveShadow = false
  return { mesh, material }
}

function create(canvas: HTMLCanvasElement, props: SceneProps) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const pixelRatio = Math.min(window.devicePixelRatio, 1.7)
  renderer.setPixelRatio(pixelRatio)
  const scene = new T.Scene()
  const lighting = daylight(scene, renderer)
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 1900)
  const controls = new OrbitControls(camera, canvas)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  controls.screenSpacePanning = false
  controls.enableDamping = !reduced.matches
  controls.dampingFactor = 0.19
  controls.zoomToCursor = true
  controls.minPolarAngle = 0.13
  controls.maxPolarAngle = 1.18
  controls.maxTargetRadius = 280
  controls.rotateSpeed = 0.54
  const groundMap = neighborhood(scene)
  // Avoid drawing all the facade detail again to the depth atlas.
  const shadowVolumes = new Batch()
  for (const block of [...area.buildings, ...area.candidates]) {
    const center = bounds(block.polygon)
    if (Math.hypot(center.x, center.z) < 400) shadowVolumes.body(block, '#ffffff', '#ffffff')
  }
  const shadowMesh = shadowVolumes.mesh(new T.MeshBasicMaterial())
  shadowMesh.layers.set(shadowLayer)
  shadowMesh.receiveShadow = false
  scene.add(shadowMesh)
  const advanceTraffic = createTraffic(scene)
  // The neighborhood already draws the unranked roofs in one vertex batch.
  // Their lightweight pick surfaces stay outside the rendered scene.
  const pickMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide })
  const candidates = area.candidates.map((block) => {
    const batch = new Batch()
    architecture(batch, block, true, true, () => 0.3)
    const material = new T.MeshLambertMaterial({ vertexColors: true })
    const mesh = batch.mesh(material)
    mesh.name = block.id
    scene.add(mesh)
    return { block, material, mesh, center: anchor(block) }
  })
  const study = studyBlocks.map((block) => {
    const batch = new Batch()
    batch.body(block, '#ffffff', '#ffffff')
    const mesh = batch.mesh(pickMaterial)
    mesh.name = block.id
    return { block, mesh, center: anchor(block) }
  })
  const sites = new Map([...candidates, ...study].map((site) => [site.block.id, site]))
  const candidateIds = new Set(candidates.map(({ block }) => block.id))
  const pickables = [...sites.values()].map(({ mesh }) => {
    mesh.geometry.computeBoundingBox()
    return { mesh, box: mesh.geometry.boundingBox! }
  })
  let width = 0,
    height = 0,
    fit = 1,
    frame = 0
  let serial = props.command?.serial
  let displayedHour = props.hour
  let lightFrame = performance.now()
  let panelFrame = -Infinity
  let signature = ''
  let panelKey = ''
  let selection = ''
  let hovered: string | null = null
  let projectionDirty = true
  let dirty = true
  let lastMotionFrame = 0
  let slowFrames = 0
  let restoringQuality = 0
  let selectionEffect: ReturnType<typeof outline> | undefined
  let hoverEffect: ReturnType<typeof edgeBand> | undefined
  let scan: ReturnType<typeof edgeBand> | undefined
  let scanStart = 0
  let scanHeight = 0
  let panelStart = 0
  let panelCount = 0
  const glass = solarMaterial()
  const color = new T.Color()
  const projected = new T.Vector3()
  let array: ReturnType<typeof panels> | undefined
  let transition: ((time: number) => void) | undefined
  lighting.setTime(displayedHour)
  advanceTraffic(displayedHour)

  function move(center: T.Vector3, zoom: number, azimuth: number, polar: number, duration = 620) {
    controls.enableDamping = false
    controls.update()
    const start = performance.now(),
      from = controls.target.clone(),
      z = camera.zoom
    const a = controls.getAzimuthalAngle(),
      b = controls.getPolarAngle()
    const turn = Math.atan2(sin(azimuth - a), cos(azimuth - a))
    transition = (now: number) => {
      const progress =
        reduced.matches || !duration ? 1 : T.MathUtils.clamp((now - start) / duration, 0, 1)
      const t = T.MathUtils.smootherstep(progress, 0, 1)
      controls.target.lerpVectors(from, center, t)
      camera.position
        .setFromSphericalCoords(850, b + (polar - b) * t, a + turn * t)
        .add(controls.target)
      camera.zoom = z + (zoom - z) * t
      camera.updateProjectionMatrix()
      controls.update()
      if (progress === 1) stopTransition()
    }
    if (reduced.matches || !duration) transition(start)
    schedule()
  }

  function stopTransition() {
    transition = undefined
    controls.enableDamping = !reduced.matches
  }

  function removeEffect(effect: T.Mesh | undefined) {
    if (!effect) return
    scene.remove(effect)
    effect.geometry.dispose()
    const material = effect.material
    if (!Array.isArray(material)) material.dispose()
  }

  function animate(now: number) {
    const hourStep = props.hour - displayedHour
    const lightingMoves = hourStep !== 0
    const elapsed = now - lightFrame
    // Limit shadow-map refreshes during playback or scrubbing. Camera and
    // selection still render independently from the shadow pass.
    if (lightingMoves && (elapsed >= 50 || reduced.matches)) {
      displayedHour +=
        reduced.matches || Math.abs(hourStep) < 0.033
          ? hourStep
          : hourStep * (1 - Math.exp(-elapsed / 112))
      lighting.setTime(displayedHour)
      advanceTraffic(displayedHour)
      lightFrame = now
      dirty = true
    }

    if (scan) {
      const progress = reduced.matches ? 1 : T.MathUtils.clamp((now - scanStart) / 740, 0, 1)
      scan.mesh.position.y = scanHeight * T.MathUtils.smootherstep(progress, 0, 1)
      scan.material.opacity = 0.9 * Math.sin(Math.PI * progress)
      if (progress >= 1) {
        removeEffect(scan.mesh)
        scan = undefined
      }
      dirty = true
    }
    if (array && array.count < panelCount) {
      const progress = reduced.matches ? 1 : T.MathUtils.clamp((now - panelStart) / 405, 0, 1)
      const nextCount = Math.floor(panelCount * T.MathUtils.smootherstep(progress, 0, 1))
      if (nextCount !== array.count) {
        array.count = nextCount
        dirty = true
      }
      if (now - panelFrame >= 50 || progress === 1) {
        lighting.invalidate()
        panelFrame = now
      }
    }
    return displayedHour !== props.hour || Boolean(scan) || Boolean(array && array.count < panelCount)
  }

  function motionQuality(now: number, moving: boolean) {
    if (moving) {
      window.clearTimeout(restoringQuality)
      restoringQuality = 0
      if (now - lastMotionFrame > 58 && now - lastMotionFrame < 550) slowFrames++
      else slowFrames = Math.max(0, slowFrames - 1)
      lastMotionFrame = now
      const ratio =
        slowFrames >= 6 ? pixelRatio * 0.61 : slowFrames >= 3 ? pixelRatio * 0.8 : pixelRatio
      if (ratio < renderer.getPixelRatio()) {
        renderer.setPixelRatio(ratio)
        lighting.previewQuality(ratio <= pixelRatio * 0.8)
      }
    } else if (!restoringQuality && renderer.getPixelRatio() < pixelRatio) {
      restoringQuality = window.setTimeout(() => {
        restoringQuality = 0
        slowFrames = 0
        renderer.setPixelRatio(pixelRatio)
        lighting.previewQuality(false)
        dirty = true
        schedule()
      }, 220)
    }
  }

  function render(now: number) {
    frame = 0
    try {
      if (transition) transition(now)
      else controls.update()
      const animating = animate(now)
      if (dirty || projectionDirty) {
        motionQuality(now, animating || Boolean(transition) || projectionDirty)
        dirty = false
        renderer.render(scene, camera)
      } else {
        motionQuality(now, animating)
      }
      if (projectionDirty) {
        projectionDirty = false
        const points: Record<string, { x: number; y: number }> = {}
        const markers = new Set([...candidates.map(({ block }) => block.id), props.selected, hovered])
        for (const id of markers) {
          const site = id && sites.get(id)
          if (!site) continue
          const p = projected.copy(site.center).project(camera)
          points[id] = { x: ((p.x + 1) * width) / 2, y: ((1 - p.y) * height) / 2 }
        }
        props.onProject(points, T.MathUtils.radToDeg(controls.getAzimuthalAngle()))
      }
      if (transition || animating) schedule()
    } catch (error) {
      console.error(error)
      props.onUnavailable()
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(render)
  }
  function layout() {
    const first = !signature
    const { left, right, top, bottom } = props.inset
    width = canvas.clientWidth
    height = canvas.clientHeight
    signature = [width, height, left, right, top, bottom].join(',')
    if (!width || !height) return
    fit = Math.min(
      Math.max(80, width - left - right) / extent.width,
      Math.max(80, height - top - bottom) / extent.depth,
    )
    renderer.setSize(width, height, false)
    Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 })
    camera.setViewOffset(width, height, (right - left) / 2, (bottom - top) / 2, width, height)
    controls.minZoom = fit * 0.65
    controls.maxZoom = fit * 5.5
    projectionDirty = true
    if (first && !reduced.matches) {
      move(origin, fit * 0.89, angle + 0.13, tilt + 0.09, 0)
      move(origin, fit, angle, tilt, 970)
    } else {
      move(origin, fit, angle, tilt, 0)
    }
  }
  function removePanels() {
    if (array) {
      scene.remove(array)
      array.geometry.dispose()
      array.dispose()
      array = undefined
    }
  }
  function update(next: SceneProps) {
    props = next
    const { inset, selected, command, colors } = props
    if (
      signature !==
      [canvas.clientWidth, canvas.clientHeight, inset.left, inset.right, inset.top, inset.bottom].join(
        ',',
      )
    )
      layout()
    const active = sites.get(selected)
    const ranked = candidateIds.has(selected)
    const changedSelection = selection !== selected
    for (const { block, material } of candidates) {
      color.set(colors[block.id] ?? '#ffffff')
      if (!material.color.equals(color)) {
        material.color.copy(color)
        dirty = true
        schedule()
      }
    }

    if (changedSelection) {
      const initial = !selectionEffect
      selection = selected
      projectionDirty = true
      removeEffect(selectionEffect)
      removeEffect(scan?.mesh)
      selectionEffect = undefined
      scan = undefined
      if (active) {
        selectionEffect = outline(active.block)
        const material = selectionEffect.material
        if (material instanceof T.MeshBasicMaterial) {
          material.color.set(ranked ? '#fffaf0' : '#00d2ba')
          material.toneMapped = false
        }
        scene.add(selectionEffect)
        if (!initial && !reduced.matches) {
          scan = edgeBand(active.block, 0.3, 1.05, '#86ffef')
          scan.material.opacity = 0
          scanStart = performance.now()
          scanHeight = active.block.height
          scene.add(scan.mesh)
        }
      }
      renderHover()
      schedule()
    }

    const key = props.panels && ranked ? selected + '-' + props.usable?.[selected] : 'off'
    if (key !== panelKey) {
      const reveal = changedSelection || !array
      removePanels()
      panelKey = key
      if (props.panels && ranked && active) {
        array = panels(active.block, props.usable?.[selected] ?? 200, glass)
        array.computeBoundingSphere()
        panelCount = array.count
        panelStart = performance.now()
        if (reveal && !reduced.matches) array.count = 0
        array.layers.enable(shadowLayer)
        scene.add(array)
      }
      lighting.invalidate()
      dirty = true
      schedule()
    }
    if (displayedHour !== props.hour) schedule()
    if (command && command.serial !== serial) {
      serial = command.serial
      const theta = controls.getAzimuthalAngle(),
        phi = controls.getPolarAngle()
      const here = controls.target.clone()
      switch (command.type) {
        case 'reset':
          move(origin, fit, angle, tilt, 760)
          break
        case 'north':
          move(here, camera.zoom, 0, phi, 380)
          break
        case 'focus':
          if (active) {
            const box = bounds(active.block.polygon)
            const zoom = fit * T.MathUtils.clamp(115 / Math.max(box.width, box.depth), 2.4, 4.3)
            move(active.center.clone().multiply(new T.Vector3(1, 0.58, 1)), zoom, theta, tilt)
          }
          break
        default:
          move(
            here,
            T.MathUtils.clamp(
              camera.zoom * (command.type === 'zoomIn' ? 1.3 : 1 / 1.3),
              controls.minZoom,
              controls.maxZoom,
            ),
            theta,
            phi,
            330,
          )
      }
    }
  }
  const ray = new T.Raycaster()
  const cursor = new T.Vector2()
  function hit(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    ray.setFromCamera(
      cursor.set(((e.clientX - rect.left) * 2) / width - 1, 1 - ((e.clientY - rect.top) * 2) / height),
      camera,
    )
    const nearby = pickables.filter(({ box }) => ray.ray.intersectsBox(box)).map(({ mesh }) => mesh)
    return ray.intersectObjects(nearby, false)[0]?.object.name ?? null
  }
  let down: PointerEvent | undefined
  function press(e: PointerEvent) {
    down = e.isPrimary && e.button === 0 ? e : undefined
    leave()
  }
  function release(e: PointerEvent) {
    if (down && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 5) {
      const id = hit(e)
      if (id) props.onSelect(id)
    }
    down = undefined
  }
  function hover(e: PointerEvent) {
    if (e.buttons || e.pointerType === 'touch') return
    const id = hit(e)
    canvas.style.cursor = id ? 'pointer' : 'grab'
    setHover(id)
  }
  function leave() {
    setHover(null)
  }
  function renderHover() {
    removeEffect(hoverEffect?.mesh)
    hoverEffect = undefined
    const site = hovered && hovered !== props.selected && sites.get(hovered)
    if (!site) return
    hoverEffect = edgeBand(site.block, site.block.height + 0.72, 0.51, '#e5fffa')
    scene.add(hoverEffect.mesh)
  }
  function setHover(id: string | null) {
    if (hovered === id) return
    hovered = id
    renderHover()
    projectionDirty = true
    props.onHover(id)
    schedule()
  }
  function lost() {
    props.onUnavailable()
  }
  function navigate(e: KeyboardEvent) {
    const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
    const y = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
    if (!x && !y) return
    e.preventDefault()
    stopTransition()
    if (e.shiftKey) controls.pan(x * 26, y * 26)
    else if (x) controls.rotateLeft(x * 0.12)
    else controls.rotateUp(y * 0.09)
    controls.update()
  }
  const observer = new ResizeObserver(() => update(props))
  observer.observe(canvas)
  controls.addEventListener('change', () => {
    projectionDirty = true
    schedule()
  })
  controls.addEventListener('start', stopTransition)
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointermove', hover)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('keydown', navigate)
  update(props)
  return {
    update,
    dispose() {
      cancelAnimationFrame(frame)
      window.clearTimeout(restoringQuality)
      observer.disconnect()
      canvas.removeEventListener('pointerdown', press)
      canvas.removeEventListener('pointerup', release)
      canvas.removeEventListener('pointermove', hover)
      canvas.removeEventListener('pointerleave', leave)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('keydown', navigate)
      controls.dispose()
      lighting.dispose()
      removePanels()
      glass.map?.dispose()
      glass.dispose()
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          if (o instanceof T.InstancedMesh) o.dispose()
          o.geometry.dispose()
          if (Array.isArray(o.material)) o.material.forEach((material) => material.dispose())
          else o.material.dispose()
        }
      })
      for (const { mesh } of study) mesh.geometry.dispose()
      pickMaterial.dispose()
      groundMap.dispose()
      renderer.dispose()
    },
  }
}

export default function Scene3D(props: SceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<ReturnType<typeof create> | null>(null)
  useEffect(() => {
    try {
      scene.current = create(canvas.current!, props)
    } catch (error) {
      console.error(error)
      props.onUnavailable()
    }
    return () => {
      scene.current?.dispose()
      scene.current = null
    }
  }, [])
  useEffect(() => {
    scene.current?.update(props)
  })
  return (
    <canvas
      ref={canvas}
      tabIndex={0}
      style={{ display: 'block', width: '100%', height: '100%', cursor: 'grab' }}
      aria-label="Interactive 3D view of Porur rooftops"
    />
  )
}
