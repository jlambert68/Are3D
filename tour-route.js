import * as T from 'three'

export const home = {
  cat: 'Lodging',
  name: 'Övre Hermelinen 4',
  ref: 'Hem',
  kind: 'Bostad',
  level: '',
  paths: [[[6249, 2722]]],
  approx: true,
  home: true,
}
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
export const smooth = (x) => T.MathUtils.smoothstep(x, 0, 1)
export function makeRoute(features, height) {
  const path = (key, n = 0) =>
    features.find((f) => f.ref === key || f.name === key).paths[n]
  const rail = path('Å33', 1)
    .slice()
    .reverse()
    .concat(path('Å33').slice(0, 4).reverse())
  const stages = [
    [
      'Övre Hermelinen 4',
      'ski',
      4,
      [
        [6244, 2729],
        [6243, 2743],
        [6227, 2765],
        [6226, 2788],
        [6215, 2807],
        [6193, 2815],
      ],
    ],
    [
      'Björnen · mot liften',
      'ski',
      9,
      [
        ...path('118').slice(16),
        ...path('Ski link 1320'),
        ...path('Ski link 1319'),
        [5963, 2820],
        [5930, 2806],
        ...path('Ski link 7722'),
        ...path('112', 1),
      ],
    ],
    ['B40 · Björnenliften', 'tow', 3.3, path('B40')],
    [
      '111 · Hermelinbacken',
      'ski',
      10,
      [
        ...path('111'),
        [4483, 2136],
        [4444, 2195],
        [4431, 2285],
        [4436, 2316],
        [4450, 2329],
        [4466, 2325],
        [4477, 2307],
      ],
    ],
    ['B37 · Sadelexpressen', 'chair', 5, path('B37')],
    [
      '104 · Fjällblicken',
      'ski',
      12,
      [
        [3890, 734],
        [3881, 728],
        [3872, 731],
        ...path('104', 1),
        ...path('104').slice(36, 75),
      ],
    ],
    ['Fjällgården · byte', 'walk', 2.2, [[2848, 668], [2819, 662], rail[0]]],
    ['Å33 · Bergbanan', 'rail', 1.8, rail],
  ]
  let total = 0
  const sections = stages.map(([title, type, speed, points], i) => {
    let nodes = points.map(([x, z]) => new T.Vector3(x, 0, z))
    if (i)
      nodes.unshift(
        new T.Vector3(
          stages[i - 1][3].at(-1)[0],
          0,
          stages[i - 1][3].at(-1)[1],
        ),
      )
    nodes = nodes.filter((p, j) => !j || p.distanceTo(nodes[j - 1]) > 0.1)
    const curve = new T.CatmullRomCurve3(nodes)
    curve.arcLengthDivisions = 1200
    const samples = curve.getSpacedPoints(Math.ceil(curve.getLength() / 2))
    const radius = type === 'rail' ? 9 : type === 'walk' ? 4 : 6
    const smoothPath = samples.map((p, j) => {
      const q = new T.Vector3()
      let sum = 0
      const r = Math.min(j, samples.length - 1 - j, radius)
      for (let k = -r; k <= r; k++) {
        const w = r + 1 - Math.abs(k)
        q.addScaledVector(samples[j + k], w)
        sum += w
      }
      q.multiplyScalar(1 / sum)
      q.y = height(q.x, q.z)
      return q
    })
    const line = smoothPath.map((p, j) => {
      const q = p.clone()
      let sum = 0,
        weight = 0
      const r = Math.min(
        j,
        smoothPath.length - 1 - j,
        type === 'rail' ? 18 : 10,
      )
      for (let k = -r; k <= r; k++) {
        const w = r + 1 - Math.abs(k)
        sum += smoothPath[j + k].y * w
        weight += w
      }
      q.y = sum / weight
      return q
    })
    const length = line.reduce(
      (s, p, j) => (j ? s + p.distanceTo(line[j - 1]) : 0),
      0,
    )
    const section = {
      i,
      title,
      type,
      speed,
      line,
      length,
      start: total,
      end: total + length,
      lift: ['chair', 'rail', 'tow'].includes(type),
    }
    // Project the mapped B37 supports onto the smoothed camera trajectory.
    if (type === 'chair') {
      section.towers = nodes.slice(1, -1).map((node) => {
        let nearest = 0,
          best = Infinity
        line.forEach((p, j) => {
          const dist = (node.x - p.x) ** 2 + (node.z - p.z) ** 2
          if (dist < best) {
            best = dist
            nearest = j
          }
        })
        return total + (length * nearest) / (line.length - 1)
      })
    }
    total += length
    return section
  })
  function at(distance) {
    const d = clamp(distance, 0, total)
    const section = sections.find((s) => s.end > d) || sections.at(-1)
    const { line, length, start } = section
    const t = ((d - start) / length) * (line.length - 1)
    const i = clamp(Math.floor(t), 0, line.length - 2)
    const p = line[i].clone().lerp(line[i + 1], t - i)
    return { p, section }
  }
  function dir(d, look = 4) {
    const a = at(d - look).p,
      b = at(d + look).p
    return b.sub(a).normalize()
  }
  function right(d) {
    const { x, z } = dir(d)
    return new T.Vector3(-z, 0, x).normalize()
  }
  return { sections, total, at, dir, right }
}
