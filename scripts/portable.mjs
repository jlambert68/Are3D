import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { resolveConfig } from 'vite'
const { base } = await resolveConfig({}, 'build')
const read = (path) => readFileSync(path, 'utf8')
// Convert deployed URLs back to local dist paths before inlining.
const readBuilt = (path) => read('dist' + path).replaceAll(base, '/')
function dataUrl(path) {
  const type =
    {
      woff2: 'font/woff2',
      jpg: 'image/jpeg',
      json: 'application/json',
      svg: 'image/svg+xml',
    }[path.split('.').pop()] || 'application/octet-stream'
  return (
    'data:' + type + ';base64,' + readFileSync('dist' + path).toString('base64')
  )
}
const data = Object.fromEntries(
  readdirSync('public', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path =
        '/' +
        relative('public', join(entry.parentPath, entry.name))
          .split(sep)
          .join('/')
      return [path, dataUrl(path)]
    }),
)
const license = ['three', 'lucide', '@fontsource-variable/inter']
  .map((pkg) => read('node_modules/' + pkg + '/LICENSE'))
  .join('\n')
// The HTML parser holds each payload as inert text, outside the JS module.
// Decode once on demand and share a short blob URL across viewers and CSS.
function embeddedFiles() {
  const files = Object.create(null)
  for (const node of document.querySelectorAll('script[data-asset]')) {
    const path = node.dataset.asset
    Object.defineProperty(files, path, {
      enumerable: true,
      configurable: true,
      get() {
        const text = node.textContent
        const chunks = []
        // Keep temporary decoding buffers small, including on older Safari.
        for (let i = 0; i < text.length; i += 65536) {
          const encoded = text.slice(i, i + 65536)
          if (Uint8Array.fromBase64) chunks.push(Uint8Array.fromBase64(encoded))
          else {
            const raw = atob(encoded),
              bytes = new Uint8Array(raw.length)
            for (let j = 0; j < raw.length; j++) bytes[j] = raw.charCodeAt(j)
            chunks.push(bytes)
          }
        }
        const url = URL.createObjectURL(
          new Blob(chunks, { type: node.dataset.mime }),
        )
        Object.defineProperty(files, path, { enumerable: true, value: url })
        node.remove()
        return url
      },
    })
  }
  return files
}
function exportPage(destination, assets, title = 'Åre') {
  const page = readBuilt('/index.html')
    .replace('<title>Åre', '<title>' + title)
    .replace('Interactive terrain of Åre', 'Interactive terrain of ' + title)
    .replace(
      '<strong>Åre</strong><small><i></i>SWEDEN</small>',
      '<strong>' +
        title +
        '</strong><small><i></i>' +
        (title === 'Flaine' ? 'FRANCE' : 'SWEDEN') +
        '</small>',
    )
    .replaceAll('/mark.svg', data['/mark.svg'])
    .replace(
      /<link rel="stylesheet" crossorigin href="([^"]+)">/,
      (_, path) =>
        '<style>' +
        readBuilt(path).replace(/\/assets\/[\w.-]+\.woff2/g, dataUrl) +
        '</style>',
    )
    .replace(
      /<script type="module" crossorigin src="([^"]+)"><\/script>/,
      (_, path) =>
        Object.entries(assets)
          .map(([file, url]) => {
            const comma = url.indexOf(',')
            const mime = url.slice(5, url.indexOf(';'))
            return (
              '<script type="application/octet-stream" data-asset="' +
              file +
              '" data-mime="' +
              mime +
              '">' +
              url.slice(comma + 1) +
              '</script>'
            )
          })
          .join('\n') +
        '<script type="module">window.areAssets=(' +
        embeddedFiles.toString() +
        ')();\n' +
        read('dist' + path).replaceAll('</script', '<\\/script') +
        '</script>',
    )
    .replace(
      '</head>',
      () =>
        '<script type="text/plain" id="licenses">' +
        license +
        '</script></head>',
    )
  writeFileSync(destination, page)
}
mkdirSync('offline', { recursive: true })
exportPage('Are3D.html', data)
const entries = Object.entries(data)
exportPage(
  'offline/Are3D.html',
  Object.fromEntries(entries.filter(([path]) => !path.startsWith('/flaine/'))),
)
exportPage(
  'offline/Flaine3D.html',
  Object.fromEntries(
    entries.filter(
      ([path]) =>
        path.startsWith('/flaine/') ||
        ['/mark.svg', '/resorts.jpg'].includes(path),
    ),
  ),
  'Flaine',
)
