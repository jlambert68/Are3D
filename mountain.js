import * as T from 'three'
import { randomSequence, texture, winterSky, spruce } from './scenery'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// A single continuous mesh shares edges across all resolutions. Snap rings to
// the parent grid to keep features stationary when the camera moves.
function axis(center, extent, step) {
  const coords = []
  for (let i = -extent; i <= extent; i += step) {
    const range = Math.abs(i - center)
    if (
      i % 128 === 0 ||
      (range < 6144 && i % 64 === 0) ||
      (range < 3072 && i % 32 === 0) ||
      (range < 1536 && i % 16 === 0) ||
      (range < 768 && i % 8 === 0) ||
      (range < 384 && i % 4 === 0) ||
      range < 192
    )
      coords.push(i)
  }
  return coords
}

export function terrainGrid(height, x, z, step) {
  const xs = axis(x, 14336, step),
    zs = axis(z, 10240, step)
  // Build directly into typed buffers. A high-detail PlaneGeometry would
  // otherwise allocate millions of temporary JS numbers on every pan.
  const geo = new T.BufferGeometry()
  const count = xs.length * zs.length
  const position = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const uv = new T.BufferAttribute(new Float32Array(count * 2), 2)
  const indices = new Uint32Array(6 * (xs.length - 1) * (zs.length - 1))
  let cursor = 0
  for (let j = 1; j < zs.length; j++)
    for (let i = 1; i < xs.length; i++) {
      const d = j * xs.length + i,
        b = d - 1,
        c = d - xs.length,
        a = c - 1
      indices[cursor++] = a
      indices[cursor++] = b
      indices[cursor++] = c
      indices[cursor++] = b
      indices[cursor++] = d
      indices[cursor++] = c
    }
  geo.setIndex(new T.BufferAttribute(indices, 1))
  geo.setAttribute('position', position)
  geo.setAttribute('uv', uv)
  let k = 0
  for (const z of zs)
    for (const x of xs) {
      position.setXYZ(k, x, height(x, z), z)
      uv.setXY(k++, 0.5 + (x + 2) / 28672, 0.5 - (z + 2) / 20480)
    }
  geo.computeVertexNormals()
  return geo
}

// Render road widths and wheel tracks into a camera-local texture. Sampling it
// in the snow shader keeps the roads flush against the changing terrain mesh.
function roadLayer(streets) {
  const origin = new T.Vector2(100000, 100000)
  const map = texture(() => {}, 2048)
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  const ctx = map.image.getContext('2d')
  const paths = streets.map(([w, line]) => {
    const path = new Path2D()
    const bounds = new T.Box2()
    for (const [x, z] of line) {
      path.lineTo(x, z)
      bounds.expandByPoint(new T.Vector2(x, z))
    }
    return { path, bounds, width: [0, 3.8, 6, 9][w] }
  })
  function draw(x, z) {
    origin.set(x, z)
    ctx.setTransform(4, 0, 0, 4, 1024 - 4 * x, 1024 - 4 * z)
    ctx.clearRect(x - 256, z - 256, 512, 512)
    ctx.lineJoin = ctx.lineCap = 'round'
    const box = new T.Box2().setFromCenterAndSize(
      origin,
      new T.Vector2(536, 536),
    )
    const local = paths.filter((t) => box.intersectsBox(t.bounds))
    for (const [scale, color] of [
      [1.24, '#f1f5ff'],
      [1, '#949cac'],
      [0.76, '#606d7a'],
      [0.58, '#828996'],
      [0.29, '#626974'],
      [0.14, '#939aaa'],
    ]) {
      ctx.strokeStyle = color
      for (const { path, width } of local) {
        ctx.lineWidth = width * scale
        ctx.stroke(path)
      }
    }
    map.needsUpdate = true
  }
  return { map, origin, draw }
}

