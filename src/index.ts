import { service } from './service.ts'

const env = process.env
const addr = env.MAGPIE_ADDR || '127.0.0.1:3425'
const gateway = new URL(addr.includes('://') ? addr : 'http://' + addr)
gateway.hostname = '127.0.0.1'
const server = service(gateway.origin + '/v1', env.MAGPIE_KEY || '')

function start(port = 3497) {
  if (!server.listening) server.listen(port, '127.0.0.1')
  return {}
}

if (import.meta.main) start()

export default {
  id: 'magprobe',
  server: async (_input: unknown, options?: { port?: number }) => start(options?.port)
}
