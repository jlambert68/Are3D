import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 810 },
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.context().setOffline(true)
  await page.goto(new URL('./Are3D.html', import.meta.url).href)
  const resort = process.argv.includes('flaine') ? 'flaine' : 'are'
  await page.click('[data-resort="' + resort + '"]')
  await page.waitForSelector('#labels button')
  const client = await page.context().newCDPSession(page)
  const fingers = (x1, y1, x2, y2) => [
    [x1, y1],
    [x2, y2],
  ]
  const touch = (type, points) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id: id + 1 })),
    })
  const frame = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => resolve(true)),
          ),
        ),
    )
  async function swipe(from, to, end = 'touchEnd') {
    await touch('touchStart', from)
    await touch('touchMove', to)
    await touch(end, [])
    await frame()
  }
  const checkMode = (mode) =>
    page.waitForFunction(
      (m) => document.querySelector('#mode').textContent === m,
      mode,
      { timeout: 10000 },
    )
  const compass = () =>
    page.locator('#north svg').evaluate((n) => n.style.transform)
  const bearing = await compass()
  const positions = () =>
    page
      .locator('#labels button')
      .evaluateAll((nodes) =>
        nodes.map((n) => [n.title, n.style.transform]).sort(),
      )
  const initial = await positions()
  // The two fingers have slightly different travel and spacing.
  await swipe(fingers(108, 200, 264, 204), fingers(101, 526, 268, 523))
  await checkMode('3D')
  assert.equal(await compass(), bearing)
  const overhead = await positions()
  assert.notDeepEqual(overhead, initial)
  await page.screenshot({ path: '/tmp/are-touch-overhead.jpg' })
  // Start on a lift marker and move in two frames. Neither release should
  // select the marker or the route behind it.
  await touch('touchStart', fingers(222, 469, 90, 480))
  await touch('touchMove', fingers(222, 433, 90, 445))
  await frame()
  await checkMode('2D')
  await touch('touchMove', fingers(224, 150, 87, 162))
  await touch('touchEnd', [])
  await frame()
  assert(await page.locator('#panel').isHidden())
  await checkMode('2D')
  assert.equal(await compass(), bearing)
  await page.screenshot({ path: '/tmp/are-touch-tilt.jpg' })
  await swipe(fingers(108, 200, 264, 204), fingers(110, 536, 268, 532))
  await checkMode('3D')
  assert.deepEqual(
    await positions(),
    overhead,
    'Tilting should preserve zoom and map center',
  )
  // Pinch changes the scale, and a twist changes the bearing without tilting.
  await swipe(fingers(150, 390, 230, 390), fingers(125, 390, 255, 390))
  assert.equal(await compass(), bearing)
  assert.notDeepEqual(await positions(), overhead)
  await swipe(fingers(125, 390, 255, 390), fingers(130, 365, 250, 415))
  assert.notEqual(await compass(), bearing)
  await checkMode('3D')
  const rotated = await positions()
  await swipe(
    fingers(165, 280, 230, 280),
    fingers(165, 283, 230, 283),
    'touchCancel',
  )
  await swipe([[180, 475]], [[215, 475]])
  assert.notDeepEqual(await positions(), rotated)
  assert(await page.locator('#panel').isHidden())
  assert.deepEqual(errors, [])
  console.log('Touch tilt, pinch, twist, cancellation and pan passed.')
} finally {
  await browser.close()
}
