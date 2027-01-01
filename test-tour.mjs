import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({ viewport: { width: 1080, height: 690 } })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e)
    console.log(String(e))
  })
  p.on('console', (e) => {
    if (e.type() === 'error') console.log(e.text().slice(0, 800))
  })
  await p.context().setOffline(true)
  await p.goto(new URL('./Are3D.html', import.meta.url).href)
  await p.click('[data-resort="are"]')
  await p.waitForSelector('#startRide')
  await p.click('#findHome')
  await p.waitForTimeout(1400)
  await p.screenshot({ path: '/tmp/home.jpg' })
  await p.getByText('Visa hela turen', { exact: false }).click()
  await p.waitForTimeout(1200)
  await p.screenshot({ path: '/tmp/itinerary.jpg' })
  assert(await p.locator('#labels .selected').isVisible())
  await p
    .locator('#panel .detail button')
    .filter({ hasText: 'Starta FPV' })
    .click()
  await p.evaluate(() => document.querySelector('#playRide').click())
  await p.waitForSelector('#tourLoading', { state: 'hidden', timeout: 45000 })
  const seek = async (pos) => {
    await p.evaluate((n) => {
      const el = document.querySelector('#seek')
      el.value = n
      el.dispatchEvent(new Event('input'))
    }, pos)
    await p.waitForFunction(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
        ),
    )
  }
  for (let d of [0, 440, 1080, 1710, 3600, 4820, 5550, 6220, 7000]) {
    await seek(d)
    console.log(d, await p.locator('#tourStats').textContent())
    await p.screenshot({ path: '/tmp/fpv' + d + '.jpg', quality: 92 })
  }
  assert.match(await p.locator('#tourKind').textContent(), /Framme/)
  await p.setViewportSize({ width: 390, height: 810 })
  await p.selectOption('#stage', '4')
  await p.selectOption('#liftRate', '16')
  await p.selectOption('#skiRate', '2')
  const initial = Number(await p.locator('#seek').inputValue())
  await p.click('#playRide')
  // Wait for playback to advance after resizing the software WebGL viewport.
  await p.waitForFunction(
    (start) => Number(document.querySelector('#seek').value) > start,
    initial,
    { timeout: 10000 },
  )
  await p.screenshot({ path: '/tmp/fpvmobile.jpg' })
  assert(Number(await p.locator('#seek').inputValue()) > initial)
  assert.equal(await p.locator('#liftRate').inputValue(), '16')
  assert.equal(await p.locator('#skiRate').inputValue(), '2')
  await p.keyboard.press('Escape')
  assert(await p.locator('#tour').isHidden())
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
