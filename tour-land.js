import * as T from 'three'
import { clamp, smooth } from './tour-route'
const { sin, cos, PI } = Math
export function texture(draw, w = 512, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function snow() {
  const rand = randomSequence(771)
  const map = texture((ctx, w, h) => {
    const data = ctx.createImageData(w, h)
    for (let j = 0; j < w * h; j++) {
      const x = j % w,
        y = Math.floor(j / w)
      const light =
        222 +
        rand() * 28 +
        3 * sin(x * 0.245 + 0.4 * sin(y * 0.025)) +
        2 * cos(y * 0.074 + x * 0.024)
      data.data.set([light, light + 3, light + 8, 255], j * 4)
    }
    ctx.putImageData(data, 0, 0)
    for (let i = 0; i < 64; i++) {
      const x = rand() * w,
        y = rand() * h
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + rand() * 28, y + 95, x + rand() * 56, y + 195)
      ctx.strokeStyle = 'rgba(78,116,169,.14)'
      ctx.lineWidth = 1 + rand() * 2
      ctx.stroke()
    }
  }, 1024)
  return new T.MeshLambertMaterial({ map, vertexColors: true })
}
export function landscape(world, route, source) {
  const { surface, horizon, relief, height } = source
  const mountains = surface.clone()
  mountains.scale.y = 1 / relief
  mountains.position.y = -10
  const distant = horizon.clone()
  distant.scale.y = 1 / relief
  world.add(mountains, distant)
  const mat = snow(),
    tiles = []
  // Build a two-metre snow surface around the route. Interpolate the piste
  // cross-section into the DEM, including banked edges and a soft outer blend.
  const N = 64,
    span = N * 2,
    lookup = new Map()
  const width = (s) =>
    s.i === 0
      ? 2.7
      : s.type === 'rail'
        ? 4.2
        : s.type === 'walk'
          ? 4
          : s.type === 'tow'
            ? 6
            : s.type === 'chair'
              ? 9
              : s.i === 1
                ? 8
                : 13
  for (const s of route.sections)
    for (let i = 0; i < s.line.length; i++) {
      const p = s.line[i],
        entry = {
          p,
          s,
          width: width(s),
          d: s.start + (s.length * i) / (s.line.length - 1),
        }
      const tx = Math.floor(p.x / span),
        tz = Math.floor(p.z / span)
      for (let a = tx - 1; a <= tx + 1; a++)
        for (let b = tz - 1; b <= tz + 1; b++) {
          const key = a * 1000 + b
          if (!lookup.has(key)) lookup.set(key, { a, b, points: [] })
          lookup.get(key).points.push(entry)
        }
    }
  function nearest(x, z) {
    const tile = lookup.get(Math.floor(x / span) * 1000 + Math.floor(z / span))
    let dist = Infinity,
      near
    if (tile)
      for (const e of tile.points) {
        const d = (x - e.p.x) ** 2 + (z - e.p.z) ** 2
        if (d < dist) {
          near = e
          dist = d
        }
      }
    return { dist: Math.sqrt(dist), near }
  }
  function field(x, z) {
    const { dist, near } = nearest(x, z)
    const base = height(x, z)
    if (!near) return base
    // Project onto the local tangent so that rails and tracks stay smooth
    // between the discrete route samples.
    const s = near.s
    const i = Math.round(((near.d - s.start) / s.length) * (s.line.length - 1))
    const a = s.line[Math.max(0, i - 1)],
      b = s.line[Math.min(i + 1, s.line.length - 1)]
    const dx = b.x - a.x,
      dz = b.z - a.z
    const t = clamp(
      ((x - near.p.x) * dx + (z - near.p.z) * dz) / (dx * dx + dz * dz || 1),
      -0.48,
      0.48,
    )
    const elevation = near.p.y + (b.y - a.y) * t
    const side = dist - near.width
    const blend = smooth((side + 1) / 15)
    return (
      T.MathUtils.lerp(elevation, base, blend) +
      smooth((side + 0.5) / 2) * (1 - blend) * (0.36 + 0.09 * sin(x * 2 + z)) -
      0.018
    )
  }
  for (const { a, b } of lookup.values()) {
    const x0 = a * span,
      z0 = b * span
    if (nearest(x0 + 64, z0 + 64).dist > 191) continue
    const geo = new T.PlaneGeometry(span, span, N, N).rotateX(-PI / 2)
    const { position, uv } = geo.attributes,
      colors = []
    for (let i = 0; i < position.count; i++) {
      const x = x0 + 64 + position.getX(i),
        z = z0 + 64 + position.getZ(i)
      const { dist, near } = nearest(x, z)
      const w = near?.width || 8,
        edge = dist - w
      const wild = smooth(edge / 16)
      const y =
        field(x, z) +
        wild *
          (0.24 * sin(x * 0.31 + z * 0.27) +
            0.14 * sin(z * 0.58 + x * 0.8) +
            0.22 * sin(x * 0.64 - z * 0.17)) -
        smooth((dist - 72) / 35) * 28
      const l =
        1 -
        0.085 * wild * (1 + sin(z * 0.43 + x * 0.52)) -
        0.16 * Math.exp(-((edge * edge) / 1.8))
      colors.push(l * 0.96, l * 0.985, 1)
      position.setXYZ(i, x, y, z)
      uv.setXY(i, x / 18, z / 18)
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, mat)
    mesh.receiveShadow = true
    world.add(mesh)
    tiles.push({ mesh, x: x0 + 64, z: z0 + 64 })
  }
  const sky = winterSky()
  world.add(sky)
  const sun = new T.DirectionalLight(0xfff0d7, 2.4)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, {
    left: -68,
    right: 68,
    top: 68,
    bottom: -68,
    near: 1,
    far: 330,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.0002
  sun.shadow.normalBias = 0.07
  world.add(new T.HemisphereLight(0xd0e6ff, 0x93a4c2, 1.66), sun, sun.target)
  world.fog = new T.FogExp2(0xc5daf1, 0.00031)
  const previous = new T.Vector3()
  function move(p, look) {
    sky.position.copy(p)
    for (const t of tiles)
      t.mesh.visible = (p.x - t.x) ** 2 + (p.z - t.z) ** 2 < 550 ** 2
    if (previous.distanceTo(p) > 17) {
      previous.copy(p)
      sun.target.position.copy(p).addScaledVector(look, 25)
      sun.position.copy(sun.target.position).add(new T.Vector3(-108, 78, -60))
      sun.shadow.needsUpdate = true
    }
  }
  sun.shadow.autoUpdate = false
  return { move, nearest, field }
}

export function winterSky() {
  const sky = new T.Mesh(
    new T.SphereGeometry(29000, 40, 26),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 dir;
  float hash(vec2 p){return fract(sin(dot(mod(p,1000.),vec2(23.62,74.48)))*2357.5);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
  void main(){
   vec3 d=normalize(dir);float h=max(d.y,0.);
   vec3 col=mix(vec3(.76,.86,.97),vec3(.11,.38,.72),pow(min(1.,h*1.6),.54));
   vec2 p=d.xz/(h+.04)*vec2(1.3,3.8);
   float c=noise(p)*.5+noise(p*2.7)*.28+noise(p*5.2)*.14+noise(p*11.)*.08;
   col=mix(col,vec3(.99),smoothstep(.48,.79,c)*.65*smoothstep(.02,.18,h));
   float sun=max(0.,dot(d,normalize(vec3(-.72,.52,-.4))));
   col+=vec3(1.,.88,.64)*(.17*pow(sun,9.)+.52*pow(sun,200.)+pow(sun,2400.));
   gl_FragColor=vec4(col,1.);
  }`,
    }),
  )
  sky.renderOrder = -2
  return sky
}
