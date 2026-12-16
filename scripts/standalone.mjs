// Package Vite's single-entry production build as a document that also runs from file://.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const read = file => readFileSync(join('dist', file), 'utf8')
const data = (file, type) => 'data:' + type + ';base64,' + readFileSync(join('dist', file)).toString('base64')
const notices = ['@fontsource-variable/inter', '@fontsource-variable/space-grotesk', 'lucide']
  .map(pkg => pkg + '\n' + readFileSync(join('node_modules', pkg, 'LICENSE'), 'utf8')).join('\n\n')
writeFileSync('dist/THIRD-PARTY-NOTICES.txt', notices)
const document = read('index.html')
  .replace(/<script [^>]*src="([^"]+\.js)"[^>]*><\/script>/g, (_, src) =>
    '<script type="module">' + read(src).replaceAll('</script', '<\\/script') + '</script>')
  .replace(/<link rel="stylesheet" [^>]*href="([^"]+\.css)"[^>]*>/g, (_, href) =>
    '<style>' + read(href).replace(/url\(["']?([^"')]+\.woff2)["']?\)/g, (_, font) =>
      'url(' + data(font, 'font/woff2') + ')') + '</style>')
  .replaceAll('/grainbox.svg',data('grainbox.svg','image/svg+xml'))
if (!document.includes('<script type="module">') || !document.includes('<style>') || document.includes('/assets/'))
  throw new Error('Found an unbundled asset in the standalone build')
writeFileSync('dist/Grainbox.html', document + '\n<!--\n' + notices.replaceAll('-->', '-- >') + '\n-->\n')
console.log('Created dist/Grainbox.html')
