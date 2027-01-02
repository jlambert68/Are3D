import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { build, resolveConfig } from 'vite'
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
// A file:// launcher can load local classic scripts without a server.
// Decode one file at a time, and share its blob URL across viewers and CSS.
function addMapFile(path, mime, text) {
  const chunks = []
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
  window.areAssets[path] = URL.createObjectURL(new Blob(chunks, { type: mime }))
}

function exportPage(destination, region, assets, embedded = '') {
  const title = region === 'flaine' ? 'Flaine' : 'Åre'
  const setup =
    'window.offlineRegion=' +
    JSON.stringify(region) +
    ';window.areAssets=' +
    JSON.stringify(assets) +
    ';window.addMapFile=' +
    addMapFile.toString() +
    ';'
  const page = readBuilt('/index.html')
    .replace('<title>Åre', '<title>' + title)
    .replace('Interactive terrain of Åre', 'Interactive terrain of ' + title)
    .replace(
      '<strong>Åre</strong><small><i></i>SWEDEN</small>',
      '<strong>' +
        title +
        '</strong><small><i></i>' +
        (region === 'flaine' ? 'FRANCE' : 'SWEDEN') +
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
        '<script>' +
        setup +
        '</script>' +
        (embedded
          ? '<script>' + embedded + '\ndocument.currentScript.remove()</script>'
          : '') +
        '<script type="module">' +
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
async function regionBundle(region, assets) {
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'error',
    build: {
      write: false,
      lib: { entry: region + '-view.js', formats: ['iife'], name: 'SkiRegion' },
      minify: true,
    },
  })
  const files = (Array.isArray(result) ? result : [result]).flatMap(
    (b) => b.output,
  )
  const code = files.find((f) => f.type === 'chunk').code
  const css = files
    .filter((f) => f.fileName.endsWith('.css'))
    .map((f) => f.source)
    .join('\n')
  // Keep the large payload out of the viewer's retained script source.
  const viewer =
    code +
    '\n{const style=document.createElement("style");style.textContent=' +
    JSON.stringify(css) +
    ';document.head.append(style)}'
  assets['/viewer.js'] =
    'data:text/javascript;base64,' + Buffer.from(viewer).toString('base64')
  const bundle = []
  for (const [path, url] of Object.entries(assets)) {
    const mime = url.slice(5, url.indexOf(';'))
    bundle.push(
      'window.addMapFile(' +
        JSON.stringify(path) +
        ',' +
        JSON.stringify(mime) +
        ',"' +
        url.slice(url.indexOf(',') + 1) +
        '");',
    )
  }
  return bundle.join('\n')
}
mkdirSync('offline', { recursive: true })
mkdirSync('regions', { recursive: true })
const shared = ['/mark.svg', '/resorts.jpg']
const thumbs = ['/view0.jpg', '/view2.jpg', '/view3.jpg', '/flaine/view0.jpg']
const entries = Object.entries(data)
const picker = Object.fromEntries(
  entries.filter(([path]) => shared.includes(path) || thumbs.includes(path)),
)
exportPage('Are3D.html', 'both', picker)
for (const region of ['are', 'flaine']) {
  const inRegion = (path) =>
    path.startsWith('/flaine/') === (region === 'flaine')
  const previews = Object.fromEntries(
    Object.entries(picker).filter(
      ([path]) => shared.includes(path) || inRegion(path),
    ),
  )
  const assets = Object.fromEntries(
    entries.filter(([path]) => inRegion(path) && !(path in picker)),
  )
  const bundle = await regionBundle(region, assets)
  writeFileSync('regions/' + region + '.js', bundle)
  exportPage(
    'offline/' + (region === 'are' ? 'Are' : 'Flaine') + '3D.html',
    region,
    previews,
    bundle,
  )
}
