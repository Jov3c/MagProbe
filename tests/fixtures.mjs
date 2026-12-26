import { once } from 'node:events'
import { mkdtempDisposable } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { service } from '../src/service.ts'

export async function listen(t, server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })
  return 'http://127.0.0.1:' + server.address().port
}

export async function startPlugin(t, gateway) {
  const config = await mkdtempDisposable(join(tmpdir(), 'magprobe-'))
  t.after(() => config.remove())
  return listen(t, service(gateway + '/v1', 'test', config.path))
}
