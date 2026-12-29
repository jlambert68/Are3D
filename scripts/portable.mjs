import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
const read = (path) => readFileSync(path, 'utf8')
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
const page = read('dist/index.html')
  .replaceAll('/mark.svg', data['/mark.svg'])
  .replace(
    /<link rel="stylesheet" crossorigin href="([^"]+)">/,
    (_, path) =>
      '<style>' +
      read('dist' + path).replace(/\/assets\/[\w.-]+\.woff2/g, dataUrl) +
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
