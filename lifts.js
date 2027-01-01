import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const vec = (...a) => new T.Vector3(...a)
const up = vec(0, 1, 0)
const steel = 0x768897,
  dark = 0x22303e,
  red = 0xc82f20,
  glass = 0x20425d,
  snow = 0xf2f7ff
const sides = [-1, 1]
const distance = ([x, z], [a, b]) => Math.hypot(x - a, z - b)

// Fit both haul ropes to the DEM before placing any towers. A raised shared
// endpoint can only increase the clearance of the adjacent spans.
export function fitRopes(nodes, height, spread, clearance, maxSag) {
  return nodes.slice(1).map((b, i) => {
    const a = nodes[i],
      dx = b.x - a.x,
      dz = b.z - a.z
    const length = Math.hypot(dx, dz),
      count = Math.ceil(length / 3)
    const sag = Math.min(maxSag, length * length * 0.00017)
    let raise = 0
    for (let j = 0; j <= count; j++) {
      const t = j / count
      const rope = a.y + (b.y - a.y) * t - 4 * sag * t * (1 - t)
      for (const sign of sides) {
        const x = a.x + dx * t + (sign * spread * dz) / length
        const z = a.z + dz * t - (sign * spread * dx) / length
        raise = Math.max(raise, height(x, z) + clearance - rope)
      }
    }
    a.y += raise
    b.y += raise
    return sag
  })
}

