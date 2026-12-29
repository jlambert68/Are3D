import * as T from 'three'
import { texture, randomSequence } from './tour-land'
import { clamp, smooth } from './tour-route'
const { PI, sin, cos } = Math
const vec = (...a) => new T.Vector3(...a)
const up = vec(0, 1, 0)
const rand = randomSequence(342)
function spruce() {
  const map = texture(
    (c, w, h) => {
      c.lineCap = 'round'
      function stroke(x, y, u, v, size, color) {
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(u, v)
        c.lineWidth = size
        c.strokeStyle = color
        c.stroke()
      }
      stroke(w / 2, 120, w / 2, h, 15, '#413e39')
      const needles = ['#344b55', '#26434c', '#41545b', '#35545d']
      for (let j = 0; j < 52; j++) {
        const root = 894 - j * 16.5
        const spread = (root / 900) ** 0.87
        const side = j % 2 ? 1 : -1
        const reach = side * (11 + spread * (122 + 115 * rand()))
        const depth = 0.56 + rand() * 0.63
        const hue = needles[j % 4]
        for (let k = 0; k < 48; k++) {
          const t = k / 48,
            x = w / 2 + reach * t,
            y = root + depth * spread * (148 * t - 50 * t * t) + rand() * 8
          const l = (18 + rand() * 44) * (0.22 + spread) * (1 - 0.5 * t)
          stroke(x, y, x + side * l * 0.54, y + l, 5, hue)
          for (let b = 0; b < 10; b++) {
            const a = rand() * 2.9
            stroke(x, y, x + side * cos(a) * l * 0.72, y + sin(a) * l, 2, hue)
          }
        }
        for (let k = 0; k < 18; k++) {
          const t = k / 18,
            x = w / 2 + reach * t,
            y = root + depth * spread * (148 * t - 50 * t * t)
          const size = (0.38 + spread) * (0.8 + rand() * 0.6) * (1 - 0.41 * t)
          if (rand() > 0.15) {
            stroke(
              x,
              y + 5,
              x + side * 13 * size,
              y + 14 * size,
              18 * size,
              '#8fa6c3',
            )
            stroke(
              x,
              y,
              x + side * 13 * size,
              y + 7 * size,
              15 * size,
              '#d7e5f4',
            )
            stroke(x, y - 5, x + side * 10 * size, y - 1, 9 * size, '#fffcfa')
          }
        }
      }
      for (let i = 0; i < 60; i++)
        stroke(256, 5 + i, 256 + (rand() - 0.5) * i, 13 + i, 3, '#ecf5ff')
    },
    512,
    1024,
  )
  const g = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0)
  const mat = new T.MeshLambertMaterial({
    map,
    alphaTest: 0.47,
    side: T.DoubleSide,
  })
  return { g, mat }
}
function siding() {
  return texture((c, w, h) => {
    c.fillStyle = '#eee4dc'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 64; i++) {
      c.fillStyle = i % 2 ? '#a8978d' : '#ccb9a5'
      c.fillRect(i * 8, 0, 1, h)
    }
    for (let y of [65, 216])
      for (let x of [30, 164, 309, 421]) {
        c.fillStyle = '#615248'
        c.fillRect(x - 9, y - 7, 84, 86)
        c.fillStyle = '#fff9eb'
        c.fillRect(x - 7, y - 7, 80, 82)
        const gr = c.createLinearGradient(0, y, 0, y + 68)
        gr.addColorStop(0, '#1f384a')
        gr.addColorStop(1, rand() < 0.25 ? '#ffc588' : '#96b2c7')
        c.fillStyle = gr
        c.fillRect(x, y, 66, 68)
        c.fillStyle = '#ffffff'
        c.fillRect(x + 31, y, 4, 68)
        c.fillRect(x, y + 30, 66, 4)
        c.fillRect(x - 13, y + 70, 92, 9)
      }
    c.fillStyle = '#564334'
    c.fillRect(0, 150, 512, 12)
  })
}
function instancer(world) {
  const cube = new T.BoxGeometry(),
    cylinder = new T.CylinderGeometry(1, 1, 1, 10)
  const steel = new T.MeshLambertMaterial(),
    walls = new T.MeshLambertMaterial({ map: siding() })
  const groups = new Map()
  const dummy = new T.Object3D()
  function put(geo, mat, p, w, h, d, rot, col) {
    const key = [
      geo.id,
      Math.floor(p.x / 170),
      Math.floor(p.z / 170),
      mat.id,
    ].join()
    if (!groups.has(key)) groups.set(key, { geo, mat, items: [] })
    dummy.position.copy(p)
    dummy.scale.set(w, h, d)
    if (typeof rot === 'number') dummy.rotation.set(0, rot, 0)
    else dummy.quaternion.copy(rot)
    dummy.updateMatrix()
    groups.get(key).items.push([dummy.matrix.clone(), new T.Color(col)])
  }
  function box(p, w, h, d, angle, color, mat = steel) {
    put(cube, mat, p, w, h, d, angle, color)
  }
  function rod(a, b, r, color) {
    const delta = b.clone().sub(a)
    if (delta.length() < 0.001) return
    put(
      cylinder,
      steel,
      a.clone().lerp(b, 0.5),
      r,
      delta.length(),
      r,
      new T.Quaternion().setFromUnitVectors(up, delta.normalize()),
      color,
    )
  }
  function finish() {
    const batches = []
    for (const { geo, mat, items } of groups.values()) {
      const mesh = new T.InstancedMesh(geo, mat, items.length)
      items.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, c)
      })
      mesh.castShadow = true
      mesh.receiveShadow = !mat.alphaTest
      mesh.computeBoundingSphere()
      world.add(mesh)
      batches.push(mesh)
    }
    return (p) => {
      for (const m of batches)
        m.visible =
          m.boundingSphere.center.distanceToSquared(p) <
          (m.material.alphaTest ? 470 : 700) ** 2
    }
  }
  return { put, box, rod, walls, finish }
}
export function details(world, route, land, source) {
  const { put, box, rod, walls, finish } = instancer(world)
  const { nearest, field } = land
  const { g, mat } = spruce()
  function tree(x, z, h) {
    const info = nearest(x, z)
    if (!info.near || info.dist < info.near.width + 1 || info.dist > 93) return
    const p = vec(x, field(x, z) - 0.85, z)
    const angle = rand() * PI,
      col = new T.Color().setScalar(0.65 + rand() * 0.45)
    for (let i = 0; i < 3; i++)
      put(g, mat, p, h * 0.55, h, h * 0.55, angle + (i * PI) / 3, col)
  }
  for (let i = 0; i < source.trees.length; i += 2) {
    const x = source.trees[i],
      z = source.trees[i + 1]
    if (x > 1950 && x < 6500 && z > 380 && z < 3100) tree(x, z, 6 + rand() * 13)
  }
  for (const [x, z, w, d, a, h] of source.buildings) {
    const { near, dist } = nearest(x, z)
    if (
      !near ||
      dist > 165 ||
      dist < Math.hypot(w, d) * 0.48 + Math.max(1, near.width * 0.69)
    )
      continue
    const p = vec(x, field(x, z), z)
    const yaw = -a,
      top = h + 1
    const local = (u, y, v) => vec(u, y, v).applyAxisAngle(up, yaw).add(p)
    box(
      local(0, top / 2 - 3, 0),
      w,
      top + 6,
      d,
      yaw,
      [0xaf4a39, 0xd1936d, 0x854536, 0x665c56, 0xe6d6ba][
        Math.floor(rand() * 5)
      ],
      walls,
    )
    const rise = Math.min(3.8, d * 0.28),
      slope = Math.atan2(rise, d / 2)
    for (const sign of [-1, 1]) {
      const rot = new T.Quaternion().setFromEuler(
        new T.Euler(sign * slope, yaw, 0, 'YXZ'),
      )
      box(
        local(0, top + rise / 2 + 0.24, (sign * d) / 4),
        w + 1,
        0.62,
        Math.hypot(d / 2, rise) + 1.2,
        rot,
        0xfffcfa,
      )
      for (const side of [-1, 1])
        box(
          local((side * w) / 2, top / 2, (sign * d) / 2),
          0.24,
          top,
          0.24,
          yaw,
          0xf5ebdf,
        )
    }
    for (let k = 0; k < 9; k++)
      box(
        local(0, top + (rise * (k + 0.5)) / 9, 0),
        w,
        rise / 9,
        d * (1 - k / 9),
        yaw,
        0x763e32,
      )
    box(local(w * 0.25, top + rise, 0), 0.9, 2.4, 0.85, yaw, 0x655957)
    box(local(w * 0.25, top + rise + 1.25, 0), 1.1, 0.18, 1, yaw, 0xefeef3)
  }
  const charcoal = 0x263645,
    metal = 0x788591,
    red = 0xe83e2a
  const cablePoints = []
  function rideHeight(d) {
    const { section } = route.at(d)
    if (section.type !== 'chair') return 0
    const nearEnd = Math.min(d - section.start, section.end - d)
    return (
      1 +
      11 * smooth(nearEnd / 86) +
      5 * sin(((d - section.start) * PI) / section.length) ** 2
    )
  }
  for (const s of route.sections) {
    if (s.type === 'ski' && s.i > 0) {
      const col = s.i === 3 ? 0x009966 : 0x1465db
      for (let d = s.start + 14; d < s.end - 7; d += 36) {
        const p = route.at(d).p,
          r = route.right(d)
        for (const sign of [-1, 1]) {
          const q = p.clone().addScaledVector(r, (s.i === 1 ? 7 : 12) * sign)
          q.y = field(q.x, q.z)
          rod(q, q.clone().addScaledVector(up, 2.2), 0.065, col)
          rod(
            q.clone().addScaledVector(up, 1.58),
            q.clone().addScaledVector(up, 1.86),
            0.069,
            0xf9fcff,
          )
          if (d % 144 < 36 && sign === 1)
            box(
              q.clone().addScaledVector(up, 2.12),
              0.65,
              0.53,
              0.12,
              Math.atan2(-r.z, r.x),
              col,
            )
        }
      }
      for (let d = s.start + 30; d < s.end - 24; d += 4) {
        const p = route.at(d).p,
          r = route.right(d)
        for (const sign of [-1, 1])
          if (rand() < 0.93) {
            const q = p.clone().addScaledVector(r, (15 + rand() * 13) * sign)
            tree(q.x, q.z, 5 + rand() * 11)
          }
      }
    }
    if (s.type === 'rail') {
      let prev
      for (let d = s.start; d <= s.end; d += 0.85) {
        const p = route.at(d).p,
          r = route.right(d)
        const angle = Math.atan2(-r.z, r.x)
        box(
          p.clone().addScaledVector(up, 0.17),
          2.3,
          0.16,
          0.28,
          angle,
          0x604e40,
        )
        const pair = [-1, 1].map((sign) =>
          p
            .clone()
            .addScaledVector(r, 0.65 * sign)
            .addScaledVector(up, 0.34),
        )
        if (prev) pair.forEach((v, i) => rod(prev[i], v, 0.084, charcoal))
        prev = pair
      }
    }
    if (!['tow', 'chair'].includes(s.type)) continue
    const chair = s.type === 'chair',
      offset = chair ? 3 : 1.55
    const count = Math.ceil(s.length / (chair ? 78 : 45))
    let previous
    for (let i = 0; i <= count; i++) {
      const d = s.start + (s.length * i) / count
      const { p } = route.at(d),
        r = route.right(clamp(d, s.start + 5, s.end - 5))
      const center = p.clone().addScaledVector(r, offset)
      const top = center
        .clone()
        .addScaledVector(up, chair ? rideHeight(d) + 3.6 : 5.5)
      const base = center.clone().addScaledVector(up, -2)
      const yaw = Math.atan2(-r.z, r.x)
      rod(base, top, chair ? 0.39 : 0.18, metal)
      rod(
        base,
        center.clone().addScaledVector(up, 2.15),
        chair ? 0.55 : 0.32,
        red,
      )
      box(top, offset * 2 + 0.9, 0.45, 0.65, yaw, charcoal)
      const pair = [-1, 1].map((sign) =>
        top.clone().addScaledVector(r, sign * offset),
      )
      pair.forEach((end, j) => {
        box(end, 0.55, 0.5, 2.6, yaw, metal)
        if (!previous) return
        let prev = previous[j]
        for (let k = 1; k <= 10; k++) {
          const q = previous[j].clone().lerp(end, k / 10)
          q.y -= sin((k / 10) * PI) * (chair ? 0.9 : 0.35)
          rod(prev, q, 0.043, charcoal)
          prev = q
          if (chair || k !== 5) continue

          rod(q, q.clone().addScaledVector(up, -1.55), 0.055, metal)
          const handle = q.clone().addScaledVector(up, -1.55)
          rod(
            handle.clone().addScaledVector(r, -0.59),
            handle.clone().addScaledVector(r, 0.59),
            0.065,
            red,
          )
        }
      })
      previous = pair
      if (chair) cablePoints.push({ d, y: top.y })
    }
  }
  function chairHeight(d) {
    const i = cablePoints.findIndex((e) => e.d >= d)
    if (i < 1) return cablePoints[0].y - 2.7
    const a = cablePoints[i - 1],
      b = cablePoints[i],
      t = (d - a.d) / (b.d - a.d)
    return T.MathUtils.lerp(a.y, b.y, t) - 0.9 * sin(PI * t) - 2.7
  }
  // Model both strands of the haul rope. Position from travelled distance
  // rather than elapsed wall time to keep seats aligned after a seek.
  const chairSection = route.sections.find((s) => s.type === 'chair')
  const chair = new T.Group()
  const chairBox = (x, y, z, w, h, d, color) => {
    const mesh = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshLambertMaterial({ color }),
    )
    mesh.position.set(x, y, z)
    chair.add(mesh)
  }
  chairBox(0, -0.8, 0, 0.115, 1.7, 0.12, metal)
  chairBox(0, -1.47, 0, 3.98, 0.12, 0.14, metal)
  for (const x of [-1.94, 1.94]) chairBox(x, -2.49, 0, 0.103, 2.1, 0.12, metal)
  chairBox(0, -3.48, 0, 4, 0.18, 0.84, metal)
  chairBox(0, -2.32, 0.27, 4, 0.14, 0.12, red)
  chairBox(0, -1.91, -0.01, 2.72, 0.23, 0.22, charcoal)
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.64
    chairBox(x, -3.3, 0, 0.59, 0.22, 0.85, charcoal)
    chairBox(x, -2.85, 0.32, 0.6, 0.93, 0.16, 0x203d56)
    chairBox(x, -2.53, 0.21, 0.56, 0.11, 0.08, red)
  }
  const seats = Array.from({ length: 24 }, () => {
    const group = chair.clone()
    world.add(group)
    return group
  })
  function moveSeats(d) {
    const { start, end } = chairSection
    const rider = clamp(d, start, end)
    const interval = 41
    for (let i = 0; i < seats.length; i++) {
      const down = i >= 12
      const seat = seats[i]
      const dist = down
        ? rider + (i - 17) * interval - ((2 * (rider - start)) % interval)
        : rider + (i - 5) * interval
      seat.visible =
        dist > start + 6 &&
        dist < end - 6 &&
        Math.abs(dist - d) < 250 &&
        (down || i !== 5)
      if (!seat.visible) continue
      const r = route.right(dist)
      seat.position.copy(route.at(dist).p).addScaledVector(r, down ? 6 : 0)
      seat.position.y = chairHeight(dist) + 2.7
      seat.rotation.set(
        0,
        Math.atan2(-r.z, r.x) + (down ? PI : 0),
        0.026 * sin(d * 0.22 + i),
      )
    }
  }
  function sign(distance, side, title, sub, color = '#105caa', width = 3.7) {
    const p = route.at(distance).p
    const r = route.right(distance)
    p.addScaledVector(r, side)
    p.y = field(p.x, p.z) + (distance === route.total ? 1.4 : 0)
    const angle = Math.atan2(-r.z, r.x)
    const panel = texture(
      (c, w, h) => {
        c.fillStyle = color
        c.fillRect(0, 0, w, h)
        c.strokeStyle = 'white'
        c.lineWidth = 5
        c.strokeRect(10, 10, w - 20, h - 20)
        c.fillStyle = 'white'
        c.textAlign = 'center'
        c.font = 'bold 76px sans-serif'
        c.fillText(title, w / 2, 115, 685)
        c.font = 'bold 44px sans-serif'
        c.fillText(sub, w / 2, 185, 670)
      },
      768,
      242,
    )
    const board = new T.Mesh(
      new T.PlaneGeometry(width, width * 0.315),
      new T.MeshBasicMaterial({ map: panel }),
    )
    board.position
      .copy(p)
      .addScaledVector(up, 2.55)
      .addScaledVector(vec(r.z, 0, -r.x), 0.11)
    board.rotation.y = angle
    world.add(board)
    for (const s of [-1, 1]) {
      const base = p.clone().addScaledVector(r, s * width * 0.32)
      rod(
        base.clone().addScaledVector(up, -2.4),
        base.clone().addScaledVector(up, 2.52),
        0.073,
        metal,
      )
    }
    box(
      p.clone().addScaledVector(up, 2.56 + width * 0.157),
      width + 0.1,
      0.095,
      0.16,
      angle,
      0xf7faff,
    )
  }
  const stages = route.sections
  sign(14, -2.4, 'Övre Hermelinen 4', 'Björnen', '#683832', 3.3)
  sign(stages[1].start + 105, 6, 'Björnen', 'B40   ↑')
  sign(stages[2].start + 3, -5, 'B40', 'Björnenliften', '#133354')
  sign(stages[3].start + 66, 9, '111', 'Hermelinbacken', '#118155')
  sign(stages[4].start - 22, 5, 'B37', 'Sadelexpressen', '#153656')
  sign(stages[5].start + 67, 8, '104', 'Fjällblicken')
  sign(stages[6].start + 29, -4, 'Å33', 'Bergbanan', '#743624')
  sign(route.total, 0, 'ÅRE TORG', 'Bergbanan   ·   1910', '#743624', 4)
  // Arrival platform and timber guard rails.
  for (const s of [stages[1], stages[3], stages[6], stages[7]]) {
    for (const side of [-1, 1]) {
      let prev
      for (let d = s.end - 43; d < s.end - 1; d += 3) {
        const p = route
          .at(d)
          .p.addScaledVector(
            route.right(d),
            side * (s.type === 'rail' ? 2.3 : 4.7),
          )
        p.y = field(p.x, p.z)
        rod(
          p.clone().addScaledVector(up, -0.3),
          p.clone().addScaledVector(up, 1.27),
          0.091,
          0x73432a,
        )
        if (prev)
          for (const y of [0.57, 1.1])
            rod(
              p.clone().addScaledVector(up, y),
              prev.clone().addScaledVector(up, y),
              0.078,
              0x874936,
            )
        prev = p
      }
    }
  }
  const station = route.at(route.total - 6).p,
    r = route.right(route.total - 6)
  const angle = Math.atan2(-r.z, r.x)
  box(station.clone().addScaledVector(up, 6.12), 10, 0.48, 18, angle, 0x973f31)
  box(
    station.clone().addScaledVector(up, 6.5),
    10.5,
    0.4,
    18.3,
    angle,
    0xf2f6ff,
  )
  const forward = vec(r.z, 0, -r.x)
  for (const side of [-1, 1]) {
    const p = station.clone().addScaledVector(r, side * 3.8)
    for (const f of [-7, 0, 7])
      box(
        p.clone().addScaledVector(forward, f).addScaledVector(up, 1.05),
        0.31,
        10,
        0.31,
        angle,
        0x8e4731,
      )
  }
  const move = finish()
  return {
    move: (p, d) => {
      move(p)
      moveSeats(d)
    },
    chairHeight,
  }
}
