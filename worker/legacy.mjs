// Previous releases issued private withdrawal receipts for anonymous grind
// samples. Keep honoring them without accepting new uploads to the old pool.
export async function withdraw(request, db) {
  const respond = (status, error) =>
    Response.json(error ? { error } : { ok: true }, { status, headers: { 'Cache-Control': 'no-store' } })
  if (request.method !== 'DELETE') return respond(410, 'The previous sampling service is closed.')
  const invalid = () => respond(400, 'Invalid removal key.')
  if (
    !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') ?? '') ||
    !request.body ||
    new URL(request.url).search
  )
    return invalid()
  let key
  try {
    let size = 0
    const chunks = []
    for await (const chunk of request.body) {
      size += chunk.length
      if (size > 8192) return respond(413, 'Request too large.')
      chunks.push(chunk)
    }
    const value = JSON.parse(Buffer.concat(chunks).toString())
    if (Object.keys(value).length !== 1 || typeof value.key !== 'string' || !/^[0-9a-f]{64}$/.test(value.key))
      return invalid()
    key = value.key
  } catch {
    return invalid()
  }
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
    const receipt = Buffer.from(digest).toString('hex')
    // Old uploads have stopped. Only issue a tombstone for an existing row,
    // so random strings cannot rotate or fill the old withdrawal table.
    await db
      .prepare('INSERT OR IGNORE INTO grind_pool_withdrawn(receipt) SELECT receipt FROM grind_pool WHERE receipt=?')
      .bind(receipt)
      .run()
    return respond(200)
  } catch {
    return respond(503, 'Try again later. Keep your removal key.')
  }
}
