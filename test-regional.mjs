import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  for (const [file, ids] of [
    ['Flaine3D', ['flaine']],
    ['Are3D', ['are', 'bjornen', 'duved']],
  ]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 810 },
      isMobile: true,
      hasTouch: true,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
    await page.context().setOffline(true)
    await page.goto(
      new URL('./offline/' + file + '.html', import.meta.url).href,
    )
    await page.waitForSelector('#resortPicker[open]')
    assert.deepEqual(
      await page
        .locator('[data-resort]')
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.resort)),
      ids,
    )
    const files = await page.evaluate(() => Object.keys(window.areAssets))
    const french = file === 'Flaine3D'
    assert.equal(files.includes('/flaine/relief.bin'), french)
    assert.equal(files.includes('/flaine/offpiste.json'), french)
    assert.equal(files.includes('/relief.bin'), !french)
    await page.tap('[data-resort="' + ids[0] + '"]')
    await page.waitForSelector('#labels button')
    if (french) {
      await page.tap('#filters [data-cat="More"]')
      await page.tap('[data-cat="OffPiste"]')
      await page.waitForTimeout(1200)
      assert.equal(await page.locator('#panel [data-index]').count(), 12)
      await page.screenshot({ path: '/tmp/flaine-off-mobile.jpg' })
    }
    const query = french ? 'Couloir Central' : 'Gondolen'
    await page.fill('#query', query)
    await page.locator('#panel [data-index]').first().tap()
    if (french) {
      await page.waitForSelector('#profile-marker')
      await page.waitForTimeout(1200)
      await page.screenshot({ path: '/tmp/flaine-off-detail.jpg' })
    }
    await page.tap('[data-action=save]')
    await page.tap('#saved')
    assert((await page.locator('#panel').innerText()).includes(query))
    assert.deepEqual(errors, [])
    console.log(file, 'standalone selection, search and bookmarks passed')
    await page.close()
  }
} finally {
  await browser.close()
}
