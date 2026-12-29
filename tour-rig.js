import * as T from 'three'
import { texture } from './tour-land'
const vec = (...a) => new T.Vector3(...a)
const PI = Math.PI
export function makeRig() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(82, 1, 0.02, 6)
  const sun = new T.DirectionalLight(0xfff3de, 2.1)
  sun.position.set(-2, 3, 2)
  scene.add(sun, new T.HemisphereLight(0xdce9ff, 0xa0b1c9, 1.67))
  const group = () => {
    const g = new T.Group()
    scene.add(g)
    return g
  }
  const legs = group(),
    hands = group(),
    bar = group(),
    windowFrame = group(),
    tow = group()
  function add(parent, geo, color, x, y, z) {
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color, roughness: 0.52 }),
    )
    parent.add(mesh)
    mesh.position.set(x, y, z)
    return mesh
  }
  function rod(parent, a, b, r, c) {
    const p = vec(...a),
      q = vec(...b),
      m = p.clone().lerp(q, 0.5)
    const o = add(
      parent,
      new T.CylinderGeometry(r, r, p.distanceTo(q), 14),
      c,
      m.x,
      m.y,
      m.z,
    )
    o.quaternion.setFromUnitVectors(vec(0, 1, 0), q.sub(p).normalize())
  }
  const dark = 0x172232,
    metal = 0xa0afbb,
    red = 0xff4a20
  const graphic = texture((c) => {
    c.fillStyle = '#122137'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#ff471c'
    c.fillRect(0, 0, 512, 60)
    for (const y of [78, 107, 136]) {
      c.beginPath()
      c.moveTo(0, y)
      c.lineTo(256, y - 18)
      c.lineTo(512, y)
      c.lineTo(512, y + 9)
      c.lineTo(256, y - 8)
      c.lineTo(0, y + 9)
      c.fillStyle = '#ffffff'
      c.fill()
    }
    c.fillStyle = '#fc5a1d'
    c.fillRect(220, 176, 72, 270)
  })
  const skis = []
  for (const s of [-1, 1]) {
    const ski = new T.Group()
    skis.push(ski)
    legs.add(ski)
    const g = new T.PlaneGeometry(1, 1, 8, 36)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) * 2,
        t = pos.getY(i) + 0.5
      const w = 0.063 + 0.018 * t - 0.076 * Math.pow(t, 22)
      pos.setXYZ(
        i,
        x * w,
        0.13 * Math.pow(t, 8) + 0.004 * (1 - x * x),
        -0.2 - 1.36 * t,
      )
    }
    g.computeVertexNormals()
    const top = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        map: graphic,
        side: T.DoubleSide,
        roughness: 0.28,
      }),
    )
    ski.add(top)
    const edge = add(ski, g, 0x596a7d, 0, -0.013, 0)
    edge.scale.x = 1.09
    edge.material.side = T.DoubleSide
    const glove = new T.Group()
    hands.add(glove)
    glove.position.set(0.66 * s, -0.43, -0.68)
    const oval = (x, y, z, w, h, d, c) => {
      const a = add(glove, new T.SphereGeometry(1, 18, 14), c, x, y, z)
      a.scale.set(w, h, d)
    }
    oval(0.05 * s, -0.06, 0.12, 0.112, 0.12, 0.19, red)
    oval(0.018 * s, -0.02, 0.068, 0.106, 0.094, 0.122, 0x29394d)
    oval(0, 0, 0, 0.088, 0.09, 0.11, dark)
    for (let j = 0; j < 4; j++)
      oval(
        -0.008 * s,
        0.056 - j * 0.034,
        -0.064,
        0.076,
        0.026,
        0.057,
        j === 0 ? 0x3e5164 : 0x253346,
      )
    oval(-0.063 * s, 0.018, 0, 0.044, 0.043, 0.081, 0x18202d)
    rod(glove, [0, 0.085, 0], [0.21 * s, -0.79, 0.12], 0.013, metal)
    rod(glove, [0, 0.12, 0], [0.04 * s, -0.12, 0], 0.024, dark)
    rod(bar, [0.62 * s, -0.44, -0.68], [0.62 * s, 0.83, -0.25], 0.024, metal)
    rod(
      windowFrame,
      [0.82 * s, -0.68, -0.91],
      [0.82 * s, 1.2, -0.91],
      0.044,
      0x723525,
    )
  }
  rod(bar, [-1.4, -0.44, -0.68], [1.4, -0.44, -0.68], 0.036, metal)
  rod(bar, [-0.3, -0.44, -0.68], [0.3, -0.44, -0.68], 0.047, dark)
  rod(tow, [0.25, -0.53, -0.42], [0.34, 1.6, -1.1], 0.017, 0x343a42)
  rod(tow, [0.25, -0.54, -0.42], [0.27, -0.28, -0.5], 0.024, red)
  add(windowFrame, new T.BoxGeometry(4, 0.22, 0.28), 0x823c2c, 0, -0.71, -0.9)
  add(windowFrame, new T.BoxGeometry(4, 0.035, 0.28), 0xd1a270, 0, -0.59, -0.9)
  rod(windowFrame, [-2, 0.69, -0.91], [2, 0.69, -0.91], 0.042, 0x492b20)
  function draw(renderer, aspect, type, phase, turn) {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    legs.visible = type === 'ski' || type === 'tow' || type === 'chair'
    hands.visible = type === 'ski'
    bar.visible = type === 'chair'
    tow.visible = type === 'tow'
    windowFrame.visible = type === 'rail'
    legs.position.y = type === 'chair' ? -0.94 : -1.11
    legs.rotation.z = -turn * 0.07
    legs.rotation.y = turn * 0.093
    hands.position.y = 0.018 * Math.sin(phase * 3)
    hands.rotation.z = turn * 0.09
    hands.scale.x = Math.min(1, aspect * 0.67)
    skis.forEach((ski, i) => {
      const s = i === 0 ? -1 : 1
      ski.position.x = s * (type === 'chair' ? 0.21 : 0.159)
      ski.position.y = 0.016 * Math.sin(phase * 4 + i)
      ski.rotation.y = s * 0.015 + 0.012 * Math.sin(phase)
      ski.rotation.x = type === 'chair' ? 0.06 + 0.05 * Math.sin(phase + i) : 0
    })
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(scene, camera)
    renderer.autoClear = true
  }
  return draw
}
