import { Color, Vector3 } from 'three'

// Midpoints of the three smooth transitions, in degrees. This scale
// describes local steepness, independently of the resort's piste grade.
export const thresholds = [8, 15, 25]
export const colors = {
  Green: '#00ac62',
  Blue: '#1473ff',
  Red: '#f13748',
  Black: '#171e2e',
  Other: '#9958cf',
}
const palette = Object.values(colors)
  .slice(0, 4)
  .map((hex) => new Color(hex))
export function gradientColor(degrees) {
  const angle = Math.abs(degrees)
  for (const [i, t] of thresholds.entries()) {
    if (angle < t - 2) return palette[i]
    if (angle < t + 2)
      return palette[i].clone().lerp(palette[i + 1], (angle - t + 2) / 4)
  }
  return palette.at(-1)
}

// Only join unambiguous endpoints. Never interpolate across a missing link.
function chains(paths) {
  const ends = new Map()
  const parts = paths
    .map((path) =>
      path.filter(
        ([x, z], i) => !i || path[i - 1][0] !== x || path[i - 1][1] !== z,
      ),
    )
    .filter((path) => path.length > 1)
  for (const p of parts)
    for (const edge of [p[0], p.at(-1)]) {
      const key = edge.join()
      if (!ends.has(key)) ends.set(key, [])
      ends.get(key).push(p)
    }
  const unused = new Set(parts),
    result = []
  for (const path of parts) {
    if (!unused.delete(path)) continue
    const chain = path.slice()
    for (let side = 0; side < 2; side++) {
      while (true) {
        const key = chain.at(-1).join(),
          candidates = ends.get(key)
        if (candidates.length !== 2) break
        const next = candidates.find((p) => unused.has(p))
        if (!next) break
        unused.delete(next)
        chain.push(
          ...(next[0].join() === key
            ? next.slice(1)
            : next.slice(0, -1).reverse()),
        )
      }
      chain.reverse()
    }
    result.push(chain)
  }
  return result
}

export function profiles(paths, height, relief, datum = 0) {
  return chains(paths)
    .map((path) => {
      if (height(...path[0]) < height(...path.at(-1))) path.reverse()
      let length = 0
      const points = []
      for (let i = 0; i < path.length; i++) {
        const [x, z] = path[i]
        if (i) length += Math.hypot(x - path[i - 1][0], z - path[i - 1][1])
        points.push({ x, z, d: length })
      }
      let edge = 1
      const count = Math.max(2, Math.ceil(length / 8))
      const samples = Array.from({ length: count + 1 }, (_, i) => {
        const d = (length * i) / count
        while (edge < points.length - 1 && points[edge].d < d) edge++
        const a = points[edge - 1],
          b = points[edge],
          t = (d - a.d) / (b.d - a.d)
        const x = a.x + (b.x - a.x) * t,
          z = a.z + (b.z - a.z) * t
        const h = height(x, z)
        return {
          d,
          elevation: h + datum,
          point: new Vector3(x, h * relief + 14, z),
        }
      })
      // A centred baseline of roughly 60 m avoids overstating cell-scale noise.
      const radius = Math.max(1, Math.round((30 * count) / length))
      let steepest = 0
      for (const [i, s] of samples.entries()) {
        const a = samples[Math.max(0, i - radius)],
          b = samples[Math.min(count, i + radius)]
        s.grade = (a.elevation - b.elevation) / (b.d - a.d)
        s.angle = (Math.atan(s.grade) * 180) / Math.PI
        s.color = gradientColor(s.angle)
        if (s.angle > samples[steepest].angle) steepest = i
      }
      const drop = samples[0].elevation - samples.at(-1).elevation
      return { samples, length, drop, steepest }
    })
    .sort((a, b) => b.length - a.length)
}
