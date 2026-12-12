// Built once with the furniture meshes. The same transform and damage flags
// move the dishes with the tables and the merchandise with its stall.
export function setTable(mesh, mat) {
  const cream = [0.9, 0.8, 0.64],
    tea = [0.15, 0.043, 0.014]
  for (const sign of [-1, 1]) {
    const z = sign * 0.235
    mesh.cyl(0.116, 0.072, 0.077, 9, cream, mat.LIT, { p: [0, 0.808, z] })
    mesh.cyl(0.101, 0.1, 0.007, 9, [0.75, 0.24, 0.038], mat.LIT, { p: [0, 0.843, z] })
    mesh.cyl(0.044, 0.035, 0.105, 8, [0.22, 0.39, 0.45], mat.LIT, {
      p: [0.2 * sign, 0.825, z * 0.68],
    })
    mesh.cyl(0.038, 0.035, 0.005, 8, tea, mat.LIT, { p: [0.2 * sign, 0.878, z * 0.68] })
    // Chair feet and stretchers.
    mesh.box(0.32, 0.03, 0.04, [0.2, 0.22, 0.25], mat.LIT, { p: [0, 0.023, 0.72 * sign] })
  }
}

// Use the existing four goods masks. Keep the low-poly shapes legible from
// the landing pad and avoid a separate draw call for every piece of fruit.
export function fillStall(mesh, mat) {
  const wood = [0.43, 0.22, 0.085]
  // Corner legs, a slatted lower shelf and a lip along the serving edge.
  for (const x of [-1.22, 1.22]) {
    for (const z of [-0.74, 0.22]) {
      mesh.box(0.09, 0.85, 0.09, wood, mat.LIT, { p: [x, 0.425, z] })
    }
  }
  mesh.box(2.5, 0.06, 0.94, wood, mat.LIT, { p: [0, 0.21, -0.25] })
  mesh.box(2.65, 0.045, 0.045, wood, mat.LIT, { p: [0, 0.92, -0.82] })
  const fruit = [
    [0.82, 0.1, 0.036],
    [0.58, 0.73, 0.11],
    [0.98, 0.48, 0.04],
    [0.45, 0.08, 0.23],
  ]
  for (let i = 0; i < 4; i++) {
    const x = -1 + i * 0.66
    for (let j = -1; j <= 1; j++) {
      mesh.ico(0.094, 0, fruit[i], mat.LIT, { p: [x + j * 0.155, 1.175, -0.33], opt: 1 })
    }
    mesh.ico(0.091, 0, fruit[i], mat.LIT, { p: [x + 0.06, 1.285, -0.33], opt: 1 })
    mesh.box(0.57, 0.03, 0.45, wood, mat.LIT, { p: [x, 0.92, -0.34], opt: 3 })
    mesh.sph(0.122, 6, 4, [0.73, 0.42, 0.12], mat.LIT, {
      p: [x, 1.09, -0.19],
      s: [1.65, 0.8, 1],
      opt: 3,
    })
    mesh.box(0.032, 0.21, 0.418, [0.91, 0.79, 0.51], mat.LIT, { p: [x + 0.1, 1.01, -0.35], opt: 4 })
    mesh.box(0.52, 0.026, 0.41, [0.2, 0.3, 0.43], mat.LIT, { p: [x, 0.916, -0.35], opt: 4 })
    mesh.ico(0.157, 0, fruit[(i + 2) % 4], mat.FLOWER, { p: [x - 0.135, 1.54, -0.34], opt: 2 })
  }
  mesh.box(0.54, 0.32, 0.045, wood, mat.LIT, { p: [-0.88, 1.86, -0.84] })
  mesh.box(0.48, 0.26, 0.05, [0.036, 0.1, 0.1], mat.CHALK, { p: [-0.88, 1.86, -0.84] })
  for (const x of [-1.08, -0.68])
    mesh.box(0.016, 0.35, 0.012, wood, mat.LIT, { p: [x, 2.18, -0.84] })
}
