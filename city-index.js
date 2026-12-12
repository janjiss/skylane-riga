// The map's immutable footprints are queried millions of times during city
// construction. Keep only the edges that a horizontal ray could intersect.
const index = new WeakMap()

function partition(ring) {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity
  for (const [x, y] of ring) {
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
  }
  const count = Math.max(1, Math.min(256, Math.ceil(ring.length / 6)))
  const scale = (count - 1) / (maxY - minY || 1)
  const rows = Array.from({ length: count }, () => [])
  for (let i = 0, prev = ring.length - 1; i < ring.length; prev = i++) {
    const [x, y] = ring[i],
      [u, v] = ring[prev]
    if (y === v) continue
    const start = Math.floor((Math.min(y, v) - minY) * scale)
    const end = Math.floor((Math.max(y, v) - minY) * scale)
    for (let row = start; row <= end; row++) rows[row].push(x, y, u, v)
  }
  const result = { minX, minY, maxX, maxY, rows, scale }
  index.set(ring, result)
  return result
}

export function contains(x, y, ring) {
  const box = index.get(ring) || partition(ring)
  if (x < box.minX || x > box.maxX || y < box.minY || y >= box.maxY) return false
  const edges = box.rows[Math.floor((y - box.minY) * box.scale)]
  let inside = false
  for (let i = 0; i < edges.length; i += 4) {
    const a = edges[i],
      b = edges[i + 1],
      c = edges[i + 2],
      d = edges[i + 3]
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) inside = !inside
  }
  return inside
}
