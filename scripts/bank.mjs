import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { zstdDecompressSync } from 'node:zlib'

const read = file => readFileSync('node_modules/lmfpd-data/' + file)
const bundle = read('bundle.json')
const file = JSON.parse(bundle).files['shared_detector.bin']
const bytes = zstdDecompressSync(Buffer.concat(file.parts.map(part => read('chunks/' + part))))
if (createHash('sha256').update(bytes).digest('hex') !== file.sha256) {
  throw Error('Reference bank checksum mismatch')
}

mkdirSync('dist/data', { recursive: true })
writeFileSync('dist/data/unified_bank.json', bundle)
writeFileSync('dist/data/shared_detector.bin', bytes)
