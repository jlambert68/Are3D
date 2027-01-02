import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const server = await preview({ preview: { host: '127.0.0.1', port: 4178 } })
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  for (const offline of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 800, height: 580 },
    })
    const files = [],
      errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    page.on('request', (r) => {
      if (/^(http|file)/.test(r.url()))
        files.push(decodeURIComponent(new URL(r.url()).pathname))
    })
    const client = await page.context().newCDPSession(page)
    if (offline) await page.context().setOffline(true)
    async function log(label) {
      await client.send('HeapProfiler.collectGarbage')
      const { usedSize, backingStorageSize } = await client.send(
        'Runtime.getHeapUsage',
      )
      const scripts = files
        .filter((path) => path.endsWith('.js'))
        .map((path) => path.split('/').pop())
      console.log(
        offline ? 'file' : 'web',
        label,
        'JS and backing storage MiB',
        ((usedSize + backingStorageSize) / 1048576).toFixed(1),
        scripts,
      )
    }
    await page.goto(
      offline
        ? new URL('./Are3D.html', import.meta.url).href
        : server.resolvedUrls.local[0],
    )
    await page.waitForSelector('#resortPicker[open]')
    await log('picker')
    assert(
      !files.some((s) =>
        /\.(json|bin)$|winter.jpg|\/(are-view|flaine-view|maps)-|\/regions\//.test(
          s,
        ),
      ),
      files.join(','),
    )
    assert.equal(
      await page.evaluate(
        () => window.areAssets?.['/relief.bin'] !== undefined,
      ),
      false,
    )
    for (const id of ['flaine', 'are']) {
      files.length = 0
      if (id === 'are') await page.click('#brand')
      await page.click('[data-resort=' + id + ']')
      await page.waitForSelector(
        '#brand[data-country=' + (id === 'are' ? 'Sweden' : 'France') + ']',
      )
      await page.waitForSelector('#labels button')
      await page.waitForTimeout(600)
      await log(id)
      const other = id === 'are' ? 'flaine' : 'are'
      if (offline) {
        assert(files.some((f) => f.endsWith('/regions/' + id + '.js')))
        assert(!files.some((f) => f.endsWith('/regions/' + other + '.js')))
        const keys = await page.evaluate(() => Object.keys(window.areAssets))
        assert.equal(keys.includes('/flaine/relief.bin'), id === 'flaine')
        assert.equal(keys.includes('/relief.bin'), id === 'are')
      } else {
        assert(
          files.some(
            (f) => f.includes('/' + id + '-view-') && f.endsWith('.js'),
          ),
        )
        assert(!files.some((f) => f.includes('/' + other + '-view-')))
        const relief = files.filter((f) => f.endsWith('/relief.bin'))
        assert.deepEqual(relief, [
          id === 'are' ? '/Are3D/relief.bin' : '/Are3D/flaine/relief.bin',
        ])
      }
      assert.deepEqual(errors, [])
    }
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
