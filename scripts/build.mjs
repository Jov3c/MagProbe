import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'

await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: 'dist/index.mjs',
  plugins: [{
    name: 'local-reference-bank',
    setup(builder) {
      builder.onLoad({ filter: /lmfpd-sdk[/\\]index\.js$/ }, async ({ path }) => {
        const sdk = await readFile(path, 'utf8')
        const loader = 'loadData(options.source, options.cache, options.ttl)'
        if (!sdk.includes(loader)) throw Error('Review the SDK data loader before upgrading')
        return { contents: sdk.replace(loader, 'readDir(options.source)') }
      })
    }
  }]
})
