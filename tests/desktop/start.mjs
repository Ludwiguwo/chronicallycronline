// Run the built app on loopback with isolated state and dated data fallbacks.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'cronline-desktop-'))
process.env.DATA_DIR = dir
process.env.PORT = '4289'
process.env.HOST = '127.0.0.1'
for (const name of ['DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET', 'PUBLIC_ORIGIN', 'TRUST_PROXY'])
  delete process.env[name]
process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
globalThis.fetch = async () => {
  throw new Error('Tests use publisher and market snapshots')
}
await import('../../server/index.mjs')
