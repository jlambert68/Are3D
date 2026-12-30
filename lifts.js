import * as T from 'three'

const vec = (...a) => new T.Vector3(...a)
const up = vec(0, 1, 0)
const steel = 0x768897,
  dark = 0x22303e,
  red = 0xc82f20,
  glass = 0x20425d,
  snow = 0xf2f7ff
const sides = [-1, 1]
const distance = ([x, z], [a, b]) => Math.hypot(x - a, z - b)

export function liftNetwork(scene, height, pylons) {
  const mapped = new Set(pylons.map((p) => p.join()))
  const cube = new T.BoxGeometry()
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
    const spread = car ? 6 : tow ? 1.55 : 3.55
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
      box(0, -dy - 0.3, 0, 4 * r, 2, 4 * r, 0x90949a)
      if (car && !terminal) {
        for (const s of sides)
          for (const t of sides) {
            const leg = (y) => [s * (2 - y * 0.056), y, t * (1.55 - y * 0.035)]
            bar(leg(-dy), leg(0), 0.22, steel)
            for (let y = -dy; y < -1; y += 5) {
              const [x, b, z] = leg(Math.min(0, y + 5))
              bar(leg(y), [-x, b, z], 0.085, steel)
              bar(leg(y), [x, b, -z], 0.085, steel)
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
        box(s * spread, -0.45, 0, 0.32, 0.28, 3.8, steel)
        for (let i = -1.5; i < 2; i += 0.6)
          bar(
            [s * spread - 0.14, -0.24, i],
            [s * spread + 0.14, -0.24, i],
            0.24,
            dark,
          )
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
      const { bar, box } = frame(p, angle)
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
              : 14
        return vec(x, height(x, z) + (rail || belt ? 0.26 : clearance), z)
      })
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
        let sag = Math.min(car ? 20 : tow ? 0.65 : 3.6, len * len * 0.00017)
        const n = Math.max(2, Math.ceil(len / 10))
        for (let j = 1; j < n; j++) {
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
          let prev = wire(0)
          for (let j = 1; j <= n; j++) {
            const p = wire(j / n)
            rod(prev, p, car ? 0.112 : 0.057, dark)
            prev = p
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
