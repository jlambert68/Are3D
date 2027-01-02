import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Matrix4, Scene, Vector3 } from 'three'
import { profiles, gradientColor } from './gradient.js'
import { flaine } from './flaine.js'
import { elevations, heightField } from './elevation.js'
import { liftNetwork } from './lifts.js'
const read = (file) => readFileSync('public/flaine/' + file)
const { features, pylons } = JSON.parse(read('features.json'))
const fine = await elevations(read('relief.bin'), flaine.fine)
const height = heightField(
  new Uint16Array(read('heights.bin').buffer),
  fine,
  flaine,
)
let parts = 0,
  lines = 0
for (const f of features.filter((f) => f.cat === 'Slopes')) {
  const runs = profiles(f.paths, height, flaine.relief, flaine.datum)
  if (f.areaOnly) {
    assert.equal(runs.length, 0)
    continue
  }
  lines++
  assert(runs.length > 0)
  for (const run of runs) {
    parts++
    assert(run.length > 0 && run.drop >= 0)
    for (const { point, elevation, color, angle } of run.samples) {
      assert(
        Math.abs(height(point.x, point.z) + flaine.datum - elevation) < 1e-6,
      )
      assert(Number.isFinite(angle) && color.equals(gradientColor(angle)))
    }
  }
  if (f.name === 'Serpentine') {
    assert.equal(Math.round(runs[0].drop), 800)
    assert.equal(Math.round(runs[0].length), 4745)
  }
  if (f.name === 'Les Cascades') {
    assert.equal(Math.round(runs[0].length), 10653)
    assert(Math.abs(runs[0].drop - 1607) < 2)
  }
}
assert.equal(lines, 63)
console.log(lines, 'profiles,', parts, 'branches tested')
const network = liftNetwork(new Scene(), height, pylons)
const matrix = new Matrix4()
let ropes = 0,
  belts = 0
for (const f of features.filter((f) => f.cat === 'Lifts')) {
  network.add(f)
  assert(f.model.children.length)
  if (f.covered) {
    belts++
    continue
  }
  let min = Infinity
  for (const mesh of f.model.children) {
    if (mesh.geometry.type !== 'CylinderGeometry') continue
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      // Only the haul ropes use this radius. Test actual rendered segments
      // including the lateral offsets on the DMC.
      if (Math.abs(new Vector3().setFromMatrixScale(matrix).x - 0.057) > 1e-5)
        continue
      for (let j = 0; j <= 10; j++) {
        const p = new Vector3(0, j / 10 - 0.5, 0).applyMatrix4(matrix)
        min = Math.min(min, p.y - height(p.x, p.z))
      }
    }
  }
  assert(
    Number.isFinite(min) && min >= (f.kind === 'platter' ? 3.45 : 4.65),
    f.name + ' clearance ' + min,
  )
  ropes++
}
assert.equal(ropes, 20)
assert.equal(belts, 3)
console.log(ropes, 'lift alignments and', belts, 'covered conveyors checked')

const overlay = JSON.parse(read(flaine.offPiste))
assert.equal(overlay.license, 'https://creativecommons.org/licenses/by-sa/3.0/')
const drops = new Map([
  ['48191-46', 128],
  ['48191-37', 650],
  ['48526-21', 327],
  ['48526-40', 118],
  ['47921', 438],
  ['341096', 437],
  ['48768', 417],
  ['50396', 435],
  ['53084', 302],
  ['46923', 407],
  ['48183', 97],
  ['49626', 523],
])
for (const route of overlay.features) {
  const { route: id, vertices } = route.guide
  assert.equal(route.cat, 'OffPiste')
  const key = route.uid.slice(4)
  assert.equal(Number(key.split('-')[0]), id)
  assert.equal(
    route.guide.attribution,
    'https://www.camptocamp.org/routes/history/' + id + '/fr',
  )
  assert(route.approx)
  assert.equal(route.paths.length, 1)
  assert.equal(route.paths[0].length, Math.abs(vertices[1] - vertices[0]) + 1)
  const [profile] = profiles(route.paths, height, flaine.relief, flaine.datum)
  assert.equal(Math.round(profile.drop), drops.get(key))
  assert(profile.samples.every((s) => Number.isFinite(s.angle)))
  drops.delete(key)
}
assert.equal(drops.size, 0)
console.log('Twelve attributed off-piste sections checked')
