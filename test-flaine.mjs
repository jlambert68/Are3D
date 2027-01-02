import { flaine } from './flaine.js'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const capture = process.argv.includes('capture')
const offline = process.argv.includes('offline')
const server = await preview({ preview: { host: '127.0.0.1', port: 4175 } })
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1140, height: 770 } })
  let interrupted = false
  const errors = [],
    files = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  p.on('console', (e) => {
    if (e.type() === 'error' && !interrupted)
      errors.push(e.text().slice(0, 420))
  })
  p.on('response', (r) => {
    if (!r.url().startsWith('http')) return
    if (offline || r.status() >= 400) errors.push(r.url())
    files.push(new URL(r.url()).pathname)
  })
  if (capture)
    await p.route('**/flaine/view*.jpg', (r) => r.fulfill({ status: 204 }))
  if (offline) await p.context().setOffline(true)
  await p.goto(
    offline
      ? new URL('./Are3D.html', import.meta.url).href
      : server.resolvedUrls.local[0],
  )
  await p.click('[data-resort="flaine"]')
  await p.waitForSelector('#labels button')
  assert.equal(await p.locator('#brand strong').innerText(), 'Flaine')
  assert.equal(await p.locator('#tourLaunch, .homePin').count(), 0)
  assert(
    !files.some((path) =>
      /\/Are3D\/(are.json|heights.bin|relief.bin|winter.jpg)$/.test(path),
    ),
  )
  if (!offline)
    assert(files.some((path) => path.endsWith('/flaine/relief.bin')))
  await p.screenshot({ path: '/tmp/flaine.jpg', quality: 94 })
  if (capture) {
    await p.addStyleTag({ content: 'body > :not(canvas){visibility:hidden}' })
    for (const i of [...flaine.areas, ...flaine.scenic]) {
      if (i === 6)
        await p.evaluate(() => document.querySelector('#camera').click())
      await p.setViewportSize(
        [6, 8, 15].includes(i)
          ? { width: 1360, height: 855 }
          : { width: 720, height: 465 },
      )
      await p.evaluate(
        (i) => document.querySelector('[data-area="' + i + '"]').click(),
        i,
      )
      await p.waitForTimeout(1550)
      await p.screenshot({ path: '/tmp/flaine-' + i + '.jpg', quality: 93 })
      if ([6, 8, 15].includes(i))
        await p.screenshot({
          path:
            i === 6
              ? 'docs/flaine-forum.jpg'
              : i === 15
                ? 'docs/flaine-lift.jpg'
                : 'docs/flaine-summit.jpg',
          quality: 94,
        })
      await p.setViewportSize({ width: 320, height: 208 })
      await p.screenshot({
        path: 'public/flaine/view' + i + '.jpg',
        quality: 88,
      })
      console.log('Captured', i)
    }
  } else {
    const { features } = JSON.parse(
      readFileSync('public/flaine/features.json', 'utf8'),
    )
    const overlay = JSON.parse(
      readFileSync('public/flaine/offpiste.json', 'utf8'),
    )
    features.push(...overlay.features)
    const missing = await p.evaluate(
      (names) => {
        const input = document.querySelector('#query')
        input.focus()
        return names.filter((name, i) => {
          input.value = name
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replaceAll('’', "'")
          input.dispatchEvent(new Event('input'))
          return !document.querySelector('#panel [data-index="' + i + '"]')
        })
      },
      features.map((f) => f.name),
    )
    assert.deepEqual(missing, [])
    console.log('Search checked', features.length, 'features')
    const rows = p.locator('#panel [data-index]')
    for (const cat of [
      'Dining',
      'Lifts',
      'Slopes',
      'Lodging',
      'Services',
      'Trails',
    ]) {
      if (!['Dining', 'Lifts', 'Slopes'].includes(cat))
        await p.click('#filters [data-cat=More]')
      await p.click('[data-cat=' + cat + ']')
      assert.equal(
        await rows.count(),
        features.filter((f) => f.cat === cat).length,
      )
      if (cat === 'Lifts') {
        await p.selectOption('#type', 'Chairlift')
        assert.equal(
          await rows.count(),
          features.filter((f) => f.kind === 'chair_lift').length,
        )
        await p.selectOption('#zone', 'Vernant')
        assert.equal(await rows.count(), 3)
      }
      if (cat === 'Dining') {
        await p.selectOption('#type', 'restaurant')
        assert.equal(
          await rows.count(),
          features.filter((f) => f.cat === cat && f.kind === 'restaurant')
            .length,
        )
      }
    }
    await p.click('#layers')
    const offSwitch = p.locator('[data-switch="OffPiste"]')
    assert.equal(await offSwitch.getAttribute('aria-checked'), 'false')
    await offSwitch.click()
    assert.equal(await offSwitch.getAttribute('aria-checked'), 'true')
    await p.click('[data-cat="OffPiste"]')
    assert.equal(await rows.count(), 12)
    await p.waitForSelector('#labels .OffPiste')
    await p.waitForTimeout(1200)
    await p.screenshot({ path: '/tmp/flaine-offpiste.jpg', quality: 90 })
    for (const [zone, count, key] of [
      ['Gers', 3, 'gers'],
      ['Désert de Platé', 4, 'plate'],
    ]) {
      await p.selectOption('#zone', zone)
      assert.equal(await rows.count(), count)
      await p.waitForTimeout(1250)
      await p.screenshot({ path: '/tmp/flaine-' + key + '.jpg', quality: 90 })
    }
    await p.selectOption('#zone', 'Aup de Véran')
    assert.equal(await rows.count(), 2)
    for (const term of ['freeride', 'hors-piste', 'offpist']) {
      await p.fill('#query', term)
      assert.equal(await rows.count(), 12)
    }
    for (const [name, drop] of [
      ['lac de gers', 650],
      ['chateaux de cran', 438],
    ]) {
      await p.fill('#query', name)
      await rows.filter({ hasText: 'Off-piste' }).first().click()
      await p.waitForSelector('#profile-marker')
      assert.equal(await p.locator('#drop').innerText(), drop + ' m')
    }
    await p.fill('#query', 'couloir a paulo')
    await rows.first().click()
    await p.waitForSelector('#profile-marker')
    assert.match(
      await p.locator('#panel').innerText(),
      /Do not use for navigation/,
    )
    assert.equal(
      await p.locator('.route-source a').first().getAttribute('href'),
      'https://www.camptocamp.org/routes/50396/fr',
    )
    assert.equal(await p.locator('.off-note a').count(), 1)
    assert.match(await p.locator('#drop').innerText(), /435 m/)
    await p.click('[data-action="save"]')
    await p.click('#saved')
    assert.match(await p.locator('#panel').innerText(), /Paulo/)
    for (const [query, title, detail] of [
      ['DMC', 'Grandes Platières', 'Mapped length'],
      ['La Cascade', 'Le Lapiaz', 'Flaine dining guide'],
      ['L Ancolie', 'L’Ancolie', 'Flaine dining guide'],
      ['Funny Slope', 'Funny Slope', 'Approximate area only'],
      ['Calcite', 'Calcite', 'Approximate location'],
      ['Les Cascades', 'Les Cascades', 'Slope profile'],
    ]) {
      await p.fill('#query', query)
      await rows.filter({ hasText: title }).first().click()
      const text = await p.locator('#panel').innerText()
      assert(
        text.includes(title) &&
          text.toLowerCase().includes(detail.toLowerCase()),
        text,
      )
    }
    await p.click('#info')
    assert.match(await p.locator('#panel').innerText(), /IGN France/)
    await p.fill('#query', 'Grandes Platieres')
    assert.match(await p.locator('#panel').innerText(), /Grandes Platières/)
    await p.fill('#query', 'Dolomie')
    await p.locator('[data-index]').first().click()
    assert.match(await p.locator('#panel').innerText(), /Slope profile/)
    await p.fill('#query', 'serpentine')
    await p.locator('[data-index]').first().click()
    await p.waitForSelector('#profile-marker')
    await p.waitForTimeout(1150)
    assert.match(await p.locator('#panel').innerText(), /Slope profile/)
    assert.match(await p.locator('#drop').innerText(), /800 m/)
    await p.screenshot({ path: '/tmp/flaine-profile.jpg' })
    await p.click('[data-action="save"]')
    await p.click('#saved')
    assert.match(await p.locator('#panel').innerText(), /Serpentine/)
    await p.click('#brand')
    await p.click('[data-resort="are"]')
    await p.waitForSelector('#tourLaunch')
    await p.click('#saved')
    assert.doesNotMatch(await p.locator('#panel').innerText(), /Serpentine/)
    await p.click('#brand')
    if (!offline) {
      interrupted = true
      await p.route('**/flaine/relief.bin', (route) => route.abort(), {
        times: 1,
      })
      await p.click('[data-resort="flaine"]')
      await p.waitForSelector('#loading button')
      assert.equal(
        await p.evaluate(
          () => JSON.parse(localStorage.getItem('are3d.lastResort')).id,
        ),
        'are',
      )
      await p.getByRole('button', { name: 'Choose a resort' }).click()
      await p.waitForSelector('#resortPicker[open]')
      interrupted = false
    }
    await p.click('[data-resort="flaine"]')
    await p.waitForSelector('#brand[data-country=France]')
    await p.setViewportSize({ width: 390, height: 810 })
    await p.reload()
    await p.waitForSelector('#brand[data-country=France]')
    await p.waitForSelector('#labels button')
    await p.screenshot({ path: '/tmp/flaine-mobile.jpg' })
    await p.click('#saved')
    assert.match(await p.locator('#panel').innerText(), /Serpentine/)
  }
  assert.deepEqual(errors, [])
  console.log('Flaine checks passed')
} finally {
  await browser.close()
  await server.close()
}
