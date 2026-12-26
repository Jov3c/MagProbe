import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { summarize } from '../src/detector.ts'
import { listen, startPlugin } from './fixtures.mjs'

async function openPlugin(t, gateway) {
  const url = await startPlugin(t, gateway)
  const html = await (await fetch(url)).text()
  const headers = { 'X-MagProbe': html.match(/'X-MagProbe': '([^']+)'/)[1] }
  const run = (id, signal) => fetch(url + '/detect?model=' + id, { method: 'POST', headers, signal })
  return { url, headers, run }
}

async function readRound(response) {
  assert.equal(response.headers.get('content-type'), 'application/x-ndjson')
  const lines = (await response.text()).trim().split('\n').map(line => JSON.parse(line))
  assert.deepEqual(lines[0].states, ['waiting', 'queued', 'queued'])
  const { result } = lines.at(-1)
  assert.deepEqual(lines.at(-2).states, result.states)
  return result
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
  const { url, headers, run } = await openPlugin(t, gateway)
  const fetchLocal = globalThis.fetch
  const destinations = new Set()
  t.mock.method(globalThis, 'fetch', (input, options) => {
    const target = new URL(input)
    destinations.add(target.origin)
    if (target.origin !== gateway && target.origin !== url) throw Error('Unexpected external request')
    return fetchLocal(input, options)
  })
  assert.equal((await fetch(url + '/models')).status, 403)
  const list = await fetch(url + '/models', { headers })
  assert.deepEqual((await list.json()).models, ['demo/error', 'demo/test'])
  assert.equal((await run('unknown')).status, 400)
  const ranked = await readRound(await run('demo/test'))
  assert.equal(ranked.model, 'demo/test')
  assert.equal(ranked.used, 3)
  assert.equal(ranked.status, 'Inconclusive')
  assert.deepEqual(ranked.candidates, [])
  assert.deepEqual(requests, Array(3).fill('demo/test'))
  const failure = await readRound(await run('demo/error'))
  assert.equal(failure.status, 'Request failed')
  assert.deepEqual(failure.issues, ['auth', 'auth', 'auth'])
  assert.deepEqual(failure.candidates, [])
  assert.deepEqual(destinations, new Set([url, gateway]))
})

test('sample issues distinguish throttling, refusals and invalid replies without exposing response text', async t => {
  let calls = 0
  const gateway = await listen(t, createServer((req, res) => {
    if (req.url === '/v1/models') {
      res.end(JSON.stringify({ data: [{ id: 'demo' }] }))
      return
    }
    calls++
    if (calls === 1) {
      res.writeHead(429).end('private response')
      return
    }
    const message = calls === 2 ? { refusal: 'private refusal' } : { content: 'private reply' }
    res.end(JSON.stringify({ choices: [{ message, finish_reason: 'stop' }] }))
  }))
  const { url, headers, run } = await openPlugin(t, gateway)
  await (await fetch(url + '/models', { headers })).json()
  const response = await run('demo')
  assert.doesNotMatch(await response.clone().text(), /private/)
  const result = await readRound(response)
  assert.deepEqual(result.issues, ['rateLimit', 'refused', 'invalid'])
  assert.equal(result.used, 0)
  assert.notEqual(result.decision, 'scoring_error')
})

test('model listing and detection refuse gateway redirects', async t => {
  let followed = false
  const target = await listen(t, createServer((req, res) => {
    followed = true
    res.end('{}')
  }))
  let listOnce = true
  const gateway = await listen(t, createServer((req, res) => {
    if (listOnce && req.url === '/v1/models') {
      listOnce = false
      res.end(JSON.stringify({ data: [{ id: 'demo' }] }))
      return
    }
    res.writeHead(307, { Location: target }).end()
  }))
  const { url, headers, run } = await openPlugin(t, gateway)
  const list = async () => (await fetch(url + '/models', { headers })).json()
  assert.deepEqual((await list()).models, ['demo'])
  assert.equal((await readRound(await run('demo'))).failed, 3)
  assert.ok((await list()).error)
  assert.equal(followed, false)
})

test('cancelling a live sample stops the round', { timeout: 5000 }, async t => {
  const started = Promise.withResolvers()
  const closed = Promise.withResolvers()
  let calls = 0
  const gateway = await listen(t, createServer((req, res) => {
    if (req.url === '/v1/models') {
      res.end(JSON.stringify({ data: [{ id: 'demo' }] }))
      return
    }
    calls++
    started.resolve()
    res.on('close', closed.resolve)
  }))
  const { url, headers, run } = await openPlugin(t, gateway)
  await (await fetch(url + '/models', { headers })).json()
  const controller = new AbortController()
  const response = await run('demo', controller.signal)
  const reader = response.body.getReader()
  const first = await reader.read()
  assert.match(new TextDecoder().decode(first.value), /"waiting"/)
  await started.promise
  assert.equal((await run('demo')).status, 409)
  controller.abort()
  await closed.promise
  assert.equal(calls, 1)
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

test('a scoring error preserves valid samples and reports no prediction', () => {
  const result = summarize({
    analysis: null,
    error: 'Scoring failed. Check that the reference bank and detector files are valid.',
    samples: [{ state: 'complete' }, { state: 'truncated' }, { state: 'complete' }]
  })
  assert.equal(result.decision, 'scoring_error')
  assert.equal(result.used, 3)
  assert.deepEqual(result.issues, [null, null, null])
  assert.deepEqual(result.candidates, [])
})

test('transport errors map to stable issue codes', () => {
  const result = summarize({
    analysis: null,
    samples: ['Timed out after 120s', 'fetch failed', 'HTTP 500: unknown'].map(error => ({ state: 'failed', error }))
  })
  assert.deepEqual(result.issues, ['timeout', 'network', 'upstream'])
})
