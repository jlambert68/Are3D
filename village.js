import * as T from 'three'
import { texture, randomSequence } from './tour-land'

// Four timber finishes. Each row repeats after four bays, one storey high.
function timber() {
  const rand = randomSequence(283)
  return texture((c, w) => {
    const rect = (color, ...args) => {
      c.fillStyle = color
      c.fillRect(...args)
    }
    for (const paint of ['#963c2b', '#564641', '#333c46', '#cba077']) {
      rect(paint, 0, 0, w, 256)
      for (let x = 0; x < w; x += 12) {
        rect('rgba(10,8,6,.41)', x, 0, 2, 256)
        rect('rgba(255,244,212,.18)', x + 2, 0, 2, 256)
        rect('rgba(0,0,0,' + rand() * 0.16 + ')', x + 3, 0, 9, 256)
      }
      rect('#312d2c', 0, 0, w, 14)
      rect('#453f3b', 0, 245, w, 11)
      for (let x = 64; x < w; x += 256) {
        rect('#231d1ba3', x - 11, 49, 164, 159)
        rect('#ece1ce', x - 9, 43, 146, 143)
        const glass = c.createLinearGradient(0, 50, 0, 177)
        glass.addColorStop(0, '#1b2c3c')
        glass.addColorStop(0.64, '#466179')
        glass.addColorStop(0.66, '#334353')
        glass.addColorStop(1, rand() < 0.26 ? '#ffd18d' : '#94adbf')
        rect(glass, x, 52, 128, 124)
        rect('#e7dbc8', x + 60, 52, 7, 125)
        rect('#e7dbc8', x, 92, 128, 6)
        rect('#f8faff', x - 16, 178, 160, 11)
      }
      c.translate(0, 256)
    }
  }, 1024)
}

// Four bays of precast panels, deep window reveals and reflected alpine sky.
function concrete() {
  const rand = randomSequence(125)
  return texture((c, w) => {
    function rect(fill, ...bounds) {
      c.fillStyle = fill
      c.fillRect(...bounds)
    }
    for (const base of ['#c2b9a5', '#737b82', '#dad3bf', '#a6a09a']) {
      rect(base, 0, 0, w, 256)
      for (let x = 0; x < w; x += 5) {
        rect('rgba(44,40,36,' + rand() * 0.07 + ')', x, 0, 3, 256)
      }
      for (let n = 0; n < 6000; n++)
        rect('rgba(57,52,48,.15)', rand() * w, rand() * 256, 2, 2)
      for (let x = 0; x < w; x += 256) {
        rect('#625e58', x, 0, 2, 256)
        rect('#524e49', x + 16, 20, 226, 194)
        rect('#292c2d', x + 26, 26, 212, 182)
        const glass = c.createLinearGradient(0, 42, 0, 204)
        glass.addColorStop(0, '#1c2a33')
        glass.addColorStop(0.52, '#69839a')
        glass.addColorStop(0.56, '#415364')
        glass.addColorStop(1, '#93a9b5')
        rect(glass, x + 31, 38, 202, 165)
        if (rand() < 0.65)
          rect(
            rand() < 0.32 ? '#e7bb85' : '#bcb6a6',
            x + 31,
            40,
            30 + rand() * 110,
            161,
          )
        for (const offset of [73, 180]) rect('#2e3234', x + offset, 36, 6, 170)
        rect('#303639', x + 26, 155, 210, 6)
        rect('#dce5ed', x + 15, 210, 228, 7)
        rect('#726d67', x + 14, 217, 228, 4)
      }
      rect('#58544f', 0, 0, w, 4)
      rect('#e3dace', 0, 252, w, 4)
      c.translate(0, 256)
    }
  }, 1024)
}

