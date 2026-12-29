import { env } from 'cloudflare:workers'

export async function marketFile(name) {
  const response = await env.ASSETS.fetch('https://static.invalid/market-data/' + name + '.bin')
  if (!response.ok) throw new Error('Regional snapshot unavailable')
  return Buffer.from(await response.arrayBuffer())
}
