import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const { devDependencies, scripts, ...manifest } = JSON.parse(readFileSync('package.json'))
const files = [
  'dist/index.mjs', 'dist/data/shared_detector.bin', 'dist/data/unified_bank.json',
  'page/index.html', 'page/boot.js', 'page/app.html', 'page/app.css', 'page/app.js',
  'README.md', 'README.en.md', 'docs/preview.zh-CN.png', 'docs/preview.en.png',
  'LICENSE', 'THIRD_PARTY_NOTICES'
]
mkdirSync('release')
for (const file of files) {
  const target = 'release/' + file
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(file, target)
}
writeFileSync('release/package.json', JSON.stringify(manifest, null, 2) + '\n')

const { loadDetector } = await import('lmfpd-sdk')
await loadDetector({ source: 'release/dist/data' })
const plugin = await import('../release/dist/index.mjs')
if (typeof plugin.default.server !== 'function') throw Error('Missing plugin server')
