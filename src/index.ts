import { once } from 'node:events'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { service } from './service.ts'

const env = process.env
const addr = env.MAGPIE_ADDR || '127.0.0.1:3425'
const gateway = new URL(addr.includes('://') ? addr : 'http://' + addr)
gateway.hostname = '127.0.0.1'
const config = env.XDG_CONFIG_HOME || env.APPDATA || join(homedir(), '.config')
const server = service(gateway.origin + '/v1', env.MAGPIE_KEY || '', join(config, 'magprobe'))

async function start(value?: number | string) {
  if (server.listening) return {}
  const option = typeof value === 'string' && /^\+?\d+$/.test(value.trim()) ? Number(value) : value
  const port = typeof option === 'number' && Number.isInteger(option) && option > 0 && option <= 65535 ? option : 3497
  const ready = once(server, 'listening')
  server.listen(port, '127.0.0.1')
  await ready
  return {}
}

if (import.meta.main) await start()

export default {
  id: 'magprobe',
  server: (_input: unknown, options?: { port?: number | string }) => start(options?.port)
}
