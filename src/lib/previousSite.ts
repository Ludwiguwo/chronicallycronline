// The previous site used hash routes and browser-only records. Never import
// those private values into a player account just because the origin matches.
const paths = new Map(
  Object.entries({
    home: '/',
    bosses: '/boss-timer',
    events: '/events',
    tasks: '/checklist',
    weekly: '/checklist',
    outfits: '/pearl-items',
    market: '/market',
    tax: '/market',
    grind: '/grind-tracker/user/summary',
    spots: '/grind-tracker/best-grind-spots',
    gear: '/character/default',
    enhance: '/enhancing-simulator',
    crons: '/cron-stones-cost',
    caphras: '/caphras-calculator',
    recipes: '/exchanges',
    imperial: '/imperial-crates',
    workers: '/tools',
    horses: '/tools',
    barter: '/tools',
    energy: '/tools',
  }),
)

export function previousRoute(hash: string) {
  const match = /^#\/([a-z]+)(?:\?(.*))?$/.exec(hash)
  if (!match) return
  const [, tool, query] = match
  const path = paths.get(tool)
  if (tool !== 'market') return path
  const params = new URLSearchParams(query)
  const id = params.get('id')
  const sid = params.get('sid') || '0'
  if (id && /^[1-9]\d{0,8}$/.test(id) && /^\d{1,2}$/.test(sid)) return '/market/item/' + id + '/' + sid
  if (params.get('favorites') === '1') return '/market/favorites'
  return path
}

const profileKey =
  /^cc\.v1\.(pins|region|theme|name|events\.(?:eu|na)|market\.bonus|(?:watch|grind|gear|workers|horses|barter|energy|tasks|enhance|enhanceTarget|crons|caphras|craft)\.(?:eu|na|sea|kr|ru|sa|th|console_eu|console_na))$/
const receiptKey = /^cc\.removal\.v1\.(eu|na|sea|kr|ru|sa|th|console_eu|console_na)\.([0-9a-f]{64})$/

export function previousSaves(storage: Storage) {
  const data: Record<string, unknown> = {}
  const receipts: { id: string; key: string; label: string }[] = []
  for (let i = 0; i < storage.length; i++) {
    const id = storage.key(i) ?? ''
    const profile = profileKey.exec(id)
    const receipt = receiptKey.exec(id)
    if (!profile && !receipt) continue
    const raw = storage.getItem(id)
    if (raw === null) continue
    let value
    try {
      value = JSON.parse(raw)
    } catch {
      value = raw
    }
    if (profile) data[profile[1]] = value
    if (receipt) {
      const spot = value?.sample?.spot
      const label = receipt[1].toUpperCase() + (typeof spot === 'string' ? ' · ' + spot.slice(0, 70) : '')
      receipts.push({ id, key: receipt[2], label })
    }
  }
  return { backup: { app: 'ChronicallyCronline', version: 1, data }, receipts }
}
