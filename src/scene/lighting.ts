import * as T from 'three'

export const shadowLayer = 1

const latitude = T.MathUtils.degToRad(13.03622)
const warmSun = new T.Color('#ffc17b')
const cleanSun = new T.Color('#fff3df')
const twilightSky = new T.Color('#cfdbfa')
const daylightSky = new T.Color('#e4f2ff')
const duskGround = new T.Color('#b3a6ad')
const dayGround = new T.Color('#e3dacd')
const duskHorizon = new T.Color('#b5b4bc')
const dayHorizon = new T.Color('#e5e9e3')

export function daylight(scene: T.Scene, renderer: T.WebGLRenderer) {
  const sun = new T.DirectionalLight()
  const fill = new T.HemisphereLight()
  const horizon = new T.Color()
  scene.background = horizon
  scene.add(sun, fill)
  renderer.toneMapping = T.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false

  sun.castShadow = true
  const shadow = sun.shadow
  // Layer 1 contains simple roof volumes plus trees and panels. Decorative
  // facade details still receive shadows in the main camera's layer.
  shadow.camera.layers.set(shadowLayer)
  shadow.mapSize.set(2048, 2048)
  Object.assign(shadow.camera, {
    left: -300,
    right: 300,
    top: 310,
    bottom: -310,
    near: 16,
    far: 1060,
  })
  shadow.camera.updateProjectionMatrix()
  shadow.normalBias = 0.23
  shadow.bias = -0.00012

  function setTime(hour: number) {
    // Equinox arc at Porur's latitude, with the clock centered on solar noon.
    const hourAngle = T.MathUtils.degToRad((hour - 12) * 15)
    const meridian = Math.cos(hourAngle)
    const altitude = Math.cos(latitude) * meridian
    sun.position
      .set(-Math.sin(hourAngle), Math.max(0.12, altitude), Math.sin(latitude) * meridian)
      .normalize()
      .multiplyScalar(520)
    const warmth = T.MathUtils.smoothstep(altitude, 0.025, 0.82)
    sun.color.copy(warmSun).lerp(cleanSun, warmth)
    sun.intensity = T.MathUtils.lerp(2.23, 2.63, warmth)
    fill.color.copy(twilightSky).lerp(daylightSky, warmth)
    fill.groundColor.copy(duskGround).lerp(dayGround, warmth)
    fill.intensity = 1.47
    horizon.copy(duskHorizon).lerp(dayHorizon, warmth)
    shadow.intensity = T.MathUtils.lerp(0.79, 0.91, warmth)
    shadow.radius = T.MathUtils.lerp(3.0, 1.65, warmth)
    invalidate()
  }

  function invalidate() {
    renderer.shadowMap.needsUpdate = true
  }

  function previewQuality(preview: boolean) {
    const size = preview ? 1024 : 2048
    if (shadow.mapSize.x === size) return
    shadow.map?.dispose()
    shadow.map = null
    shadow.mapSize.set(size, size)
    invalidate()
  }

  return { setTime, invalidate, previewQuality, dispose: () => shadow.dispose() }
}
