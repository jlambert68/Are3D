import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const server = await preview({ preview: { host: '127.0.0.1', port: 4173 } })
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 910 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  const online = process.argv[2] !== 'offline'
  const pageUrl = new URL(server.resolvedUrls.local[0])
  const fetched = new Set()
  p.on('response', (r) => {
    if (!r.url().startsWith('http')) return
    const url = new URL(r.url())
    if (!online || !url.href.startsWith(pageUrl.href) || !r.ok())
      errors.push(`${r.status()} ${url.href}`)
    fetched.add(url.pathname)
  })
  if (process.argv[2] === 'offline') {
    await p.context().setOffline(true)
    await p.goto(new URL('./Are3D.html', import.meta.url).href)
  } else await p.goto(server.resolvedUrls.local[0])
  await p.waitForSelector('#areas button')
  await p.waitForSelector('#labels button')
  if (online) {
    assert.equal(pageUrl.pathname, '/Are3D/')
    for (const file of [
      'are.json',
      'winter.jpg',
      'heights.bin',
      'outer.bin',
      'trees.bin',
    ])
      assert(fetched.has(pageUrl.pathname + file), 'Missing asset: ' + file)
  }
  await p.screenshot({ path: '/tmp/map.jpg', quality: 94 })
  if (process.argv[2] === 'views') {
    await p.addStyleTag({ content: 'body > :not(canvas){visibility:hidden}' })
    await p.setViewportSize({ width: 720, height: 465 })
    for (let i = 0; i < 6; i++) {
      await p.evaluate(
        (i) => document.querySelector('[data-area="' + i + '"]').click(),
        i,
      )
      await p.waitForTimeout(1700)
      await p.screenshot({ path: '/tmp/view' + i + '.jpg', quality: 95 })
    }
  } else {
    await p.click('[data-cat="Slopes"]')
    const count = () => p.locator('[data-index]').count()
    const total = await count()
    assert(total > 80)
    await p.click('[data-grade="Blue"]')
    assert((await count()) < total)
    await p.click('[data-cat="Lifts"]')
    await p.selectOption('#type', { label: 'Chairlift' })
    assert((await count()) > 0 && (await count()) < 20)
    await p.click('[data-cat="Dining"]')
    await p.selectOption('#type', { label: 'restaurant' })
    assert((await count()) > 35)
    await p.fill('#query', 'Kabinbanan')
    await p.locator('[data-index]').first().click()
    await p.waitForTimeout(1200)
    await p.screenshot({ path: '/tmp/detail.jpg' })
    await p.click('[data-action="save"]')
    await p.click('#saved')
    assert.match(await p.locator('#panel').innerText(), /Kabinbanan/)
    await p.click('#reset')
    await p.click('#mode')
    await p.waitForFunction(
      () => document.querySelector('#mode').textContent === '3D',
    )
    await p.setViewportSize({ width: 390, height: 810 })
    await p.click('#reset')
    await p.waitForTimeout(1400)
    await p.screenshot({ path: '/tmp/mob.jpg' })
    assert.deepEqual(errors, [])
    console.log(
      'Passed desktop, filters, search, saves, top-down and mobile checks.',
    )
  }
} finally {
  await b.close()
  await server.close()
}
