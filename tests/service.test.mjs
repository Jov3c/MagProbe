import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { summarize } from '../src/detector.ts'
import { service } from '../src/service.ts'

async function listen(t, server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return 'http://127.0.0.1:' + server.address().port
}

test('gateway selection, access control and scoring', async t => {
  const requests = []
  const gateway = await listen(t, createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json')
    if (req.url === '/v1/models') {
      res.end(JSON.stringify({ data: [{ id: 'demo/test' }, { id: 'demo/error' }] }))
      return
    }
    assert.equal(req.url, '/v1/chat/completions')
    let body = ''
    for await (const part of req) body += part
    const { model } = JSON.parse(body)
    requests.push(model)
    if (model === 'demo/error') {
      res.writeHead(401).end('{}')
      return
    }
    const content = Array.from({ length: 332 }, (_, i) => 1 + (requests.length * 29 + i * i) % 355).join(', ')
    res.end(JSON.stringify({ choices: [{ message: { content }, finish_reason: 'stop' }] }))
  }))
  const fetchLocal = globalThis.fetch
  const destinations = new Set()
  t.mock.method(globalThis, 'fetch', (input, options) => {
    const target = new URL(input)
    destinations.add(target.origin)
    if (target.origin !== gateway && target.origin !== url) throw Error('Unexpected external request')
    return fetchLocal(input, options)
  })
  const url = await listen(t, service(gateway + '/v1', 'test'))
  const html = await (await fetch(url)).text()
  const headers = { 'X-MagProbe': html.match(/'X-MagProbe': '([^']+)'/)[1] }
  assert.equal((await fetch(url + '/models')).status, 403)
  const list = await fetch(url + '/models', { headers })
  assert.deepEqual((await list.json()).models, ['demo/error', 'demo/test'])
  const run = id => fetch(url + '/detect?model=' + id, { method: 'POST', headers })
  assert.equal((await run('unknown')).status, 400)
  const ranked = await (await run('demo/test')).json()
  assert.equal(ranked.used, 3)
  assert.equal(ranked.status, 'Inconclusive')
  assert.deepEqual(ranked.candidates, [])
  assert.deepEqual(requests, Array(3).fill('demo/test'))
  const failure = await (await run('demo/error')).json()
  assert.equal(failure.status, 'Request failed')
  assert.deepEqual(failure.candidates, [])
  assert.deepEqual(destinations, new Set([url, gateway]))
})

test('a scored round preserves all candidates', () => {
  const results = Array.from({ length: 6 }, (_, i) => ({ model: 'model-' + i, probability: 0.5 ** (i + 1) }))
  const result = summarize({
    analysis: { decision: 'scored', used_outputs: 3, results },
    samples: Array(3).fill({ state: 'complete' })
  })
  assert.equal(result.candidates.length, 6)
  assert.deepEqual(result.candidates[0], { name: 'model-0', family: '', probability: 0.5 })
})

test('partial results retain the ranking without confidence', () => {
  const result = summarize({
    analysis: { decision: 'partial', used_outputs: 2, results: [{ model: 'demo', probability: 0.8 }] },
    samples: [{ state: 'complete' }, { state: 'failed' }, { state: 'complete' }]
  })
  assert.equal(result.candidates[0].probability, null)
  assert.equal(result.used, 2)
  assert.equal(result.failed, 1)
})
