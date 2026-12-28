import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { listen } from './fixtures.mjs'

test('the packaged plugin waits for a text port and reports address conflicts', async t => {
  const occupied = createServer()
  const url = await listen(t, occupied)
  const run = () => promisify(execFile)(process.execPath, ['--input-type=module', '-e', `
    import plugin from './dist/index.mjs'
    try {
      await plugin.server({}, { port: '${new URL(url).port}' })
      const response = await fetch('${url}')
      console.log((await response.text()).includes('<title>MagProbe</title>'))
    } catch (error) {
      console.log(error.code)
    }
    process.exit()
  `], { timeout: 5000 })
  assert.equal((await run()).stdout.trim(), 'EADDRINUSE')
  await new Promise(resolve => occupied.close(resolve))
  assert.equal((await run()).stdout.trim(), 'true')
})
