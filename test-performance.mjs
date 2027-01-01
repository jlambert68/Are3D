import { chromium } from 'playwright-core'
import { preview } from 'vite'
const server = await preview({ preview: { host: '127.0.0.1', port: 4177 } })
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader', '--enable-precise-memory-info'],
})
try {
  for (const mobile of [false, true])
    for (const id of ['are', 'flaine']) {
      const page = await browser.newPage({
        viewport: mobile
          ? { width: 390, height: 810 }
          : { width: 1140, height: 770 },
        isMobile: mobile,
        hasTouch: mobile,
      })
      await page.goto(server.resolvedUrls.local[0])
      await page.waitForSelector('[data-resort=' + id + ']')
      const stats = await page.evaluate(async (id) => {
        const samples = []
        const record = () => samples.push(performance.memory.usedJSHeapSize)
        const timer = setInterval(record, 100)
        const frame = () =>
          new Promise((resolve) => requestAnimationFrame(resolve))
        const start = performance.now()
        document.querySelector('[data-resort=' + id + ']').click()
        while (!document.querySelector('#labels button')) {
          if (performance.now() - start > 45000)
            throw Error('Map initialization timed out')
          await frame()
        }
        await frame()
        await frame()
        const ready = performance.now()
        for (let i = 0; i < 12; i++) {
          document
            .querySelector('#map')
            .dispatchEvent(
              new WheelEvent('wheel', { deltaY: i % 2 ? 34 : -34 }),
            )
          await frame()
          record()
        }
        clearInterval(timer)
        return {
          loadMs: Math.round(ready - start),
          fps: +(12000 / (performance.now() - ready)).toFixed(2),
          sampledHeapMiB: Math.round(Math.max(...samples) / 1048576),
          renderer: (() => {
            const gl = document.querySelector('#map').getContext('webgl2')
            return gl.getParameter(
              gl.getExtension('WEBGL_debug_renderer_info')
                ?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
            )
          })(),
        }
      }, id)
      console.log(id, mobile ? 'mobile' : 'desktop', stats)
      await page.close()
    }
} finally {
  await browser.close()
  await server.close()
}