function batch() {
  const positions = [],
    colors = [],
    coords = []
  const color = new T.Color()
  function tri(a, b, c, tint = 0xffffff) {
    color.set(tint)
    for (const [x, y, z, u = 0, v = 0] of [a, b, c]) {
      positions.push(x, y, z)
      colors.push(color.r, color.g, color.b)
      coords.push(u, v)
    }
  }
  function quad(a, b, c, d, tint) {
    tri(a, b, c, tint)
    tri(c, d, a, tint)
  }
  function mesh(mat) {
    const g = new T.BufferGeometry()
    for (const [name, data, size] of [
      ['position', positions, 3],
      ['uv', coords, 2],
      ['color', colors, 3],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(data, size))
    g.computeVertexNormals()
    const m = new T.Mesh(g, mat)
    m.castShadow = m.receiveShadow = true
    return m
  }
  return { tri, quad, mesh, hasFaces: () => positions.length > 0 }
}

// Clip each roof triangle to the two planes of the ridge. This also handles
// concave outlines, which cannot be filled with a single fan.
function half(points, side, sign) {
  const out = []
  let prev = points.at(-1),
    a = side(prev) * sign
  for (const p of points) {
    const b = side(p) * sign
    if (a * b < 0) out.push(prev.clone().lerp(p, a / (a - b)))
    if (b >= 0) out.push(p)
    a = b
    prev = p
  }
  return out
}

export function village(
  { buildings, footprints },
  height,
  accept = () => true,
) {
  const group = new T.Group(),
    chunks = new Map()
  const block = new T.BoxGeometry(),
    transform = new T.Object3D()
  const detailMat = new T.MeshLambertMaterial()
  const solid = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  })
  const facade = solid.clone()
  facade.map = timber()
  let concreteMat
  buildings.forEach(([x, z, w, d, a], index) => {
    if (!accept(x, z, w, d)) return
    const [xy, type, roof, levels, total, rise] = footprints[index]
    const station = type === 'station'
    const modern = type === 'block' || station
    const pts = []
    for (let i = 0; i < xy.length; i += 2)
      pts.push(new T.Vector2(xy[i], xy[i + 1]))
    const triangles = T.ShapeUtils.triangulateShape(pts, [])
    if (!triangles.length) return
    const key = Math.floor(x / 512) + 100 * Math.floor(z / 512)
    if (!chunks.has(key)) chunks.set(key, [batch(), batch(), [], batch()])
    const [shell, timberWalls, accents, blockWalls] = chunks.get(key)
    const walls = modern ? blockWalls : timberWalls
    const span = Math.min(w, d)
    const floors = Math.max(
      1,
      Number(levels) || (w * d < 65 ? 1 : w * d > 650 ? 4 : 2),
    )
    const peak = modern
      ? 0
      : Number(rise) ||
        (roof === 'flat' || (!roof && span > 27)
          ? 0.22
          : Math.min(span * 0.26, 5))
    const wallHeight = Math.max(2.4, parseFloat(total) - peak || floors * 3.1)
    const ground = pts.map((p) => height(p.x, p.y))
    const floor = Math.max(
      Math.max(...ground) - wallHeight + 1.6,
      Math.min(...ground) + 0.25,
    )
    const bottom = Math.min(...ground) - 4
    const eave = floor + wallHeight
    const angle = a + (d > w ? Math.PI / 2 : 0)
    const side = (p) =>
      (p.y - z) * Math.cos(angle) - (p.x - x) * Math.sin(angle)
    const top = (p) => eave + peak * (1 - (Math.abs(side(p)) * 2) / span)
    const vertex = (p, y) => [p.x, y, p.y]
    const row = (index * 13 + Math.floor(x / 25)) & 3
    const winding = Math.sign(T.ShapeUtils.area(pts))
    const entry = ground.indexOf(Math.min(...ground))
    const paneWidth = station ? 6.5 : 2.9 + (index % 8) * 0.16
    const tint = modern
      ? 0xb8b4a9
      : [0x963c2b, 0x564641, 0x333c46, 0xcba077][row]
    let vents = modern && span > 15 && w * d > 720
    for (const [i, p] of pts.entries()) {
      const q = pts[(i + 1) % pts.length]
      const length = p.distanceTo(q)
      const u = Math.max(1, Math.round(length / paneWidth)) / 4
      const base = 1 - (row + 1) / 4 + 0.002
      const at = (p, y, u, v) => [p.x, y, p.y, u, base + v * 0.246]
      shell.quad(
        vertex(p, bottom),
        vertex(q, bottom),
        vertex(q, floor),
        vertex(p, floor),
        0x6a6967,
      )
      if (length < 2 || ['garage', 'shed', 'carport'].includes(type)) {
        shell.quad(
          vertex(p, floor),
          vertex(q, floor),
          vertex(q, eave),
          vertex(p, eave),
          tint,
        )
      } else
        for (let j = 0; j < floors; j++) {
          const low = floor + (j * wallHeight) / floors,
            high = low + wallHeight / floors
          walls.quad(
            at(p, low, 0, 0),
            at(q, low, u, 0),
            at(q, high, u, 1),
            at(p, high, 0, 1),
          )
        }
      if (length < 0.1) continue
      const axis = q.clone().sub(p).normalize()
      const outward = new T.Vector2(axis.y, -axis.x).multiplyScalar(winding)
      const yaw = -Math.atan2(axis.y, axis.x)
      function board(t, y, offset, width, h, depth, color) {
        const at = p.clone().lerp(q, t).addScaledVector(outward, offset)
        transform.position.set(at.x, y, at.y)
        transform.rotation.set(0, yaw, 0)
        transform.scale.set(width, h, depth)
        transform.updateMatrix()
        accents.push([transform.matrix.clone(), new T.Color(color)])
      }
      const trim = modern ? 0x96948f : row === 3 ? 0x594334 : 0xeee7d9
      board(0, floor + wallHeight * 0.5, 0.04, 0.22, wallHeight, 0.18, trim)
      if (i === entry && length > 2) {
        const t = 0.5 / (u * 4)
        board(t, floor + 1.25, 0.08, 1.84, 2.7, 0.18, trim)
        board(t, floor + 1.13, 0.19, 1.54, 2.32, 0.08, 0x443630)
        board(t, floor + 1.6, 0.24, 1.18, 0.78, 0.05, 0x223644)
        board(t, floor + 2.64, 0.52, 2.3, 0.28, 1.2, 0xf5f9ff)
        board(t, floor - 0.2, 0.6, 2.1, 0.5, 1.35, 0x7d7a76)
      }
      if (!modern && length >= 5 && Math.abs(side(p) - side(q)) < 0.8) {
        board(0.5, eave - 0.07, 0.22, length + 0.6, 0.25, 0.58, 0x433735)
        board(0.5, eave + 0.18, 0.22, length + 0.7, 0.26, 0.7, 0xf4f8ff)
      }
      if (modern && length >= 2) {
        board(0.5, eave + 0.42, 0.05, length, 0.46, 0.32, 0x95948c)
        board(0.5, eave + 0.7, 0.05, length, 0.14, 0.4, 0xf4f8ff)
        // Snow caps, curb and louvres on a rooftop ventilation unit.
        if (vents && length > 13) {
          vents = false
          board(0.5, eave + 0.68, -3, 4, 1.05, 2.4, 0x69717a)
          board(0.5, eave + 1.29, -3, 4.2, 0.22, 2.62, 0xf4f8ff)
          for (let j = 0; j < 4; j++)
            board(
              0.5,
              eave + 0.48 + j * 0.17,
              -1.78,
              3.54,
              0.08,
              0.08,
              0x313d44,
            )
        }
        if (station && length > 4) {
          board(0.5, eave - 0.96, 0.36, length, 1.94, 0.76, 0x353c46)
          board(0.5, eave - 1.77, 0.45, length, 0.19, 0.86, 0xd94e2f)
          board(0.5, eave + 0.09, 0.44, length, 0.26, 0.95, 0xeaf0f8)
          board(
            0.5,
            floor + wallHeight * 0.38,
            0.13,
            length,
            wallHeight * 0.76,
            0.34,
            0x75797c,
          )
          // The DMC alignment runs NW–SE between the two large terminals.
          const towardLine = (outward.x + outward.y) * (z > 0 ? -1 : 1)
          if (towardLine > 1.3 && length > 9 && length < 12) {
            const h = Math.min(9, wallHeight - 3)
            for (const sign of [-1, 1]) {
              const center = 0.5 + (sign * 2.15) / length
              board(center, floor + h / 2, 0.77, 4.05, h, 0.26, 0x172330)
              board(center, floor + h, 0.95, 4.24, 0.36, 1.18, 0xe7eef6)
              for (const edge of [-1, 1])
                board(
                  center + (edge * 1.98) / length,
                  floor + h / 2,
                  1,
                  0.25,
                  h,
                  0.69,
                  0x8c939a,
                )
              board(center, floor + h - 0.41, 0.95, 2.1, 0.1, 0.18, 0xffdfa0)
            }
          }
          const bays = Math.ceil(length / 5)
          for (let k = 0; k < bays; k++) {
            board(
              k / bays,
              floor + wallHeight * 0.5,
              0.34,
              0.34,
              wallHeight,
              0.64,
              0x50565c,
            )
          }
        }
        if (!station && outward.y > 0 && length > 5 && floors >= 3) {
          // Projecting slabs and full-height dividers cast real shadows onto the glazing.
          for (let l = 1; l < floors; l++) {
            const y = floor + (wallHeight * l) / floors
            board(0.5, y, 0.58, length, 0.26, 1.28, 0xada99f)
            board(
              0.5,
              y + 0.66,
              1.14,
              length,
              0.96,
              0.12,
              index % 3 === 0 ? 0x6a7377 : 0xbcb8ae,
            )
            board(0.5, y + 1.17, 1.14, length, 0.08, 0.18, 0x383c41)
            board(0.5, y + 1.24, 1.14, length, 0.07, 0.2, 0xf8faff)
          }
          const bays = Math.round(length / 3.6)
          for (let k = 0; k <= bays; k++)
            board(
              k / bays,
              floor + wallHeight * 0.5,
              0.57,
              0.17,
              wallHeight,
              1.25,
              0xcac6bd,
            )
        }
      }
      // Projecting timber balconies on the longer downhill facades.
      if (!modern && length >= 6 && outward.y > -0.18 && index % 5 !== 1) {
        const width = Math.min(length - 0.5, 11)
        for (let level = 1; level < Math.min(5, floors); level++) {
          const y = floor + (wallHeight * level) / floors
          board(0.5, y, 0.8, width, 0.24, 1.65, 0x433635)
          board(0.5, y + 0.15, 0.8, width, 0.1, 1.68, 0xf0f6ff)
          for (const h of [0.48, 1.1])
            board(0.5, y + h, 1.56, width, 0.12, 0.12, 0x413432)
          board(0.5, y + 1.2, 1.56, width, 0.1, 0.18, 0xf1f6ff)
          const count = Math.ceil(width / 0.76)
          for (let k = 0; k <= count; k++)
            board(
              0.5 + ((k / count - 0.5) * width) / length,
              y + 0.6,
              1.56,
              0.12,
              1.08,
              0.12,
              tint,
            )
          for (const sign of [-1, 1])
            board(
              0.5 + (sign * width) / (2 * length),
              y + 1.1,
              0.76,
              0.14,
              0.12,
              1.55,
              0x453533,
            )
        }
      }
      const edge = [p, q]
      if (side(p) * side(q) < 0)
        edge.splice(1, 0, p.clone().lerp(q, side(p) / (side(p) - side(q))))
      for (let j = 1; j < edge.length; j++) {
        const l = edge[j - 1],
          r = edge[j]
        const y = top(l),
          h = top(r)
        shell.quad(
          vertex(l, eave),
          vertex(r, eave),
          vertex(r, h),
          vertex(l, y),
          tint,
        )
        shell.quad(
          vertex(l, y),
          vertex(r, h),
          vertex(r, h + 0.35),
          vertex(l, y + 0.35),
          0xd6e0ed,
        )
      }
    }
    let chimney,
      largest = 0
    for (const tri of triangles) {
      const ps = tri.map((i) => pts[i])
      const area = Math.abs(T.ShapeUtils.area(ps))
      if (area > largest) {
        largest = area
        chimney = ps[0]
          .clone()
          .add(ps[1])
          .add(ps[2])
          .multiplyScalar(1 / 3)
      }
      if (modern) {
        shell.tri(...ps.map((p) => vertex(p, eave + 0.35)), 0xf5f9ff)
        continue
      }
      for (const sign of [-1, 1]) {
        const face = half(ps, side, sign).map((p) => vertex(p, top(p) + 0.35))
        for (let i = 2; i < face.length; i++)
          shell.tri(face[0], face[i - 1], face[i], 0xf5f9ff)
      }
    }
    if (largest > 14 && index % 5 && !station) {
      const { x, y: z } = chimney,
        h = top(chimney) + 1.7
      const edge = [
        [-0.42, -0.33],
        [0.42, -0.33],
        [0.42, 0.33],
        [-0.42, 0.33],
      ].map(([u, v]) => [x + u, h, z + v])
      for (const [i, p] of edge.entries()) {
        const q = edge[(i + 1) % 4]
        shell.quad(p, q, [q[0], h - 2, q[2]], [p[0], h - 2, p[2]], 0x48464a)
      }
      shell.quad(...edge, 0xc3c8ce)
    }
  })
  for (const [shell, walls, accents, blockWalls] of chunks.values()) {
    if (blockWalls.hasFaces()) {
      if (!concreteMat) {
        concreteMat = solid.clone()
        concreteMat.map = concrete()
      }
      group.add(blockWalls.mesh(concreteMat))
    }
    const details = new T.InstancedMesh(block, detailMat, accents.length)
    accents.forEach(([m, c], i) => {
      details.setMatrixAt(i, m)
      details.setColorAt(i, c)
    })
    details.computeBoundingSphere()
    details.castShadow = details.receiveShadow = true
    group.add(shell.mesh(solid), walls.mesh(facade), details)
  }
  group.userData.move = (p) => {
    for (const m of group.children)
      if (m.isInstancedMesh)
        m.visible =
          m.boundingSphere.center.distanceTo(p) < m.boundingSphere.radius + 530
  }
  return group
}