function snowMaterial(map, roads, detail, grid) {
  const mat = new T.MeshLambertMaterial({ map })
  const rand = randomSequence(713)
  const grain = texture((c, w, h) => {
    const data = c.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      const n = rand() * 255
      data.data.set([n, n, n, 255], i * 4)
    }
    c.putImageData(data, 0, 0)
  })
  grain.colorSpace = T.NoColorSpace
  mat.onBeforeCompile = (shader) => {
    if (detail) {
      shader.uniforms.bowl = { value: detail }
      shader.uniforms.extent = {
        value: new T.Vector4(
          grid.left - grid.step / 2,
          -grid.top + grid.step / 2,
          (grid.width - 1) * grid.step,
          (grid.rows - 1) * grid.step,
        ),
      }
      shader.fragmentShader =
        'uniform sampler2D bowl;uniform vec4 extent;\n' + shader.fragmentShader
    }
    shader.uniforms.grain = { value: grain }
    shader.uniforms.roadMap = { value: roads.map }
    shader.uniforms.centerXZ = { value: roads.origin }
    shader.vertexShader =
      'varying vec2 terrain;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n terrain=vec2(position.y,normal.y);',
      )
    shader.fragmentShader =
      'varying vec2 terrain;uniform sampler2D grain,roadMap;uniform vec2 centerXZ;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      #include <map_fragment>
      vec2 m = vMapUv * vec2(28672.,20480.);
      ${
        detail
          ? `
      vec2 local = (m-vec2(14338.,10238.)-extent.xy)/extent.zw+vec2(-.5,.5);
      float fade=1.-smoothstep(.47,.50,max(abs(local.x),abs(local.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(bowl,local+.5).rgb,fade);
      `
          : ''
      }
      float frost = texture2D(grain, m / 36.).r - .5;
      float drift = texture2D(grain, m / vec2(2200.,420.)).r - .5;
      float grit = texture2D(grain, m / 225.).r - .5;
      vec2 coord = (m - vec2(14338.,10238.) - centerXZ*vec2(1.,-1.))/512.;
      vec4 street = texture2D(roadMap, coord+.5);
      float mask = 1.-smoothstep(.35,.5,max(abs(coord.x),abs(coord.y)));
      diffuseColor.rgb = mix(diffuseColor.rgb, street.rgb, street.a*mask*.88);
      // Wind-scoured faces. Break up the baked rock boundary at several
      // scales, with finer streaks along the contour of the cliff.
      vec2 uvRock = vec2(m.x+.38*m.y, terrain.x*.85+m.y*.13);
      float ledge = texture2D(grain, uvRock/vec2(4600.,1200.)).r-.5;
      float fissure = texture2D(grain, uvRock/vec2(1050.,285.)).r-.5;
      float mineral = ledge*.52 + fissure*.32 + grit*.23;
      float alpine = smoothstep(480.,860.,terrain.x);
      float cliff = 1.-smoothstep(.72,.93,terrain.y);
      float vein = smoothstep(.49,.62,cliff*.62+mineral);
      vec3 stone = vec3(.115,.125,.148)*(.96+1.35*mineral);
      diffuseColor.rgb=mix(diffuseColor.rgb,stone,alpine*vein*.78);
      diffuseColor.rgb+=alpine*cliff*smoothstep(.15,.38,-mineral)*vec3(.24,.28,.31);
      ${
        detail
          ? `
      // Bedding planes and small snow deposits on limestone ledges.
      float layers = .64*terrain.x+.023*m.x+.015*m.y+grit*6.+drift*4.+ledge*10.;
      float bedding = sin(layers)*(.75+.42*ledge)+.22*sin(1.7*layers+fissure);
      float fineDetail = 1.-smoothstep(.85,3.14,fwidth(layers));
      float strata = smoothstep(.44,.9,bedding + fissure);
      float face = smoothstep(.26,.64,cliff+grit*.28);
      diffuseColor.rgb *= 1. + face*(fineDetail*(.21*strata-.08)+.33*ledge-.06);
      diffuseColor.rgb += face*fineDetail*vec3(.07,.08,.09)*smoothstep(.88,1.08,bedding+fissure*.36);
      `
          : ''
      }
      float dark = 1. - smoothstep(.055,.4,diffuseColor.g);
      diffuseColor.rgb *= 1. + (.31 + dark*.55) * (frost + drift*.4 + grit*.65);
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      // The winter mosaic already includes long-range relief and cast shade.
      // Keep that exposure while adding nearby shadows and ridge highlights.
      outgoingLight = mix(diffuseColor.rgb, outgoingLight * 1.04, .72);
      #include <opaque_fragment>
    `,
        )
  }
  return mat
}

export function mountain(scene, map, height, surface, streets, detail, grid) {
  const roads = roadLayer(streets)
  const sky = winterSky()
  const land = new T.Mesh(
    surface.geometry,
    snowMaterial(map, roads, detail, grid),
  )
  land.receiveShadow = true
  const sun = new T.DirectionalLight(0xffefd7, 2.7)
  const shadow = sun.shadow
  shadow.mapSize.set(2048, 2048)
  shadow.bias = -0.00038
  shadow.normalBias = 0.28
  Object.assign(shadow.camera, {
    left: -210,
    right: 210,
    top: 210,
    bottom: -210,
    near: 1,
    far: 1300,
  })
  shadow.camera.updateProjectionMatrix()
  scene.add(
    sky,
    land,
    sun,
    sun.target,
    new T.HemisphereLight(0xd0e5ff, 0xa0b2ca, 1.77),
  )
  let previous = ''
  return (camera, x, z, d) => {
    sky.position.copy(camera.position)
    sun.castShadow = d < 1100
    // Keep precision at distance without clipping nearby chair hardware.
    const near = T.MathUtils.clamp(d * 0.012, 1.2, 38)
    if (camera.near !== near) {
      camera.near = near
      camera.updateProjectionMatrix()
    }
    sun.target.position.set(x, height(x, z), z)
    sun.position.copy(sun.target.position).add(new T.Vector3(-480, 310, 195))
    const step = d < 440 ? 2 : d < 920 ? 4 : d < 1900 ? 8 : d < 3700 ? 16 : 32
    const snap = step * 32
    const cx = Math.round(x / snap) * snap,
      cz = Math.round(z / snap) * snap
    const key = [cx, cz, step].join(',')
    if (key !== previous) {
      if (land.geometry !== surface.geometry) land.geometry.dispose()
      land.geometry = terrainGrid(height, cx, cz, step)
      if (step <= 4) roads.draw(cx, cz)
      else roads.origin.set(100000, 100000)
      previous = key
    }
  }
}

export function woodland(trees, height, stride) {
  const forest = new T.Group()
  const { g, mat } = spruce()
  mat.alphaTest = 0.34
  mat.map.anisotropy = 1
  // One transform per tree. Both perpendicular textured planes share it.
  const crown = mergeGeometries([g, g.clone().rotateY(Math.PI / 2)])
  const matrix = new T.Matrix4(),
    size = new T.Vector3(),
    color = new T.Color()
  const tiles = new Map()
  for (let i = 0; i < trees.length; i += stride) {
    const col = Math.floor(trees[i] / 384),
      row = Math.floor(trees[i + 1] / 384)
    const key = col + row * 100
    if (!tiles.has(key)) {
      const x = col * 384 + 192,
        z = row * 384 + 192
      tiles.set(key, { indices: [], center: new T.Vector3(x, height(x, z), z) })
    }
    tiles.get(key).indices.push(i)
  }
  for (const [key, tile] of tiles) {
    const indices = Uint32Array.from(tile.indices)
    if (stride === 3) {
      const shuffle = randomSequence(143 + key)
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(shuffle() * (i + 1))
        const tmp = indices[i]
        indices[i] = indices[j]
        indices[j] = tmp
      }
    }
    tile.indices = indices
  }
  function plant(key, indices) {
    const mesh = new T.InstancedMesh(crown, mat, indices.length)
    // Stable per tile, even after eviction or a different approach direction.
    const rand = randomSequence(4371 + key)
    for (let i = 0; i < indices.length; i++) {
      const n = indices[i],
        x = trees[n],
        z = trees[n + 1],
        y = height(x, z)
      const h =
        stride === 3
          ? trees[n + 2] + 1.6
          : (9 + rand() * 15) * T.MathUtils.clamp(1.42 - y / 1000, 0.4, 1)
      const w = h * (0.41 + rand() * 0.23)
      matrix
        .makeRotationY(rand() * Math.PI)
        .scale(size.set(w, h, w))
        .setPosition(x, y - 1.6, z)
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color.setScalar(0.56 + rand() * 0.58))
    }
    mesh.computeBoundingSphere()
    mesh.castShadow = true
    forest.add(mesh)
    return mesh
  }
  const frustum = new T.Frustum()
  const sphere = new T.Sphere(new T.Vector3(), 390)
  forest.userData.move = (camera, d) => {
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    )
    const limit = Math.min(4100, d + 1450)
    for (const [key, tile] of tiles) {
      const range = tile.center.distanceTo(camera.position)
      // A wider eviction margin avoids rebuilding tiles during small pans.
      sphere.center.copy(tile.center)
      sphere.radius = tile.mesh ? 580 : 390
      if (
        !forest.visible ||
        range > limit + (tile.mesh ? 300 : 0) ||
        !frustum.intersectsSphere(sphere)
      ) {
        if (tile.mesh) {
          forest.remove(tile.mesh)
          tile.mesh.dispose()
          tile.mesh = null
        }
        continue
      }
      const mesh = (tile.mesh ??= plant(key, tile.indices))
      mesh.visible = range < limit
      if (stride === 3)
        mesh.count = Math.ceil(
          tile.indices.length * Math.min(1, (1350 / Math.max(1, range)) ** 2),
        )
    }
  }
  return forest
}
