import { bossSpawns, day, groupSpawns } from '../features/boss/schedule'

export function clockLabel(time: string, format: '12' | '24') {
  if (format === '24') return time
  const [hour, minute] = time.split(':')
  const h = Number(hour)
  return (h % 12 || 12) + ':' + minute + (h < 12 ? ' AM' : ' PM')
}

// Preserve simultaneous bosses. A three-week window covers three slots
// even when the only selected boss has one scheduled appearance each week.
export function bossSlots(region: string, now: number, selected?: string[]) {
  if (selected && !selected.length) return []
  const end = now + (selected ? 22 : 2) * day
  const spawns = bossSpawns(region, now + 1, end).filter((b) => !selected || selected.includes(b.name))
  return groupSpawns(spawns)
    .slice(0, 3)
    .map(({ at, items }) => ({ at, names: items.map((b) => b.name) }))
}
