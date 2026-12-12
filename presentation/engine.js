import { f as CanvasTexture } from '../assets/BufferGeometryUtils-C8Gqbh0H.js'
// Named imports for the Three.js build shipped with this static release.
export {
  u as BufferGeometry,
  c as BoxGeometry,
  l as BufferAttribute,
  g as Color,
  S as CylinderGeometry,
  X as InstancedMesh,
  Vn as ShaderMaterial,
  Mt as Object3D,
  xt as Mesh,
  St as MeshBasicMaterial,
  Et as MeshStandardMaterial,
  Lt as PlaneGeometry,
  Nn as RingGeometry,
  tr as TorusGeometry,
  hr as Vector3,
  t as mergeGeometries,
} from '../assets/BufferGeometryUtils-C8Gqbh0H.js'
export {
  i as Vehicle,
  n as clock,
  waterDistance,
  normalizeStory,
  localStory,
  stepNames,
} from '../assets/index-ClSK3JKk.js'

// Keep the game's skyline/fog uniforms and any per-instance material setup.
export function shade(material, key, customize) {
  const compile = material.onBeforeCompile
  const baseKey = material.customProgramCacheKey()
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    customize(shader)
  }
  material.customProgramCacheKey = () => baseKey + ':' + key
  material.needsUpdate = true
}

export function paintTexture(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = 'srgb'
  texture.anisotropy = 4
  return texture
}
