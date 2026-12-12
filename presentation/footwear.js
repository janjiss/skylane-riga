import { BufferAttribute } from './engine.js'

// The simplified shoes on the close models have pointed, open soles. Fit
// closed boots to the same foot and toe bones. Reuse the crowd draw calls.
export function fitBoots({ base, mesh }) {
  const { position, aNrm } = base.attributes
  const indices = []
  const additions = { position: [], aNrm: [], aSkinI: [], aSkinW: [], aCol: [] }
  const shoe = (i) => aNrm.array[i * 4 + 3] === 3
  const tris = base.index.array
  for (let i = 0; i < tris.length; i += 3) {
    if (shoe(tris[i]) && shoe(tris[i + 1]) && shoe(tris[i + 2])) continue
    indices.push(tris[i], tris[i + 1], tris[i + 2])
  }

  for (const sign of [-1, 1]) {
    const foot = sign > 0 ? 4 : 29
    const scale = mesh.material.uniforms.uInfo.value.y ? 0.65 : 0.92
    let x = 0,
      count = 0
    for (let i = 0; i < position.count; i++) {
      if (!shoe(i) || position.getX(i) * sign <= 0) continue
      x += position.getX(i)
      count++
    }
    if (!count) return
    x /= count
    const first = position.count + additions.position.length / 3
    // Cross-sections from heel to toe, with a pale welt and dark sole.
    const sections = [
      [-0.067, 0.039, 0.135],
      [-0.043, 0.057, 0.18],
      [0.031, 0.064, 0.177],
      [0.075, 0.062, 0.119],
      [0.139, 0.064, 0.089],
      [0.195, 0.059, 0.082],
      [0.222, 0.038, 0.064],
    ]
    const outline = [
      [-0.84, 0],
      [0.84, 0],
      [1, 0.15],
      [1, 0.23],
      [0.95, 0.3],
      [0.81, 0.84],
      [0.55, 1],
      [-0.55, 1],
      [-0.81, 0.84],
      [-0.95, 0.3],
      [-1, 0.23],
      [-1, 0.15],
    ]
    const stride = outline.length
    sections.forEach(([z, width, height], j) => {
      const toe = Math.round(255 * Math.max(0, Math.min(1, (z - 0.09) / 0.12)))
      outline.forEach(([u, v], k) => {
        const y =
          k === 2 || k === 11
            ? 0.017
            : k === 3 || k === 10
              ? 0.029
              : k === 4 || k === 9
                ? 0.036
                : v * height
        additions.position.push(x + u * width * scale, y * scale, z * scale)
        const ny = v < 0.15 ? -1 : v > 0.8 ? 0.84 : 0
        const nz = j === 0 ? -1 : j === sections.length - 1 ? 1 : 0
        const mag = 127 / Math.hypot(u, ny, nz)
        additions.aNrm.push(u * mag, ny * mag, nz * mag, 3)
        additions.aSkinI.push(foot, foot + 1, 0, 0)
        additions.aSkinW.push(255 - toe, toe, 0, 0)
        const trim = y === 0.029 || (j === 3 && v >= 0.84)
        const value = y <= 0.017 ? 31 : trim ? 182 : y < 0.04 ? 57 : 88
        additions.aCol.push(value, value + 9, value + 17, 246)
        if (!j) return
        const a = first + stride * (j - 1) + k
        const b = first + stride * (j - 1) + ((k + 1) % stride)
        indices.push(a, b, a + stride, b, b + stride, a + stride)
      })
    })
    const last = first + (sections.length - 1) * stride
    for (let k = 1; k < stride - 1; k++) {
      indices.push(first, first + k + 1, first + k, last, last + k, last + k + 1)
    }
  }

  base.setIndex(indices)
  mesh.geometry.index = base.index
  for (const [key, values] of Object.entries(additions)) {
    const { array, itemSize, normalized } = base.attributes[key]
    const joined = new array.constructor(array.length + values.length)
    joined.set(array)
    joined.set(values, array.length)
    const attr = new BufferAttribute(joined, itemSize, normalized)
    base.setAttribute(key, attr)
    mesh.geometry.setAttribute(key, attr)
  }
}
