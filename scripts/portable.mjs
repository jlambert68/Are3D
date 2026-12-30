import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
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
  readdirSync('public').map((file) => ['/' + file, dataUrl('/' + file)]),
)
const license = ['three', 'lucide', '@fontsource-variable/inter']
  .map((pkg) => read('node_modules/' + pkg + '/LICENSE'))
  .join('\n')
const page = readBuilt('/index.html')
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
      '<script type="module">window.areAssets=' +
      JSON.stringify(data) +
      ';\n' +
      read('dist' + path).replaceAll('</script', '<\\/script') +
      '</script>',
  )
  .replace(
    '</head>',
    () =>
      '<script type="text/plain" id="licenses">' + license + '</script></head>',
  )
writeFileSync('Are3D.html', page)
