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
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 800))
  })
  p.on('pageerror', (e) => errors.push(String(e)))
  const online = !process.argv.includes('offline')
  const pageUrl = new URL(server.resolvedUrls.local[0])
  const fetched = new Set()
  p.on('response', (r) => {
    if (!r.url().startsWith('http')) return
    const url = new URL(r.url())
    if (
      !online ||
      !url.href.startsWith(pageUrl.href) ||
      (!r.ok() && r.status() !== 304)
    )
      errors.push(`${r.status()} ${url.href}`)
    fetched.add(url.pathname)
  })
  if (!online) {
    await p.context().setOffline(true)
    await p.goto(new URL('./Are3D.html', import.meta.url).href)
  } else await p.goto(server.resolvedUrls.local[0])
  await p.waitForSelector('#resortPicker[open]')
  assert.equal(await p.locator('[data-resort="flaine"]').isDisabled(), false)
  assert(!fetched.has(pageUrl.pathname + 'heights.bin'))
  const resorts = process.argv.includes('resorts')
  if (resorts) {
    await p.keyboard.press('Escape')
    await p.screenshot({ path: '/tmp/resort-desktop.jpg', quality: 90 })
    await p.setViewportSize({ width: 375, height: 750 })
    await p.screenshot({ path: '/tmp/resort-mobile.jpg', quality: 90 })
    await p.click('[data-resort="bjornen"]')
  } else await p.click('[data-resort="are"]')
  await p.waitForSelector('#areas button')
  await p.waitForSelector('#labels button')
  if (online) {
    assert.equal(pageUrl.pathname, '/Are3D/')
    for (const file of [
      'are.json',
      'winter.jpg',
      'heights.bin',
      'relief.bin',
      'outer.bin',
      'trees.bin',
    ])
      assert(fetched.has(pageUrl.pathname + file), 'Missing asset: ' + file)
  }
  await p.screenshot({ path: '/tmp/map.jpg', quality: 94 })
  const scenic = process.argv[2] === 'scenic'
  if (resorts) {
    const current = () => p.locator('#areas .current').innerText()
    assert.equal(await current(), 'Björnen')
    await p.click('#brand')
    assert.equal(
      await p.locator('[aria-current=true]').getAttribute('data-resort'),
      'bjornen',
    )
    await p.keyboard.press('Escape')
    await p.waitForSelector('#resortPicker', { state: 'hidden' })
    assert.equal(await current(), 'Björnen')
    await p.click('#brand')
    await p.click('[data-resort="duved"]')
    await p.waitForSelector('[data-area="3"].current')
    assert.equal(await current(), 'Duved')
    await p.reload()
    await p.waitForSelector('#areas button')
    assert.equal(await current(), 'Duved')
    assert(await p.locator('#resortPicker').isHidden())
    await p.click('[data-area="4"]')
    await p.click('#camera')
    await p.reload()
    await p.waitForSelector('#areas button')
    assert.equal(await current(), 'Tegefjäll')
    await p.click('#brand')
    await p.screenshot({ path: '/tmp/resort-switch.jpg', quality: 90 })
    await p.click('#closePicker')
    assert.equal(await current(), 'Tegefjäll')
    await p.evaluate(() =>
      localStorage.setItem(
        'are3d.lastResort',
        JSON.stringify({ id: 'removed-resort', view: 0 }),
      ),
    )
    await p.reload()
    await p.waitForSelector('#resortPicker[open]')
    await p.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('Storage disabled')
        },
      })
    })
    await p.reload()
    await p.click('[data-resort="are"]')
    await p.waitForSelector('#areas button')
    assert.equal(await current(), 'Åre by')
    assert.deepEqual(errors, [])
    console.log(
      'Passed resort selection, switching, reload, stale data and blocked storage checks.',
    )
  } else if (process.argv.includes('offpiste')) {
    await p.click('#layers')
    const layer = p.getByRole('switch', { name: 'Off-piste routes' })
    assert.equal(await layer.getAttribute('aria-checked'), 'false')
    await layer.click()
    assert.equal(await layer.getAttribute('aria-checked'), 'true')
    assert.equal(
      await p.locator('[data-switch="Trails"]').getAttribute('aria-checked'),
      'false',
    )
    await p.click('[data-cat="OffPiste"]')
    const entries = p.locator('[data-index]')
    assert.equal(await entries.count(), 16)
    await p.waitForSelector('#labels .OffPiste')
    await p.waitForTimeout(1400)
    await p.screenshot({ path: '/tmp/off-routes.jpg', quality: 94 })
    await p.selectOption('#zone', { label: 'Ravinerna' })
    assert.equal(await entries.count(), 5)
    for (const name of [
      'Östra ravinen',
      'Västra ravinen',
      'Mårtens brant',
      'Tottskogen',
      'Susabäcken',
    ])
      assert.equal(await entries.filter({ hasText: name }).count(), 1)
    await p.waitForTimeout(1400)
    await p.screenshot({ path: '/tmp/are-ravinerna.jpg', quality: 94 })
    await p.selectOption('#zone', { label: 'Tegefjäll' })
    assert.equal(await entries.count(), 1)
    await entries.first().click()
    await p.waitForSelector('#profile-marker')
    assert.match(await p.locator('#panel').innerText(), /avalanche/)
    await p.waitForTimeout(1400)
    await p.screenshot({ path: '/tmp/off-detail.jpg', quality: 94 })
    await p.click('[data-action="save"]')
    await p.click('#saved')
    assert.match(await p.locator('#panel').innerText(), /Freeride 8011/)
    await p.fill('#query', 'ravinerna')
    assert.equal(await entries.count(), 5)
    await p.fill('#query', 'ostra ravinen')
    await entries.first().click()
    await p.waitForSelector('#profile-marker')
    assert.match(await p.locator('.route-source').innerText(), /211 m/)
    assert.match(
      await p.locator('.route-source a').first().getAttribute('href'),
      /ostra-ravinen.7159/,
    )
    await p.waitForTimeout(1400)
    await p.screenshot({ path: '/tmp/are-ostra.jpg', quality: 94 })
    await p.fill('#query', 'Blåstensvalvet')
    assert.equal(await entries.count(), 2)
    for (const q of ['offpist', 'off-piste', 'freeride']) {
      await p.fill('#query', q)
      assert.equal(await entries.count(), 16)
    }
    await p.click('#layers')
    await layer.click()
    assert.equal(await layer.getAttribute('aria-checked'), 'false')
    await p.keyboard.press('Escape')
    await p.waitForSelector('#labels .OffPiste', { state: 'detached' })
    await p.setViewportSize({ width: 390, height: 810 })
    await p.click('[data-cat="More"]')
    await p.click('[data-cat="OffPiste"]')
    await p.waitForTimeout(1500)
    await p.screenshot({ path: '/tmp/off-mobile.jpg' })
    await p.selectOption('#zone', { label: 'Ravinerna' })
    await p.waitForTimeout(1500)
    await p.screenshot({ path: '/tmp/off-high.jpg' })
    await entries.filter({ hasText: 'Västra ravinen' }).click()
    await p.waitForSelector('#profile-marker')
    await p.waitForTimeout(1400)
    assert.match(await p.locator('.route-source').innerText(), /486 m/)
    await p.screenshot({ path: '/tmp/off-mobile-detail.jpg' })
    assert.deepEqual(errors, [])
    console.log(
      'Off-piste layer, filters, profiles, bookmarks and mobile passed.',
    )
  } else if (process.argv[2] === 'views' || scenic) {
    if (scenic) await p.click('#camera')
    await p.addStyleTag({ content: 'body > :not(canvas){visibility:hidden}' })
    if (!scenic) await p.setViewportSize({ width: 720, height: 465 })
    for (let i = scenic ? 6 : 0; i < (scenic ? 12 : 6); i++) {
      await p.evaluate(
        (i) => document.querySelector('[data-area="' + i + '"]').click(),
        i,
      )
      await p.waitForTimeout(scenic ? 2500 : 1700)
      await p.screenshot({ path: '/tmp/view' + i + '.jpg', quality: 95 })
    }
    assert.deepEqual(errors, [])
  } else {
    await p.click('#camera')
    assert(await p.locator('#labels').isHidden())
    assert.equal(await p.locator('[data-area="8"]').innerText(), 'VM 8:an')
    await p.keyboard.press('Escape')
    await p.waitForSelector('#labels button')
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
