import * as T from 'three'
import { home, makeRoute } from './tour-route'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'

import { colors, profiles } from './gradient'
export { colors }
const clamp = (x, l, h) => Math.max(l, Math.min(h, x))
const v = (...p) => new T.Vector3(...p)
export const views = [
  ['Åre by', 2320, 75, 5650, -0.17, 0.29],
  ['Högzon', 2210, -1840, 3040, 0.54, 0.43],
  ['Björnen', 5400, 1800, 4100, 0.34, 0.49],
  ['Duved', -5070, 460, 4250, -0.34, 0.42],
  ['Tegefjäll', -3180, 715, 3140, 0.34, 0.44],
  ['Overview', -80, 310, 11400, 0, 0.81],
]
// The standalone file embeds assets by root key. On Pages the same files
// live under the Vite base path, including URLs assembled at runtime.
export const asset = (path) =>
  window.areAssets?.[path] ?? import.meta.env.BASE_URL + path.slice(1)

export async function makeMap(canvas, onFrame, pick) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8))
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 1, 6, 75000)
  const buffer = (url) => fetch(asset(url)).then((r) => r.arrayBuffer())
  const [outer, dem, texture, trees, { features, buildings }] =
    await Promise.all([
      buffer('/outer.bin').then((a) => new Uint16Array(a)),
      buffer('/heights.bin').then((a) => new Uint16Array(a)),
      new T.TextureLoader().loadAsync(asset('/winter.jpg')),
      buffer('/trees.bin').then((a) => new Int16Array(a)),
      fetch(asset('/are.json')).then((r) => r.json()),
    ])
  features.unshift(home)
  const relief = 1.36
  function height(x, z) {
    const u = clamp(x / 16 + 896, 0, 1791.999),
      w = clamp(z / 16 + 640, 0, 1279.999)
    const i = Math.floor(u) + Math.floor(w) * 1793,
      s = u % 1,
      t = w % 1
    const lerp = (j) => dem[j] * (1 - s) + dem[j + 1] * s
    return ((lerp(i) * (1 - t) + lerp(i + 1793) * t) * 0.25 - 370) * relief
  }
  const point = ([x, z], extra = 0) => v(x, height(x, z) + extra, z)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  scene.fog = new T.Fog(0xbcd6f2, 3400, 13400)
  const mat = new T.MeshBasicMaterial({ map: texture })
  // Preserve 16 m sampling in the ski areas and coarsen the outer landscape.
  const grid = (size, near) => {
    const side = [0]
    for (let i = 1; i <= size; i++)
      if (i < near ? i % 2 === 0 : i % 7 === 0 || i === size) side.push(i * 16)
    return [
      ...side
        .slice(1)
        .reverse()
        .map((x) => -x),
      ...side,
    ]
  }
  const xs = grid(896, 425),
    zs = grid(640, 205)
  const land = new T.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1)
  const { position, uv } = land.attributes
  let k = 0
  for (const z of zs)
    for (const x of xs) {
      position.setXYZ(k, x, height(x, z), z)
      uv.setXY(k++, 0.5 + x / 28672, 0.5 - z / 20480)
    }
  const surface = new T.Mesh(land, mat)
  scene.add(surface)
  // Lower-resolution Copernicus surface for the surrounding mountains.
  const horizon = new T.PlaneGeometry(86016, 81920, 336, 320).rotateX(
    -Math.PI / 2,
  )
  const hp = horizon.attributes.position
  const ridges = [],
    indices = []
  for (let i = 0; i < hp.count; i++) {
    const sample = Math.floor(i / 337) * 1346 + (i % 337) * 2
    const h = outer[sample]
    hp.setY(i, (h - 370) * relief - 45)
    const l = clamp(0.32 + ((outer[sample + 1] || h) - h) * 0.006, 0, 1)
    const shade = clamp(
      0.22 + 0.55 * l + (h - 640) * 0.0006 + 0.08 * Math.sin(i * 42),
      0.1,
      1,
    )
    ridges.push(shade * 0.79, shade * 0.9, shade)
    if (
      i % 337 !== 336 &&
      i < 337 * 320 &&
      (Math.abs(hp.getX(i) + 64) > 14100 || Math.abs(hp.getZ(i) + 64) > 10000)
    ) {
      indices.push(i, i + 337, i + 1, i + 1, i + 337, i + 338)
    }
  }
  horizon.setIndex(indices)
  horizon.setAttribute('color', new T.Float32BufferAttribute(ridges, 3))
  const horizonMesh = new T.Mesh(
    horizon,
    new T.MeshBasicMaterial({ vertexColors: true }),
  )
  scene.add(horizonMesh)
  const houses = new T.Group(),
    forest = new T.Group()
  scene.add(houses, forest)
  const matrix = new T.Matrix4(),
    dummy = new T.Object3D()
  const blocks = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial(),
    buildings.length,
  )
  const gable = new T.PlaneGeometry(1, 1, 1, 2).rotateX(-Math.PI / 2)
  const roofColors = []
  for (let j = 0; j < 6; j++) {
    gable.attributes.position.setY(j, j === 2 || j === 3 ? 1 : 0)
    const l = j > 3 ? 0.46 : 1
    roofColors.push(l * 0.96, l * 0.98, l)
  }
  gable.setAttribute('color', new T.Float32BufferAttribute(roofColors, 3))
  const roof = new T.InstancedMesh(
    gable,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    buildings.length,
  )
  buildings.forEach(([x, z, w, d, a, h], i) => {
    dummy.rotation.y = -a
    dummy.position.set(x, height(x, z) + h * 0.4 - 3, z)
    dummy.scale.set(w, h * 2 + 6, d)
    dummy.updateMatrix()
    blocks.setMatrixAt(i, dummy.matrix)
    blocks.setColorAt(
      i,
      new T.Color([0x495c71, 0x854d41, 0x697381, 0x68534d, 0x334557][i % 5]),
    )
    dummy.scale.set(w + 1.6, Math.min(4, d * 0.24), d + 1.6)
    dummy.position.y += h + 3
    dummy.updateMatrix()
    roof.setMatrixAt(i, dummy.matrix)
  })
  houses.add(blocks, roof)
  const pine = new T.ConeGeometry(1, 1, 5, 1, true).toNonIndexed()
  const tint = []
  pine.computeVertexNormals()
  for (let i = 0; i < pine.attributes.position.count; i++) {
    const bright = pine.attributes.position.getY(i) > 0
    const l = bright ? 0.81 : 0.09 + 0.09 * pine.attributes.normal.getX(i)
    tint.push(0.79 * l, 0.91 * l, l)
  }
  pine.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  const needles = new T.MeshBasicMaterial({ vertexColors: true })
  const groups = new Map()
  for (let i = 0; i < trees.length; i += 2) {
    const x = trees[i],
      z = trees[i + 1],
      id = Math.floor(x / 640) + 100 * Math.floor(z / 640)
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id).push([x, z])
  }
  for (const group of groups.values()) {
    const pines = new T.InstancedMesh(pine, needles, group.length)
    group.forEach(([x, z], i) => {
      const h = 12 + ((i * 71) % 19)
      matrix
        .makeScale(h * 0.215, h, h * 0.215)
        .setPosition(x, height(x, z) + h * 0.35, z)
      pines.setMatrixAt(i, matrix)
    })
    pines.computeBoundingSphere()
    forest.add(pines)
  }
  let state = views[0].slice(1),
    animation,
    dirty = true,
    selected
  const routes = new T.Group()
  scene.add(routes)
  // Approximate structures follow the mapped lift alignment.
  function buildLift(f) {
    const cabin = f.kind === 'gondola' || f.kind === 'cable_car'
    const parts = []
    for (let i = 0; i < f.lines.length; i += 6) {
      const [x, y, z, u, , w] = f.lines.slice(i, i + 6)
      const angle = Math.atan2(u - x, w - z)
      const box = (dy, width, h, depth, color) =>
        parts.push({ x, y: y + dy, z, angle, width, h, depth, color })
      if (i % 36 === 0) {
        box(-15, 1.3, 32, 1.3, 0x596373)
        box(0, 10, 1.4, 1.8, 0x374555)
      } else if (i % 18 === 6 && (cabin || f.kind === 'chair_lift')) {
        box(-2, 0.4, 4, 0.4, 0x263344)
        box(-4, 5, 1.2, 2.7, 0xcc3c34)
        if (cabin) box(-6, 4.8, 3, 2.5, 0x233d57)
      }
    }
    const mesh = new T.InstancedMesh(liftGeo, liftMat, parts.length)
    parts.forEach(({ x, y, z, width, h, depth, angle, color }, i) => {
      dummy.position.set(x, y, z)
      dummy.rotation.y = angle
      dummy.scale.set(width, h, depth)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, new T.Color(color))
    })
    f.model = mesh
    scene.add(mesh)
  }
  const liftGeo = new T.BoxGeometry(),
    liftMat = new T.MeshBasicMaterial()
  for (const [index, f] of features.entries()) {
    if (f.cat === 'Slopes')
      f.profiles = profiles(f.paths, (x, z) => height(x, z) / relief, relief)
    f.index = index
    f.lines = []
    const aerial =
      f.cat === 'Lifts' && !['funicular', 'magic_carpet'].includes(f.kind)
    const offset = aerial ? 28 : 14
    let longest = 0
    f.length = 0
    for (const path of f.paths) {
      let length = 0
      const pts = [point(path[0], offset)]
      for (let i = 1; i < path.length; i++) {
        const [x, z] = path[i - 1],
          [u, w] = path[i]
        const len = Math.hypot(u - x, w - z)
        const n = Math.ceil(len / 24)
        length += len
        for (let j = 1; j <= n; j++) {
          const next = point(
            [x + ((u - x) * j) / n, z + ((w - z) * j) / n],
            offset,
          )
          f.lines.push(...pts.at(-1).toArray(), ...next.toArray())
          pts.push(next)
        }
      }
      f.length += length
      if (!f.anchor || length > longest) {
        longest = length
        f.anchor = pts[Math.floor(pts.length / 2)]
      }
    }
    if (aerial && f.lines.length) buildLift(f)
    f.elevation = Math.round((f.anchor.y - offset) / relief + 370)
    f.zone =
      f.anchor.x < -4200
        ? 'Duved'
        : f.anchor.x < -1750
          ? 'Tegefjäll'
          : f.anchor.x > 3800
            ? 'Björnen'
            : f.anchor.z < -950
              ? 'Högzon'
              : 'Åre by'
    if (f.cat === 'Lifts')
      f.zone = { H: 'Högzon', Å: 'Åre by', B: 'Björnen' }[f.ref[0]] || f.zone
  }
  const source = {
    height: (x, z) => height(x, z) / relief,
    trees,
    buildings,
    horizon: horizonMesh,
    surface,
    relief,
  }
  const itinerary = makeRoute(features, source.height)
  const tourLine = { positions: [], ids: [] }
  for (const s of itinerary.sections) {
    const pts = s.line.filter((p, i) => i % 5 === 0 || i === s.line.length - 1)
    for (let i = 1; i < pts.length; i++) {
      for (const p of [pts[i - 1], pts[i]])
        tourLine.positions.push(p.x, height(p.x, p.z) + 18, p.z)
      tourLine.ids.push(home.index)
    }
  }
  function update(filter, chosen, opts, branch = 0) {
    selected = chosen
    forest.visible = opts.trees
    houses.visible = opts.buildings
    for (const obj of routes.children) {
      obj.geometry.dispose()
      obj.material.dispose()
    }
    routes.clear()
    const batches = {}
    for (const f of features) {
      f.visible = filter(f) || f === chosen
      if (f.model) f.model.visible = f.visible
      if (!f.visible || !f.lines.length) continue
      if (f === chosen && f.profiles?.length) {
        f.profiles.forEach(({ samples }, j) => {
          const batch = (batches[j === branch ? 'active' : 'alternate'] ??= {
            positions: [],
            ids: [],
            colors: [],
          })
          for (let i = 1; i < samples.length; i++) {
            for (const s of [samples[i - 1], samples[i]]) {
              batch.positions.push(...s.point.toArray())
              batch.colors.push(...s.color.toArray())
            }
            batch.ids.push(f.index)
          }
        })
        continue
      }
      const key =
        f === chosen
          ? 'active'
          : f.cat === 'Lifts'
            ? 'lift'
            : f.cat === 'Trails'
              ? 'trail'
              : f.level
      const batch = (batches[key] ??= { positions: [], ids: [] })
      batch.positions.push(...f.lines)
      for (let i = 0; i < f.lines.length; i += 6) batch.ids.push(f.index)
    }
    if (chosen === home) batches.active = tourLine
    for (const [key, batch] of Object.entries(batches)) {
      const active = key === 'active',
        lift = key === 'lift',
        trail = key === 'trail'
      const geometry = new LineSegmentsGeometry().setPositions(batch.positions)
      if (batch.colors) geometry.setColors(batch.colors)
      const width = batch.colors
        ? active
          ? 8
          : 4
        : active
          ? 6
          : lift
            ? 2.3
            : trail
              ? 2
              : 3.3
      const material = new LineMaterial({
        vertexColors: !!batch.colors,
        color: batch.colors
          ? '#ffffff'
          : active
            ? '#ffac12'
            : lift
              ? '#182438'
              : trail
                ? '#924eb6'
                : colors[key],
        linewidth: width,
        dashed: trail,
        dashSize: 22,
        gapSize: 13,
        transparent: !!chosen,
        depthTest: !(batch.colors && active),
        opacity: chosen && !active ? (batch.colors ? 0.8 : 0.32) : 1,
        depthWrite: false,
        alphaToCoverage: false,
      })
      if (batch.colors && active) {
        const edge = new LineSegments2(
          geometry.clone(),
          new LineMaterial({
            color: '#ffffff',
            transparent: true,
            opacity: 0.93,
            depthTest: false,
            depthWrite: false,
            linewidth: width + 3,
          }),
        )
        edge.renderOrder = 9
        edge.raycast = () => {}
        edge.userData = { width: width + 3 }
        routes.add(edge)
      }
      const line = new LineSegments2(geometry, material)
      if (trail) line.computeLineDistances()
      line.userData = { ids: batch.ids, width }
      line.renderOrder = active ? 10 : lift ? 3 : 2
      routes.add(line)
    }
    dirty = true
  }
  function fly(dest, instant = false) {
    if (instant || dest.every((n, i) => state[i] === n)) {
      state = dest
      animation = null
    } else {
      const from = state.slice()
      from[3] =
        dest[3] +
        Math.atan2(Math.sin(from[3] - dest[3]), Math.cos(from[3] - dest[3]))
      animation = { from, dest, start: performance.now() }
    }
    dirty = true
  }
  function profileSpace() {
    const mobile = innerWidth <= 710
    const left = mobile ? 18 : 390,
      right = mobile ? 55 : 94,
      top = mobile ? 120 : 155,
      bottom = mobile ? innerHeight * 0.47 + 15 : 58
    return { left, right, top, bottom }
  }
  function focus(f, branch = 0) {
    if (f.profiles?.length) {
      const samples = f.profiles[branch].samples
      const center = new T.Box3()
        .setFromPoints(samples.map((s) => s.point))
        .getCenter(v())
      center.y = height(center.x, center.z)
      const { left, right, top, bottom } = profileSpace()
      const pitch = 1.07
      const scale = innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360))
      let distance = 420
      for (const { point } of samples) {
        const p = point
          .clone()
          .sub(center)
          .applyAxisAngle(v(1, 0, 0), pitch)
        distance = Math.max(
          distance,
          p.z +
            scale *
              2.15 *
              Math.max(
                Math.abs(p.x) / Math.max(120, innerWidth - left - right),
                Math.abs(p.y) / Math.max(105, innerHeight - top - bottom),
              ),
        )
      }
      fly([center.x, center.z, distance, 0, pitch])
      return
    }
    const { x, z } = f.anchor
    fly([
      clamp(x, -9600, 9600),
      clamp(z, -6500, 6500),
      clamp(f.length * 1.35, 830, 5300),
      -0.18,
      0.66,
    ])
  }
  function preset(i, instant) {
    const dest = views[i].slice(1)
    if (innerWidth < 680) dest[2] *= 1.24
    fly(dest, instant)
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(innerWidth, innerHeight)
    dirty = true
  }
  window.addEventListener('resize', resize)
  resize()
  preset(0, true)
  const ray = new T.Raycaster()
  function project(pos) {
    const p = pos.clone().project(camera)
    if (p.z > 1 || p.z < 0 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1)
      return null
    return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
  }
  function occluded(pos) {
    const from = camera.position
    for (let t = 0.05; t < 0.994; t += 0.018) {
      if (
        height(from.x + (pos.x - from.x) * t, from.z + (pos.z - from.z) * t) >
        from.y + (pos.y - from.y) * t + 15
      )
        return true
    }
    return false
  }
  let rideFrame = null
  function frame(now) {
    if (rideFrame) {
      rideFrame(renderer, now)
      requestAnimationFrame(frame)
      return
    }
    if (animation) {
      const { from, dest, start } = animation
      const t = clamp((now - start) / 820, 0, 1)
      state = dest.map((a, i) => from[i] + (a - from[i]) * t * t * (3 - 2 * t))
      if (t === 1) animation = null
      dirty = true
    }
    if (dirty) {
      const [x, z, d, a, b] = state
      const y = height(x, z)
      if (selected?.profiles?.length) {
        const { left, right, top, bottom } = profileSpace()
        camera.setViewOffset(
          innerWidth,
          innerHeight,
          (right - left) / 2,
          (bottom - top) / 2,
          innerWidth,
          innerHeight,
        )
      } else if (camera.view?.enabled) camera.clearViewOffset()
      camera.position.set(
        x + Math.sin(a) * Math.cos(b) * d,
        y + Math.sin(b) * d,
        z + Math.cos(a) * Math.cos(b) * d,
      )
      camera.position.y = Math.max(
        camera.position.y,
        height(camera.position.x, camera.position.z) + 110,
      )
      camera.lookAt(x, y, z)
      camera.updateMatrixWorld()
      scene.fog.near = d * 0.76
      scene.fog.far = d + 15700
      for (const tile of forest.children)
        tile.visible =
          tile.boundingSphere.center.distanceTo(camera.position) <
          Math.min(4900, d + 1350)
      for (const line of routes.children)
        line.material.linewidth =
          line.userData.width * clamp(5800 / d, 0.65, 1.32)
      renderer.render(scene, camera)
      onFrame({ state, features, project, point, occluded, selected })
      dirty = false
    }
    requestAnimationFrame(frame)
  }
  const pointers = new Map()
  let moved = 0
  function zoom(factor) {
    animation = null
    state[2] = clamp(state[2] * factor, 170, 15500)
    dirty = true
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(clamp(e.deltaY * 0.0015, -0.4, 0.4)))
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
    moved = pointers.size > 1 ? 10 : 0
  }
  canvas.onpointermove = (e) => {
    const last = pointers.get(e.pointerId)
    if (!last) return
    animation = null
    const dx = e.clientX - last.clientX,
      dy = e.clientY - last.clientY
    moved += Math.abs(dx) + Math.abs(dy)
    pointers.set(e.pointerId, e)
    if (pointers.size === 2) {
      const other = [...pointers.values()].find((p) => p !== e)
      const dist = (p) =>
        Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY)
      zoom(dist(last) / Math.max(1, dist(e)))
      state[3] +=
        Math.atan2(e.clientY - other.clientY, e.clientX - other.clientX) -
        Math.atan2(last.clientY - other.clientY, last.clientX - other.clientX)
    } else if (e.buttons === 2 || e.shiftKey) {
      state[3] -= dx * 0.006
      state[4] = clamp(state[4] + dy * 0.005, 0.13, 1.569)
    } else {
      const a = state[3],
        s = (state[2] * 0.7) / innerHeight,
        t = dy / Math.sin(state[4])
      state[0] = clamp(
        state[0] - s * (dx * Math.cos(a) + t * Math.sin(a)),
        -9600,
        9600,
      )
      state[1] = clamp(
        state[1] - s * (t * Math.cos(a) - dx * Math.sin(a)),
        -6500,
        6500,
      )
    }
    dirty = true
  }
  canvas.onpointercancel = (e) => pointers.delete(e.pointerId)
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    if (moved > 5 || e.button !== 0) return
    ray.setFromCamera(
      new T.Vector2(
        (e.clientX / innerWidth) * 2 - 1,
        1 - (e.clientY / innerHeight) * 2,
      ),
      camera,
    )
    ray.params.Line2 = { threshold: 9 }
    const hits = ray.intersectObjects(routes.children)
    const hit =
      (selected?.profiles?.length &&
        hits.find((h) => h.object.renderOrder === 10)) ||
      hits.find((h) => !occluded(h.pointOnLine))
    pick(
      hit ? features[hit.object.userData.ids[hit.faceIndex]] : null,
      hit?.pointOnLine,
    )
  }
  requestAnimationFrame(frame)
  return {
    features,
    project,
    source,
    itinerary,
    overview: () =>
      fly([4210, 1890, Math.max(6600, 9150 / camera.aspect), 0, 0.97]),
    ride(callback) {
      animation = null
      rideFrame = callback
      renderer.shadowMap.enabled = !!callback
      renderer.shadowMap.type = T.PCFShadowMap
      dirty = true
    },
    update,
    focus,
    preset,
    zoom,
    north: () => fly([...state.slice(0, 3), 0, state[4]]),
    toggle: () => fly([...state.slice(0, 4), state[4] > 1.54 ? 0.42 : 1.569]),
  }
}
