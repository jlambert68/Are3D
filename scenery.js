import * as T from 'three'
const { sin, cos } = Math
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
export function spruce() {
  const rand = randomSequence(1452)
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
      for (let j = 0; j < 71; j++) {
        const root = 902 - j * 12.35 + rand() * 15
        const spread = (root / 900) ** 0.87
        const side = j % 2 ? 1 : -1
        const reach = side * (11 + spread * (122 + 115 * rand()))
        const depth = 0.37 + rand() * 1.14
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
          const size = (0.36 + spread) * (0.34 + rand() * 0.97) * (1 - 0.41 * t)
          if (rand() > 0.28) {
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
            for (let t = 0; t < 6; t++) {
              const u = x + side * rand() * 13
              const tip = y + rand() * 12
              stroke(
                u,
                tip,
                u + side * size * 8,
                tip + size * rand() * 26,
                2 + rand() * 3,
                rand() > 0.42 ? '#abc0d3' : '#ecf5ff',
              )
            }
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