export function liftNetwork(scene, height, pylons) {
  const mapped = new Set(pylons.map((p) => p.join()))
  const cube = new T.BoxGeometry()
  const rounded = new RoundedBoxGeometry(1, 1, 1, 1, 0.115)
  const tube = new T.CylinderGeometry(1, 1, 1, 10)
  const metal = new T.MeshPhongMaterial({ shininess: 35, specular: 0x434956 })
  const dummy = new T.Object3D()
  const batches = []

  function add(f) {
    const group = new T.Group()
    f.model = group
    scene.add(group)
    const car = f.kind === 'cable_car',
      gondola = f.kind === 'gondola',
      chair = f.kind === 'chair_lift'
    const rail = f.kind === 'funicular',
      belt = f.kind === 'magic_carpet'
    const tow = !car && !gondola && !chair
    const spread = car
      ? 6
      : f.doubleCable
        ? 4.1
        : f.openCabin
          ? 2.15
          : tow
            ? 1.55
            : 3.55
    const cells = new Map()
    function part(geometry, p, scale, rotation, color) {
      const key = [
        Math.floor(p.x / 320),
        Math.floor(p.z / 320),
        geometry.id,
      ].join()
      if (!cells.has(key)) cells.set(key, { geometry, items: [] })
      dummy.position.copy(p)
      dummy.scale.copy(scale)
      if (typeof rotation === 'number') dummy.rotation.set(0, rotation, 0)
      else dummy.quaternion.copy(rotation)
      dummy.updateMatrix()
      cells.get(key).items.push([dummy.matrix.clone(), new T.Color(color)])
    }
    function rod(a, b, r, color) {
      const d = b.clone().sub(a)
      if (d.length() < 0.001) return
      part(
        tube,
        a.clone().lerp(b, 0.5),
        vec(r, d.length(), r),
        new T.Quaternion().setFromUnitVectors(up, d.normalize()),
        color,
      )
    }
    // Local axes are across the line, vertical and along the haul rope.
    function frame(p, angle) {
      const point = (x, y, z) => vec(x, y, z).applyAxisAngle(up, angle).add(p)
      const box = (x, y, z, w, h, d, c) =>
        part(cube, point(x, y, z), vec(w, h, d), angle, c)
      const bar = (a, b, r, c) => rod(point(...a), point(...b), r, c)
      return { point, box, bar }
    }

    function support(p, angle, terminal) {
      const { box, bar } = frame(p, angle)
      const dy = p.y - height(p.x, p.z)
      const r = car ? 1.5 : tow ? 0.27 : 0.62
      if (!f.doubleCable || terminal)
        box(0, -dy - 0.3, 0, 4 * r, 2, 4 * r, 0x90949a)
      if ((car || f.doubleCable) && !terminal) {
        for (const s of sides)
          for (const t of sides) {
            const x = s * (2 + dy * 0.056),
              z = t * (1.55 + dy * 0.035)
            const foot = frame(p, angle).point(x, 0, z)
            const base = height(foot.x, foot.z) - p.y
            box(x, base, z, 1.3, 1.8, 1.3, 0x939699)
            const leg = (u, sx = 1, sz = 1) => [
              sx * T.MathUtils.lerp(x, 2 * s, u),
              base * (1 - u),
              sz * T.MathUtils.lerp(z, 1.55 * t, u),
            ]
            bar(leg(0), leg(1), 0.22, steel)
            const sections = Math.ceil(dy / 5)
            for (let j = 0; j < sections; j++) {
              const u = j / sections,
                next = (j + 1) / sections
              bar(leg(u), leg(next, -1), 0.085, steel)
              bar(leg(u), leg(next, 1, -1), 0.085, steel)
              if (f.doubleCable && s === 1)
                bar(leg(u), leg(u, -1), 0.075, steel)
            }
          }
      } else {
        bar([0, -dy, 0], [0, -0.3, 0], r, steel)
        bar([0, -dy, 0], [0, Math.min(-0.4, 2 - dy), 0], r * 1.14, red)
      }
      box(0, -0.68, 0, spread * 2 + 1.25, 0.48, 1.04, dark)
      for (const s of sides) {
        bar([0, -Math.min(dy, 4), 0], [s * spread, -0.8, 0], 0.115, steel)
        if (terminal) continue
        for (const offset of f.doubleCable ? [-0.43, 0.43] : [0]) {
          const wire = s * spread + offset
          box(wire, -0.45, 0, 0.32, 0.28, 3.8, steel)
          for (let i = -1.5; i < 2; i += 0.6)
            bar([wire - 0.14, -0.24, i], [wire + 0.14, -0.24, i], 0.24, dark)
        }
        if (!tow) {
          box(s * (spread + 0.62), -0.16, 0, 0.64, 0.1, 4.2, steel)
          for (const y of [0.42, 0.91])
            bar(
              [s * (spread + 0.9), y, -2],
              [s * (spread + 0.9), y, 2],
              0.04,
              dark,
            )
          for (const z of [-2, 0, 2])
            bar(
              [s * (spread + 0.9), -0.2, z],
              [s * (spread + 0.9), 0.94, z],
              0.045,
              steel,
            )
        }
      }
      if (terminal) {
        bar([0, -0.22, 0], [0, 0.22, 0], spread, dark)
        if (!tow) {
          box(0, 0.84, 0, spread * 2 + 2, 1.48, 15, glass)
          box(0, 0.04, 0, spread * 2 + 2.25, 0.43, 15.2, red)
          box(0, 1.8, 0, spread * 2 + 2.4, 0.48, 15.4, snow)
          for (const s of sides)
            for (let k = -7; k <= 7; k += 2)
              box(s * (spread + 1), 0.87, k, 0.12, 1.38, 0.13, steel)
        }
      }
    }

    function carrier(p, angle) {
      const { bar, box, point } = frame(p, angle)
      box(0, 0, 0, 0.24, 0.21, 0.65, steel)
      if (tow) {
        bar([0, 0, 0], [0, -3.3, -0.48], 0.048, dark)
        if (f.kind === 'platter')
          bar([0, -3.3, -0.48], [0, -3.43, -0.48], 0.22, red)
        else box(0, -3.32, -0.48, 1.34, 0.14, 0.18, red)
      } else if (chair) {
        const seats = f.seats || 4,
          w = seats * 0.59
        bar([0, 0, 0], [0, -1.49, -0.43], 0.095, steel)
        box(0, -1.5, -0.43, w + 0.25, 0.13, 0.15, steel)
        for (const sign of sides) {
          const x = sign * (w / 2 + 0.055)
          bar([x, -1.5, -0.43], [x, -3.1, -0.28], 0.067, steel)
          bar([x, -3.1, -0.28], [x, -3.1, 0.42], 0.06, steel)
          bar([x, -2.62, -0.3], [x, -2.62, 0.45], 0.048, steel)
        }
        box(0, -2.62, 0.45, w + 0.2, 0.09, 0.09, dark)
        box(0, -3.11, 0, w, 0.2, 0.77, red)
        for (let i = 0; i < seats; i++) {
          const x = (i + 0.5 - seats / 2) * 0.59
          box(x, -2.67, -0.29, 0.55, 0.88, 0.17, dark)
          box(x, -2.98, 0.062, 0.55, 0.17, 0.64, 0x404d5b)
          box(x, -2.37, -0.29, 0.55, 0.074, 0.185, red)
          if (i % 2 === 0) {
            bar([x + 0.29, -2.62, 0.45], [x + 0.29, -3.56, 0.75], 0.036, steel)
            box(x + 0.29, -3.56, 0.75, 0.9, 0.09, 0.16, dark)
          }
        }
      } else if (f.openCabin) {
        bar([0, 0, 0], [0, -1.23, -0.33], 0.09, steel)
        box(0, -3.22, 0, 1.56, 0.18, 1.04, dark)
        for (const s of sides) {
          bar([0, -1.23, -0.33], [s * 0.7, -1.38, -0.46], 0.055, steel)
          bar([s * 0.7, -1.38, -0.46], [s * 0.7, -3.2, -0.46], 0.055, steel)
          box(s * 0.73, -2.74, 0, 0.065, 0.88, 1, red)
          box(0, -2.74, s * 0.47, 1.42, 0.88, 0.07, red)
          bar([s * 0.73, -2.21, -0.5], [s * 0.73, -2.21, 0.5], 0.045, dark)
          bar([-0.73, -2.21, s * 0.47], [0.73, -2.21, s * 0.47], 0.045, dark)
        }
      } else if (gondola && f.uid) {
        const width = f.doubleCable ? 3.05 : 2.46,
          depth = f.doubleCable ? 3.5 : 2.24
        const shell = (y, w, h, d, c) =>
          part(rounded, point(0, y, 0), vec(w, h, d), angle, c)
        if (f.doubleCable) {
          box(0, -0.08, 0, 1.1, 0.17, 1.15, dark)
          for (const s of sides) box(s * 0.43, 0, 0, 0.19, 0.26, 1.54, steel)
        }
        bar([0, 0, 0], [0, -1.71, -0.36], 0.125, steel)
        bar([0, -1.71, -0.36], [0, -1.94, 0.37], 0.125, steel)
        shell(-3.24, width, 2.4, depth, 0xad2721)
        shell(-3.06, width + 0.08, 1.61, depth + 0.08, 0x20384b)
        shell(-2.05, width + 0.05, 0.32, depth + 0.06, snow)
        shell(-4.44, width - 0.13, 0.26, depth - 0.12, dark)
        for (const s of sides) {
          const x = s * (width / 2 + 0.05)
          for (const t of [-0.26, 0, 0.26])
            box(x, -3.28, t * depth, 0.06, 2.09, 0.075, dark)
          for (const t of [-0.25, 0.25])
            box(t * width, -3.06, s * (depth / 2 + 0.05), 0.06, 1.5, 0.07, dark)
          box(x, -2.58, 0, 0.03, 0.067, depth * 0.76, 0x7d9bac)
          box(
            0,
            -2.58,
            s * (depth / 2 + 0.055),
            width * 0.77,
            0.07,
            0.03,
            0x9eb9cd,
          )
          box(x, -4.18, 0, 0.22, 0.33, 1.24, dark)
          for (let k = -2; k <= 2; k++)
            box(x, -4.03, k * 0.23, 0.26, 0.08, 0.05, steel)
        }
      } else {
        const w = car ? 4 : 2.55,
          d = car ? 7.2 : 2.35,
          h = car ? 3 : 2.35
        const y = car ? -6.5 : -3.24
        bar([0, 0, 0], [0, y + h / 2, 0], car ? 0.24 : 0.12, steel)
        box(0, y, 0, w, h, d, red)
        box(0, y + 0.18, 0, w + 0.09, h * 0.55, d + 0.09, glass)
        box(0, y + h / 2, 0, w + 0.18, 0.22, d + 0.15, snow)
        box(0, y - h / 2, 0, w - 0.1, 0.28, d - 0.08, dark)
        for (const s of sides) {
          const panes = car ? 6 : 2
          for (let i = 0; i <= panes; i++)
            box(
              (s * w) / 2,
              y + 0.18,
              d * (i / panes - 0.5),
              0.15,
              h * 0.58,
              0.09,
              steel,
            )
          box(0, y + 0.18, (s * d) / 2, 0.085, h * 0.58, 0.14, steel)
          box(0, y + 0.48, (s * d) / 2, w, 0.065, 0.13, 0x95bacc)
        }
      }
    }

    for (const path of f.paths) {
      if (path.length < 2) continue
      const pathNodes = [path[0]]
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1],
          b = path[i],
          len = distance(a, b)
        if (len < 0.1) continue
        const fixed =
          car || (!tow && (mapped.has(a.join()) || mapped.has(b.join())))
        const count = fixed
          ? 1
          : Math.ceil(len / (rail || belt ? 4 : tow ? 63 : 120))
        for (let j = 1; j <= count; j++)
          pathNodes.push(a.map((x, k) => x + ((b[k] - x) * j) / count))
      }
      const nodes = pathNodes.map(([x, z], i) => {
        const terminal = i === 0 || i === pathNodes.length - 1
        const clearance = car
          ? terminal
            ? 12
            : 42
          : tow
            ? 5.4
            : terminal
              ? 5.7
              : f.doubleCable
                ? 25
                : 14
        return vec(x, height(x, z) + (rail || belt ? 0.26 : clearance), z)
      })
      const fitted =
        f.uid && !rail && !belt
          ? fitRopes(
              nodes,
              height,
              spread,
              tow ? 3.65 : 5.25,
              tow ? 0.65 : f.doubleCable ? 8 : 3.6,
            )
          : null
      let along = 0
      const span = pathNodes
        .slice(1)
        .reduce((sum, p, i) => sum + distance(pathNodes[i], p), 0)
      const interval = car ? span : tow ? 39 : chair ? 43 : 91
      const next = [interval * 0.41, interval * 0.59]
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1],
          b = nodes[i],
          len = distance(pathNodes[i - 1], pathNodes[i])
        const yaw = Math.atan2(b.x - a.x, b.z - a.z)
        const { point, box } = frame(a, yaw)
        if (rail || belt) {
          if (rail) {
            box(0, 0, 0, 2.4, 0.2, 0.36, 0x705543)
            for (const sign of sides)
              rod(
                point(sign * 0.73, 0.15, 0),
                frame(b, yaw).point(sign * 0.73, 0.15, 0),
                0.095,
                dark,
              )
          } else {
            if (f.covered) {
              const pitch = new T.Quaternion().setFromEuler(
                new T.Euler(-Math.atan2(b.y - a.y, len), yaw, 0, 'YXZ'),
              )
              const end = frame(b, yaw)
              const rib = (pt) => {
                for (const sign of sides) {
                  rod(pt(sign * 1, 0, 0), pt(sign * 1, 1.85, 0), 0.052, steel)
                  rod(
                    pt(sign * 1, 1.85, 0),
                    pt(sign * 0.61, 2.45, 0),
                    0.055,
                    steel,
                  )
                }
                rod(pt(-0.61, 2.45, 0), pt(0.61, 2.45, 0), 0.06, steel)
              }
              if (i === 1) rib(point)
              rib(end.point)
              for (const sign of sides) {
                for (const [x, y, r, c] of [
                  [0.98, 0.25, 0.13, glass],
                  [1, 1.8, 0.06, steel],
                  [0.81, 2.18, 0.19, 0xa6c0cd],
                ]) {
                  rod(point(sign * x, y, 0), end.point(sign * x, y, 0), r, c)
                }
              }
              part(
                cube,
                a.clone().lerp(b, 0.5).addScaledVector(up, 2.48),
                vec(1.47, 0.16, a.distanceTo(b) + 0.05),
                pitch,
                snow,
              )
            }
            part(
              cube,
              a.clone().lerp(b, 0.5),
              vec(1.5, 0.38, a.distanceTo(b)),
              new T.Quaternion().setFromEuler(
                new T.Euler(-Math.atan2(b.y - a.y, len), yaw, 0, 'YXZ'),
              ),
              dark,
            )
          }
          continue
        }
        if (i === 1) support(a, yaw, true)
        support(b, yaw, i === nodes.length - 1)
        let sag =
          fitted?.[i - 1] ??
          Math.min(car ? 20 : tow ? 0.65 : 3.6, len * len * 0.00017)
        const n = Math.max(2, Math.ceil(len / 10))
        for (let j = 1; !fitted && j < n; j++) {
          const t = j / n,
            p = a.clone().lerp(b, t)
          sag = Math.min(
            sag,
            Math.max(0, p.y - height(p.x, p.z) - (tow ? 3.6 : 5)) /
              (4 * t * (1 - t)),
          )
        }
        for (const [k, s] of sides.entries()) {
          const wire = (t) =>
            point(s * spread, (b.y - a.y) * t - 4 * sag * t * (1 - t), len * t)
          for (const shift of f.doubleCable ? [-0.43, 0.43] : [0]) {
            const offset = point(shift, 0, 0).sub(a)
            let prev = wire(0).add(offset)
            for (let j = 1; j <= n; j++) {
              const p = wire(j / n).add(offset)
              rod(prev, p, car ? 0.112 : 0.057, dark)
              prev = p
            }
          }
          while (next[k] < along + len) {
            carrier(wire((next[k] - along) / len), yaw + k * Math.PI)
            next[k] += interval
          }
        }
        along += len
      }
    }
    for (const { geometry, items } of cells.values()) {
      const mesh = new T.InstancedMesh(geometry, metal, items.length)
      items.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color)
      })
      mesh.castShadow = mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      batches.push(mesh)
      group.add(mesh)
    }
  }
  function move(p, d) {
    for (const m of batches)
      m.visible =
        d < 4400 &&
        m.boundingSphere.center.distanceTo(p) < Math.min(4600, d + 1450)
  }
  return { add, move }
}
