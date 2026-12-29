import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { detect } from './detector.ts'

const asset = (name: string) => readFileSync(new URL('../page/' + name, import.meta.url), 'utf8')
const page = asset('app.html').replace('/* styles */', asset('app.css')).replace('/* script */', asset('app.js'))

export function service(baseUrl: string, key: string, configDir: string) {
  const token = randomUUID()
  const preference = join(configDir, 'language')
  let models = new Set<string>()
  let active = false
  return createServer(async (req, res) => {
    if (req.headers.host !== '127.0.0.1:' + req.socket.localPort) {
      res.writeHead(403).end()
      return
    }
    const url = new URL(req.url!, 'http://localhost')
    res.setHeader('Cache-Control', 'no-store')
    if (req.method === 'GET' && url.pathname === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      const language = await readFile(preference, 'utf8').catch(() => null)
      const html = page.replace('MAGPROBE_TOKEN', token)
      res.end(language === 'en' ? html.replace('lang="zh-CN"', 'lang="en"') : html)
      return
    }
    res.setHeader('Access-Control-Allow-Origin', 'null')
    res.setHeader('Access-Control-Allow-Headers', 'X-MagProbe')
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end()
      return
    }
    if (req.headers['x-magprobe'] !== token) {
      res.writeHead(403).end()
      return
    }
    res.setHeader('Content-Type', 'application/json')
    if (req.method === 'GET' && url.pathname === '/bank') {
      try {
        const file = new URL('../dist/data/unified_bank.json', import.meta.url)
        const { built_at, models } = JSON.parse(await readFile(file, 'utf8'))
        res.end(JSON.stringify({ built_at, models }))
      } catch {
        res.writeHead(503).end()
      }
      return
    }
    if (req.method === 'POST' && url.pathname === '/language') {
      const language = url.searchParams.get('value')
      if (language !== 'zh-CN' && language !== 'en') {
        res.writeHead(400).end()
        return
      }
      try {
        await mkdir(configDir, { recursive: true })
        await writeFile(preference, language)
        res.writeHead(204).end()
      } catch {
        res.writeHead(500).end()
      }
      return
    }
    if (req.method === 'GET' && url.pathname === '/models') {
      try {
        const response = await fetch(baseUrl + '/models', {
          headers: key ? { Authorization: 'Bearer ' + key } : {},
          redirect: 'error',
          signal: AbortSignal.timeout(10000)
        })
        if (!response.ok) {
          res.end(JSON.stringify({ error: 'Gateway returned HTTP ' + response.status }))
          return
        }
        const { data } = await response.json() as { data: { id: string }[] }
        models = new Set(data.map(m => m.id).filter(id => typeof id === 'string' && id))
        res.end(JSON.stringify({ models: [...models].sort() }))
      } catch {
        res.end(JSON.stringify({ error: 'Cannot load models. Check the Magpie gateway address and availability.' }))
      }
      return
    }
    const model = url.searchParams.get('model')
    if (req.method !== 'POST' || url.pathname !== '/detect' || !model || !models.has(model)) {
      res.writeHead(400).end()
      return
    }
    if (active) {
      res.writeHead(409).end()
      return
    }
    active = true
    const states = Array(3).fill('queued')
    const controller = new AbortController()
    res.on('close', () => controller.abort())
    res.setHeader('Content-Type', 'application/x-ndjson')
    res.setHeader('X-Accel-Buffering', 'no')
    try {
      const result = await detect(baseUrl, key || 'magpie', model, controller.signal, (index, state) => {
        if (controller.signal.aborted || states[index] === state) return
        states[index] = state
        res.write(JSON.stringify({ states }) + '\n')
      })
      res.end(JSON.stringify({ result: { model, ...result } }) + '\n')
    } catch {
      res.end(JSON.stringify({ error: 'Detection failed' }) + '\n')
    } finally {
      active = false
    }
  })
}
