import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { profiles, gradientColor } from './gradient.js'
import { readFileSync } from 'node:fs'

const hill = [
  [
    [50, 0],
    [100, 0],
  ],
  [
    [50, 0],
    [0, 0],
  ],
  [
    [200, 0],
    [210, 0],
  ],
]
for (const exaggeration of [1, 1.36, 2]) {
  const parts = profiles(hill, (x, z) => 100 - x * 0.5, exaggeration)
  assert.equal(parts.length, 2)
  assert.equal(parts[0].length, 100)
  assert.equal(parts[0].drop, 50)
  assert(parts[0].samples.every((s) => Math.abs(s.angle - 26.565) < 0.001))
}
assert.equal(gradientColor(0).getHexString(), '00ac62')
assert.equal(gradientColor(12).getHexString(), '1473ff')
assert.equal(gradientColor(19).getHexString(), 'f13748')
assert.equal(gradientColor(32).getHexString(), '171e2e')
for (const slope of JSON.parse(readFileSync('public/are.json')).features.filter(
  (f) => f.cat === 'Slopes',
)) {
  const parts = profiles(slope.paths, (x, z) => 0.1 * x + 0.12 * z, 1)
  assert.equal(
    parts.length > 0,
    slope.paths.some((p) => p.length > 1),
  )
  for (const part of parts)
    assert(part.samples.every((s) => Number.isFinite(s.angle)))
}
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({ viewport: { width: 1360, height: 840 } })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e)
    console.log(String(e))
  })
  p.on('console', (e) => {
    if (e.type() === 'error') console.log(e.text().slice(0, 600))
  })
  await p.context().setOffline(true)
  await p.goto(new URL('./Are3D.html', import.meta.url).href)
  await p.click('[data-resort="are"]')
  await p.waitForSelector('#startRide')
  const search = async (q) => {
    await p.fill('#query', q)
    await p.locator('[data-index]').first().click()
    await p.waitForTimeout(1400)
  }
  await search('Lundsrappet')
  await p.waitForSelector('#profile-marker')
  await p.screenshot({ path: '/tmp/profile.jpg', quality: 94 })
  const b1 = await p.locator('#profile-marker').boundingBox()
  await p.locator('#plot').press('Home')
  const b2 = await p.locator('#profile-marker').boundingBox()
  assert(b1 && b2 && Math.abs(b1.y - b2.y) > 10)
  await p.click('#heightMode')
  await p.selectOption('#branch', '1')
  await p.waitForTimeout(1400)
  await p.screenshot({ path: '/tmp/branch.jpg' })
  await p.selectOption('#branch', '0')
  await p.waitForTimeout(1400)
  await p.locator('#plot').press('End')
  const box = await p.locator('#profile-marker').boundingBox()
  await p.mouse.click(box.x + box.width / 2, box.y + box.height + 12)
  await p.waitForTimeout(500)
  console.log(await p.locator('.detail').first().innerText())
  await p.click('[data-action=close]')
  assert.equal(await p.locator('#profile-marker').count(), 0)
  await p.setViewportSize({ width: 390, height: 810 })
  await search('Stjärnbacken')
  await p.screenshot({ path: '/tmp/profile-m.jpg', quality: 94 })
  await search('Järvsvängen')
  assert.match(await p.locator('#panel').innerText(), /saknar/)
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
