import { calculate, type Build } from './build'
import { railStats, statRowKey, type Contribution } from './railModel'
import { statKeys, statNames } from './stats'

const lowerValues = new Set<string>([
  ...statKeys.filter((k) => k.startsWith('target')).map((k) => statNames[k]),
  statNames.fall,
  statNames.autoFish,
  statNames.cookTime,
  statNames.alchemyTime,
  statNames.harvestTime,
  'Gathering Time',
  'Fort Repair Time Reduction',
])

function pairContributions(left: Contribution[], right: Contribution[]) {
  // Class and skill names can coincide even when their artwork differs.
  const index = (list: Contribution[]) => new Map(list.map((p) => [JSON.stringify([p.name, p.icon, p.image]), p]))
  const a = index(left)
  const b = index(right)
  return [...new Set([...a.keys(), ...b.keys()])].map((key) => {
    const l = a.get(key)
    const r = b.get(key)
    const { name, icon, image } = (l ?? r)!
    return {
      key,
      item: { name, id: icon, art: image },
      left: l?.value ?? 0,
      right: r?.value ?? 0,
    }
  })
}

// Each rail omits its own zero totals. Align by group and stat, never by
// row index. A mixed pair also compares defense and weapon values.
export function compareSources(left: Build, right: Build) {
  const mixed = (left.kind === 'life') !== (right.kind === 'life')
  // The guest comparison displays floored equipment totals but calculates
  // signed differences before truncating a weapon's half-point.
  const groups = (b: Build) => {
    const summary=calculate(b)
    const raw = new Map(railStats(b, summary, true,mixed||b.kind!=='life').flatMap(g=>g.rows.map(r=>[g.name+'/'+statRowKey(r),r.value] as const)))
    return new Map(railStats(b, summary,false,mixed||b.kind!=='life').map((group) => [group.name, new Map(group.rows.map((r) =>
      [statRowKey(r), {...r,raw:raw.get(group.name+'/'+statRowKey(r))??r.value}]))]))
  }
  const a = groups(left)
  const b = groups(right)
  const rows = [...new Set([...a.keys(), ...b.keys()])].flatMap((group) => {
    const first = a.get(group)
    const second = b.get(group)
    const names = new Set([...(first?.keys() ?? []), ...(second?.keys() ?? [])])
    return [...names].map((name) => {
      const l = first?.get(name)
      const r = second?.get(name)
      return {
        group,
        name: (l ?? r)!.name,
        lower: lowerValues.has(name),
        delta: Number(((l?.raw??0)-(r?.raw??0)).toFixed(6)),
        left: l?.value ?? 0,
        right: r?.value ?? 0,
        suffix: (l ?? r)!.unit,
        parts: pairContributions(l?.parts ?? [], r?.parts ?? []),
      }
    })
  })
  return { rows, mixed }
}
