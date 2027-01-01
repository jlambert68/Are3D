import { mountain, terrainGrid, woodland } from './mountain'
import { elevations, heightField } from './elevation'
import { village } from './village'
import { liftNetwork } from './lifts'
import * as T from 'three'
import { home, makeRoute } from './tour-route'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'

import { colors, profiles } from './gradient'
export { colors }
const routeStyles = {
  active: { width: 6, color: '#ffac12', order: 10 },
  lift: { width: 2.3, color: '#182438', order: 3 },
  trail: { width: 2, color: '#924eb6', order: 2 },
  offPiste: { width: 4.5, color: '#bb1469', order: 5 },
}
const routeTypes = { Lifts: 'lift', Trails: 'trail', OffPiste: 'offPiste' }
const clamp = (x, l, h) => Math.max(l, Math.min(h, x))
const v = (...p) => new T.Vector3(...p)
// The standalone file embeds assets by root key. On Pages the same files
// live under the Vite base path, including URLs assembled at runtime.
export const asset = (path) =>
  window.areAssets?.[path] ?? import.meta.env.BASE_URL + path.slice(1)

export async function makeMap(canvas, onFrame, pick, config, initialView) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8))
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 1, 1.2, 75000)
  const {
    views,
    relief,
    datum,
    bounds: [limitX, limitZ],
  } = config
  const path = (file) => asset(config.root + file)
  async function get(file) {
    const response = await fetch(path(file))
    if (!response.ok) throw Error('Could not load ' + file)
    return response
  }
  const buffer = (file) => get(file).then((r) => r.arrayBuffer())
  const json = (file) => get(file).then((r) => r.json())
  const image = async (file) => {
    const texture = await new T.TextureLoader().loadAsync(path(file))
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 4
    return texture
  }
  const [outer, dem, texture, trees, data, fine, structures, detail, skyline] =
    await Promise.all([
      buffer('outer.bin').then((a) => new Uint16Array(a)),
      buffer('heights.bin').then((a) => new Uint16Array(a)),
      image('winter.jpg'),
      buffer('trees.bin').then((a) => new Int16Array(a)),
      json(config.features),
      buffer('relief.bin').then((bytes) => elevations(bytes, config.fine)),
      config.buildings && json(config.buildings),
      config.detail && image(config.detail),
      config.skyline && image(config.skyline),
    ])
  const { features, streets, pylons } = data
  const { buildings, footprints } = structures || data
  if (config.tour) features.unshift(home)
  const height = heightField(dem, fine, config)
  const point = ([x, z], extra = 0) => v(x, height(x, z) + extra, z)
  scene.fog = new T.Fog(0xbcd6f2, 3400, 13400)
  const mat = new T.MeshBasicMaterial({ map: texture })
  const surface = new T.Mesh(terrainGrid(height, 0, 0, 32), mat)
  const moveTerrain = mountain(
    scene,
    texture,
    height,
    surface,
    streets,
    detail,
    config.fine,
  )
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  // Lower-resolution Copernicus surface for the surrounding mountains.
  const stride = config.horizonStride,
    cols = 672 / stride + 1,
    rows = 640 / stride + 1
  const horizon = new T.PlaneGeometry(86016, 81920, cols - 1, rows - 1).rotateX(
    -Math.PI / 2,
  )
  const hp = horizon.attributes.position
  const ridges = [],
    indices = []
  for (let i = 0; i < hp.count; i++) {
    const sample = Math.floor(i / cols) * 673 * stride + (i % cols) * stride
    const h = outer[sample]
    hp.setY(i, (h - datum) * relief - 45)
    if (!skyline) {
      const l = clamp(0.32 + ((outer[sample + 1] || h) - h) * 0.006, 0, 1)
      const shade = clamp(
        0.22 + 0.55 * l + (h - datum - 270) * 0.0006 + 0.08 * Math.sin(i * 42),
        0.1,
        1,
      )
      ridges.push(shade * 0.79, shade * 0.9, shade)
    }
    if (
      i % cols !== cols - 1 &&
      i < cols * (rows - 1) &&
      (Math.abs(hp.getX(i) + 64) > 14100 || Math.abs(hp.getZ(i) + 64) > 10000)
    ) {
      indices.push(i, i + cols, i + 1, i + 1, i + cols, i + cols + 1)
    }
  }
  horizon.setIndex(indices)
  if (!skyline)
    horizon.setAttribute('color', new T.Float32BufferAttribute(ridges, 3))
  const horizonMesh = new T.Mesh(
    horizon,
    new T.MeshBasicMaterial(
      skyline ? { map: skyline } : { vertexColors: true },
    ),
  )
  scene.add(horizonMesh)
  const houses = village({ buildings, footprints }, height)
  const forest = woodland(trees, height, config.treeStride)
  const lifts = liftNetwork(scene, height, pylons)
  scene.add(houses, forest)
  let state = views[0].slice(1),
    animation,
    dirty = true,
    selected
  const routes = new T.Group()
  scene.add(routes)
  for (const [index, f] of features.entries()) {
    if (f.cat === 'Slopes' || f.cat === 'OffPiste')
      f.profiles = profiles(
        f.paths,
        (x, z) => height(x, z) / relief,
        relief,
        datum,
      )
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
    if (f.cat === 'Lifts' && f.lines.length) lifts.add(f)
    f.elevation = Math.round((f.anchor.y - offset) / relief + datum)
    f.zone ??= config.zone(f)
  }
  const source = {
    height: (x, z) => height(x, z) / relief,
    trees,
    buildings,
    footprints,
    horizon: horizonMesh,
    surface,
    relief,
  }
  const itinerary = config.tour ? makeRoute(features, source.height) : null
  const tourLine = { positions: [], ids: [] }
  for (const s of itinerary?.sections ?? []) {
    const pts = s.line.filter((p, i) => i % 5 === 0 || i === s.line.length - 1)
    for (let i = 1; i < pts.length; i++) {
      for (const p of [pts[i - 1], pts[i]])
        tourLine.positions.push(p.x, height(p.x, p.z) + 18, p.z)
      tourLine.ids.push(home.index)
    }
  }
  let offPisteList = false
  function update(filter, chosen, opts, branch = 0) {
    routes.visible = !opts.scenic
    offPisteList = opts.offPisteList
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
      const key = f === chosen ? 'active' : (routeTypes[f.cat] ?? f.level)
      const batch = (batches[key] ??= { positions: [], ids: [] })
      batch.positions.push(...f.lines)
      for (let i = 0; i < f.lines.length; i += 6) batch.ids.push(f.index)
    }
    if (chosen === home) batches.active = tourLine
    for (const [key, batch] of Object.entries(batches)) {
      const active = key === 'active'
      const offPiste =
        key === 'offPiste' || (!!batch.colors && chosen?.cat === 'OffPiste')
      const dashed = key === 'trail' || offPiste
      const style = routeStyles[key]
      const geometry = new LineSegmentsGeometry().setPositions(batch.positions)
      if (batch.colors) geometry.setColors(batch.colors)
      const width = batch.colors ? (active ? 8 : 4) : (style?.width ?? 3.3)
      const material = new LineMaterial({
        vertexColors: !!batch.colors,
        color: batch.colors ? '#ffffff' : (style?.color ?? colors[key]),
        linewidth: width,
        dashed,
        dashSize: 22,
        gapSize: 13,
        transparent: !!chosen || offPiste,
        depthTest: !(batch.colors && active),
        opacity: chosen && !active ? (batch.colors ? 0.8 : 0.32) : 1,
        depthWrite: false,
        alphaToCoverage: false,
      })
      if ((batch.colors && active) || offPiste) {
        const edge = new LineSegments2(
          geometry.clone(),
          new LineMaterial({
            color: '#ffffff',
            transparent: true,
            opacity: chosen && !active ? 0.32 : 0.93,
            depthTest: !active,
            dashed: offPiste,
            depthWrite: false,
            linewidth: width + 3,
          }),
        )
        edge.renderOrder = active ? 9 : 4
        if (offPiste) edge.computeLineDistances()
        edge.raycast = () => {}
        edge.userData = { width: width + 3, offPiste }
        routes.add(edge)
      }
      const line = new LineSegments2(geometry, material)
      if (dashed) line.computeLineDistances()
      line.userData = { ids: batch.ids, width, offPiste }
      line.renderOrder = style?.order ?? 2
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
      bottom = mobile ? innerHeight * 0.47 + 15 : offPisteList ? 130 : 58
    return { left, right, top, bottom }
  }
  function fitSamples(samples, pitch) {
    const center = new T.Box3()
      .setFromPoints(samples.map((s) => s.point))
      .getCenter(v())
    center.y = height(center.x, center.z)
    const { left, right, top, bottom } = profileSpace()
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
  }
  function fitRoutes(features) {
    fitSamples(
      features.flatMap((f) => f.profiles.flatMap((p) => p.samples)),
      1.44,
    )
  }
  function focus(f, branch = 0) {
    if (f.profiles?.length)
      return fitSamples(
        f.profiles[branch].samples,
        f.cat === 'OffPiste' ? 1.32 : 1.07,
      )
    const { x, z } = f.anchor
    fly([
      clamp(x, -limitX, limitX),
      clamp(z, -limitZ, limitZ),
      clamp(f.length * 1.35, f.cat === 'Dining' ? 310 : 830, 5300),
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
  preset(initialView, true)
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
    if (pair?.pending) applyPair()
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
      if (selected?.profiles?.length || offPisteList) {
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
        height(camera.position.x, camera.position.z) + Math.min(110, d * 0.14),
      )
      camera.lookAt(x, y + Math.max(0, 1 - d / 260) * 6, z)
      moveTerrain(camera, x, z, d)
      lifts.move(camera.position, d)
      houses.userData.move(camera.position)
      camera.updateMatrixWorld()
      scene.fog.near = d * 0.76
      scene.fog.far = d + config.visibility
      for (const tile of forest.children) {
        const range = tile.boundingSphere.center.distanceTo(camera.position)
        tile.visible = range < Math.min(4100, d + 1450)
        if (tile.visible && config.treeStride === 3) {
          const density = Math.min(1, (1350 / Math.max(1, range)) ** 2)
          tile.count = 2 * Math.ceil((tile.instanceMatrix.count * density) / 2)
        }
      }
      for (const line of routes.children) {
        // Keep the gaps visible at both overview and close-up scale.
        if (line.userData.offPiste) {
          const unit = (d * 0.71) / innerHeight
          line.material.dashSize = unit * 13
          line.material.gapSize = unit * 6
        }
        line.material.linewidth =
          line.userData.width * clamp(5800 / d, 0.65, 1.32)
      }
      renderer.render(scene, camera)
      onFrame({ state, features, project, point, occluded, selected })
      dirty = false
    }
    requestAnimationFrame(frame)
  }
  const pointers = new Map()
  let moved = 0,
    pair
  function tilt(delta) {
    state[4] = clamp(state[4] + delta, 0.13, 1.569)
    dirty = true
  }
  function resetPair() {
    pair = null
    if (pointers.size !== 2) return
    const [a, b] = pointers.values()
    pair = { a, b, mode: null, pending: false }
    animation = null
  }
  // Pointer events arrive one finger at a time. Compare both positions once
  // per frame, so parallel motion does not briefly look like a pinch or twist.
  function applyPair() {
    pair.pending = false
    const [a, b] = pointers.values()
    const { a: prevA, b: prevB } = pair
    const dyA = a.clientY - prevA.clientY,
      dyB = b.clientY - prevB.clientY
    const dy = (dyA + dyB) / 2
    const x = b.clientX - a.clientX,
      y = b.clientY - a.clientY
    const startX = prevB.clientX - prevA.clientX,
      startY = prevB.clientY - prevA.clientY
    if (!pair.mode) {
      const dx = (a.clientX - prevA.clientX + b.clientX - prevB.clientX) / 2
      const spread = Math.hypot(x - startX, y - startY)
      // Lock the gesture until a finger lifts. Ignore small placement jitter.
      if (
        dyA * dyB > 0 &&
        Math.abs(dy) > Math.max(5, Math.abs(dx), spread * 0.75)
      )
        pair.mode = 'tilt'
      else if (spread > 8) pair.mode = 'transform'
      else return
    }
    if (pair.mode === 'tilt') {
      tilt((dy * 3.8) / clamp(innerHeight, 500, 950))
    } else {
      zoom(
        Math.max(1, Math.hypot(startX, startY)) / Math.max(1, Math.hypot(x, y)),
      )
      state[3] += Math.atan2(startX * y - startY * x, startX * x + startY * y)
    }
    pair.a = a
    pair.b = b
  }
  function zoom(factor) {
    animation = null
    state[2] = clamp(
      state[2] * factor,
      34,
      Math.max(state[2], config.maxDistance),
    )
    dirty = true
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(clamp(e.deltaY * 0.0015, -0.4, 0.4)))
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  const labels = document.getElementById('labels')
  function pointerDown(e) {
    if (e.currentTarget === labels && e.pointerType !== 'touch') return
    pointers.set(e.pointerId, e)
    moved = pointers.size > 1 ? 10 : 0
    // Keep a single tap on a label native. Once a second finger lands,
    // route both touches to the terrain, including touches over map pins.
    if (pointers.size > 1 || e.currentTarget === canvas)
      for (const id of pointers.keys()) canvas.setPointerCapture(id)
    resetPair()
  }
  canvas.onpointerdown = labels.onpointerdown = pointerDown
  canvas.onpointermove = (e) => {
    const last = pointers.get(e.pointerId)
    if (!last) return
    animation = null
    const dx = e.clientX - last.clientX,
      dy = e.clientY - last.clientY
    moved += Math.abs(dx) + Math.abs(dy)
    pointers.set(e.pointerId, e)
    if (pointers.size > 2) return
    if (pair) {
      pair.pending = true
      return
    } else if (e.buttons === 2 || e.shiftKey) {
      state[3] -= dx * 0.006
      tilt(dy * 0.005)
    } else {
      const a = state[3],
        s = (state[2] * 0.7) / innerHeight,
        t = dy / Math.sin(state[4])
      state[0] = clamp(
        state[0] - s * (dx * Math.cos(a) + t * Math.sin(a)),
        -limitX,
        limitX,
      )
      state[1] = clamp(
        state[1] - s * (t * Math.cos(a) - dx * Math.sin(a)),
        -limitZ,
        limitZ,
      )
    }
    dirty = true
  }
  function removePointer(e) {
    if (!pointers.has(e.pointerId)) return false
    if (pair?.pending) applyPair()
    pointers.delete(e.pointerId)
    resetPair()
    return true
  }
  canvas.onpointercancel = canvas.onlostpointercapture = removePointer
  labels.onpointercancel = labels.onpointerup = removePointer
  canvas.onpointerup = (e) => {
    if (!removePointer(e)) return
    if (!routes.visible || moved > 5 || e.button !== 0) return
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
      dirty = true
    },
    update,
    focus,
    fitRoutes,
    preset,
    zoom,
    north: () => fly([...state.slice(0, 3), 0, state[4]]),
    toggle: () => fly([...state.slice(0, 4), state[4] > 1.54 ? 0.42 : 1.569]),
  }
}
