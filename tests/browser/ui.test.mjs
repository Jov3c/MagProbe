import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'
import { listen, startPlugin } from '../fixtures.mjs'

let browser
before(async () => {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL })
})
after(() => browser?.close())

async function open(t, onSample) {
  const gateway = await listen(t, createServer(async (req, res) => {
    if (req.url === '/v1/models') {
      const data = ['demo/alpha', 'demo/beta', 'other/gamma'].map(id => ({ id }))
      return res.end(JSON.stringify({ data }))
    }
    let body = ''
    for await (const chunk of req) body += chunk
    onSample(JSON.parse(body).model, res)
  }))
  const url = await startPlugin(t, gateway)
  const page = await browser.newPage()
  t.after(() => page.close())
  page.setDefaultTimeout(5000)
  await page.goto(url)
  await page.waitForSelector('#run:enabled')
  return page
}

test('language survives reloading and arrow keys select the highlighted model', async t => {
  const page = await open(t)
  assert.equal(await page.inputValue('#language'), 'zh-CN')
  await page.selectOption('#language', 'en')
  await page.waitForSelector('#language:enabled')
  await page.reload()
  await page.waitForSelector('#run:enabled')
  assert.equal(await page.inputValue('#language'), 'en')
  await page.click('#model')
  await page.waitForSelector('#search:focus')
  await page.keyboard.press('ArrowDown')
  assert.equal(await page.innerText('#choices [aria-current]'), 'beta')
  await page.keyboard.press('Enter')
  assert.equal(await page.innerText('#selected'), 'beta')
})

test('keyboard provider changes discard the previous model options', async t => {
  const page = await open(t)
  await page.click('#model')
  await page.waitForSelector('#search:focus')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('ArrowDown')
  assert.equal(await page.inputValue('#provider'), 'other')
  assert.equal(await page.isVisible('#menu'), false)
  assert.equal(await page.locator('#model').evaluate(button => button.value), 'other/gamma')
  await page.click('#model')
  const choices = page.locator('#choices [role=option]')
  await choices.first().waitFor()
  assert.deepEqual(await choices.allTextContents(), ['gamma'])
})

test('keyboard run locks the requested model and streams without TextDecoderStream', { timeout: 10000 }, async t => {
  const calls = []
  const first = Promise.withResolvers()
  const page = await open(t, (model, res) => {
    calls.push(model)
    if (calls.length === 1) first.resolve(res)
    else res.writeHead(429).end('{}')
  })
  await page.evaluate(() => { window.TextDecoderStream = undefined })
  await page.click('#model')
  await page.waitForSelector('#search:focus')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab')
  assert.equal(await page.locator('#run:focus').count(), 1)
  await page.keyboard.press('Enter')
  await page.waitForSelector('#steps .waiting')
  assert.equal(await page.isVisible('#menu'), false)
  assert.equal(await page.isDisabled('#model'), true)
  assert.equal(await page.isDisabled('#provider'), true)
  const response = await first.promise
  response.writeHead(429).end('{}')
  await page.waitForSelector('#results')
  assert.deepEqual(calls, Array(3).fill('demo/alpha'))
  assert.match(await page.innerText('#target'), /demo\/alpha/)
  assert.equal(await page.isEnabled('#model'), true)
})

test('a broken progress frame aborts the in-flight sample', { timeout: 10000 }, async t => {
  const started = Promise.withResolvers()
  const closed = Promise.withResolvers()
  const calls = []
  const page = await open(t, (model, res) => {
    calls.push(model)
    res.once('close', closed.resolve)
    started.resolve()
  })
  await page.exposeFunction('sampleStarted', () => started.promise)
  await page.evaluate(() => {
    const request = window.fetch
    window.fetch = async (...args) => {
      const response = await request(...args)
      await window.sampleStarted()
      return response
    }
    const parse = JSON.parse
    JSON.parse = line => line.includes('"states"') ? parse('{') : parse(line)
  })
  await page.click('#run')
  await page.waitForSelector('#message.error')
  await closed.promise
  assert.deepEqual(calls, ['demo/alpha'])
  assert.equal(await page.isEnabled('#run'), true)
  assert.equal(await page.isVisible('#results'), false)
})

test('partial and uncalibrated rankings differ and results for another model are rejected', async t => {
  const page = await open(t)
  await page.selectOption('#language', 'en')
  const result = {
    model: 'demo/alpha', decision: 'partial', used: 2, failed: 1,
    states: ['complete', 'failed', 'complete'], issues: [null, 'timeout', null],
    candidates: [{ name: 'Test candidate', family: 'Test', probability: null }]
  }
  await page.route('**/detect?*', route => route.fulfill({
    contentType: 'application/x-ndjson', body: JSON.stringify({ result }) + '\n'
  }))
  await page.click('#run')
  await page.waitForSelector('#results')
  assert.match(await page.innerText('#notice'), /three valid samples/i)
  assert.equal(await page.isVisible('#score'), false)

  Object.assign(result, {
    decision: 'scored', used: 3, failed: 0, states: Array(3).fill('complete'), issues: Array(3).fill(null)
  })
  await page.click('#run')
  await page.locator('#notice').filter({ hasText: /calibration/i }).waitFor()
  assert.equal(await page.isVisible('#score'), false)

  result.model = 'demo/beta'
  await page.click('#run')
  await page.waitForSelector('#message.error')
  assert.equal(await page.isVisible('#results'), false)
})
