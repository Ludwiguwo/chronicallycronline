import { rankName } from './gear'
import { getEquipment } from './equipment'
import { materials, type Prices } from './prices'
import { accumulate, emptyTotals, type RecordEntry } from './simulation'
import { snapshot } from './planning'

export const historyFilters = [
  { value: 'all', label: 'All outcomes' },
  { value: 'success', label: 'Successes' },
  { value: 'fail', label: 'Failures' },
  { value: 'down', label: 'Downgrades' },
  { value: 'anvil', label: 'Ancient Anvil' },
  { value: 'safe', label: 'Safe upgrades' },
]
export const historyProtection = [
  { value: 'all', label: 'Any Cron use' },
  { value: 'cron', label: 'Used Crons' },
  { value: 'none', label: 'No Crons used' },
]
export const defaultHistory = { outcome: 'all', protection: 'all', target: 'all', latest: false }
export type HistoryFilter = typeof defaultHistory
export const targetId = (event: RecordEntry) => event.gear + ':' + event.rank

export function historyTargets(entries: RecordEntry[]) {
  const targets = new Map<string, string>()
  for (const entry of entries) {
    const piece = getEquipment(entry.gear)
    targets.set(targetId(entry), rankName(piece, entry.rank) + ' ' + piece.name)
  }
  return [{ value: 'all', label: 'All upgrades' }, ...[...targets].map(([value, label]) => ({ value, label }))]
}

export function filterHistory(entries: RecordEntry[], filter: HistoryFilter) {
  const latestBatch = entries[0]?.batchId
  const matching = entries.filter((event) => {
    if (filter.latest && (!latestBatch || event.batchId !== latestBatch)) return false
    if (filter.target !== 'all' && targetId(event) !== filter.target) return false
    if ((filter.protection === 'none' && event.cron !== 0) || (filter.protection === 'cron' && event.cron === 0))
      return false
    switch (filter.outcome) {
      case 'success':
        return event.success
      case 'fail':
        return !event.success
      case 'down':
        return event.drop
      case 'anvil':
        return event.guaranteed
      case 'safe':
        return event.success && !event.guaranteed && event.chance === 100
      default:
        return true
    }
  })
  const totals = accumulate(emptyTotals, matching)
  const usage: Prices = {}
  let expected = 0,
    random = 0,
    wins = 0
  for (const event of matching) {
    usage[event.material] = (usage[event.material] ?? 0) + event.count
    if (event.chance < 100 && !event.guaranteed) {
      random++
      expected += event.chance / 100
      if (event.success) wins++
    }
  }
  if (totals.crons) usage.cron = (usage.cron ?? 0) + totals.crons
  if (totals.fragments) usage.memory = (usage.memory ?? 0) + totals.fragments
  if (totals.copies) usage.tuvalaCopy = (usage.tuvalaCopy ?? 0) + totals.copies
  // Conditioning on success or failure alone would bias a rate comparison.
  const odds =
    filter.outcome === 'all' && random
      ? { random, wins, expected, observed: (wins * 100) / random, meanChance: (expected * 100) / random }
      : undefined
  return { matching, totals, usage, odds }
}

export function previousSetup(event: RecordEntry) {
  if (!event.setup || event.setup.gear !== event.gear || event.setup.rank !== event.rank) return null
  return snapshot({ ...event.setup, stack: event.stack }, event.pity)
}

export function historyCSV(entries: RecordEntry[]) {
  const header = [
    'Attempt',
    'Region',
    'Gear',
    'Target',
    'Outcome',
    'Chance (%)',
    'Stack',
    'New stack',
    'Agris',
    'New Agris',
    'Crons',
    'Material',
    'Quantity',
    'Durability lost',
    'Memory Fragments',
    'Tuvala copies',
    'Silver',
    'Partial',
    'Rolled at (UTC)',
    'Batch start',
    'Artisan setting',
    'Attempt limit',
  ]
  const rows = entries.map((e) => {
    const gear = getEquipment(e.gear)
    return [
      e.id,
      e.region,
      gear.name,
      rankName(gear, e.rank),
      e.guaranteed ? 'Anvil' : e.success ? (e.chance === 100 ? 'Safe' : 'Success') : e.drop ? 'Downgrade' : 'Failure',
      e.chance,
      e.stack,
      e.stackAfter,
      e.pity,
      e.pityAfter,
      e.cron,
      materials[e.material]?.name,
      e.count,
      e.durability,
      e.fragments,
      e.copies ?? 0,
      e.cost,
      e.partial,
      e.at ? new Date(e.at).toISOString() : '',
      e.batchId,
      e.setup?.artisan,
      e.setup?.limit,
    ]
  })
  return (
    '\uFEFF' +
    [header, ...rows]
      .map((row) => row.map((v) => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(','))
      .join('\r\n')
  )
}
