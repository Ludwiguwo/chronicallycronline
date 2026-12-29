import { marketFile } from '#market-file'
import { gunzipSync } from 'node:zlib'

export const labelLanguages = ['de', 'fr', 'es', 'ru', 'pt', 'jp', 'kr', 'th', 'cn', 'tw', 'tr']
// A separate label index never supplies prices or availability. A missing
// translation leaves the canonical English name from the selected market.
export function labelIndex(rows, lang, asOf) {
  if (!labelLanguages.includes(lang) || !Array.isArray(rows) || !Number.isSafeInteger(asOf) || asOf <= 0)
    throw new Error('Invalid item labels')
  const names = {}
  for (const row of rows) {
    const value = typeof row?.name === 'string' ? row.name.trim() : ''
    if (
      !Number.isSafeInteger(row?.id) ||
      row.id <= 0 ||
      row.id > 999999999 ||
      !value ||
      value.length > 280 ||
      value === 'NONAME' ||
      /[\x00-\x1f]/.test(value)
    )
      continue
    if (names[row.id] && names[row.id] !== value) throw new Error('Conflicting item labels')
    names[row.id] = value
  }
  if (Object.keys(names).length < 5000) throw new Error('Incomplete name index')
  return { lang, asOf, names }
}
const loaded = new Map()
export async function readLabels(lang) {
  if (!labelLanguages.includes(lang)) return null
  if (!loaded.has(lang)) {
    loaded.set(
      lang,
      marketFile('labels-' + lang)
        .then((data) => {
          const response = JSON.parse(gunzipSync(data).toString())
          if (response.lang !== lang) return null
          const pairs = Object.entries(response.names).map(([id, name]) => ({ id: Number(id), name }))
          return labelIndex(pairs, lang, response.asOf)
        })
        .catch(() => null),
    )
  }
  return loaded.get(lang)
}
