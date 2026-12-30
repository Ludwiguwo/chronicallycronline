import type { SessionPins } from './preferences'
import type { RunDetails } from '../session'
import art from './data/buffArt.json' with { type: 'json' }

export type DropBuff = {
  id: string
  name: string
  image: string
  rate: number
  amount: number
  family?: string
  mark?: string
  extra?: boolean
  flag?: 'blue' | 'green'
  exempt?: boolean
  disabledImage?: string
}
export function buffImage(code: number | string) {
  return (art as Record<string, string>)[typeof code === 'number' ? code + '.png' : code] ?? ''
}
function buff(
  id: string,
  name: string,
  src: number | string,
  rate: number,
  amount = 0,
  family?: string,
  mark?: string,
): DropBuff {
  return {
    id,
    name,
    image: typeof src === 'string' && src.includes('/') ? src : buffImage(src),
    rate,
    amount,
    family,
    mark,
  }
}
const grades = ['I', 'II', 'III', 'IV', 'V']
const planner = (file: string) => '/gear/buffs/' + file + '.webp'
const gear = (id: number) => '/gear/items/' + id + '.webp'
// Families describe mutually exclusive choices. Drop Amount affects the loot
// gauge projection only. Never multiply a user's observed quantities.
function outsideLimit(effect: DropBuff): DropBuff {
  return { ...effect, exempt: true }
}
function arsha(id: string, name: string, flag: 'blue' | 'green'): DropBuff {
  return { ...outsideLimit(buff(id, name, 77, 50, 0, 'server')), flag }
}
export const standardBuffs: DropBuff[] = [
  buff('scroll1', 'Item Collection Increase Scroll · Lv. 1', 1, 100, 50, 'scroll'),
  {
    ...buff('scroll2', 'Item Collection Increase Scroll · Lv. 2', 2, 100, 100, 'scroll'),
    disabledImage: buffImage('2_disabled.png'),
  },
  buff('kama', 'Blessing of Kamasylve', '00017081.webp', 20),
  buff('security', 'Old Moon Treaty Token', 37, 5),
  buff('fox', 'Arctic Fox · Tier 5', '00046868.webp', 5),
  buff('girin', "Girin's Tear", '00015239_3.webp', 10, 0, 'primordial'),
  ...grades.map((grade, i) =>
    buff(
      'tent' + (i + 1),
      'Tent · Adventurer’s Luck ' + grade,
      'pioneerstime_dropup.webp',
      10 * (i + 1),
      0,
      'tent',
      grade,
    ),
  ),
  buff('bonghwang', "Bonghwang's Tear", 40, 5, 0, 'primordial'),
  outsideLimit(buff('earth', 'Blessing of the Morning (20%)', 46, 20)),
  buff('heroes', 'Ode to Heroes of Yore', 77, 10),
  buff('dropEvent', 'Item drop rate event · 50%', 36, 50, 0, 'event'),
  arsha('arsha', 'Arsha server', 'blue'),
  arsha('anonymous', 'Arsha · Anonymous', 'green'),
  outsideLimit(buff('castle', 'Territory occupation', 30, 50)),
  buff('coin', 'Golden Blessing of Agris', '00752310.webp', 0, 100),
  buff('oldmoon', 'Blessing of Old Moon Scroll', '000175723.webp', 100, 0, 'scrollBonus'),
  buff('dropEvent100', 'Item drop rate event · 100%', 50, 100, 0, 'event'),
  buff('supreme', 'Supreme Old Moon Scroll', '00750612.webp', 50, 0, 'scrollBonus'),
  buff('scrollJ', 'J’s Special Scroll', 3, 100, 0, 'scrollBonus'),
  buff('battlefield', 'Scroll of the Glorious Battlefield', 4, 100, 0, 'scrollBonus'),
  buff('scroll50', 'Item Drop Rate Increase Scroll · 50%', 34, 50, 0, 'scrollBonus'),
  ...grades.map((grade, i) =>
    buff('war' + (i + 1), 'Node War Benefit ' + grade, 61 + i, 5 * (i + 1), 0, 'nodeWar', grade),
  ),
  buff('night', 'Night time', 38, 10),
  buff('fortuna', 'Blessing of Fortuna', '00065121.webp', 10, 0, 'guild'),
  buff('generous', 'Generous Blessing of Fortuna', '00065121.webp', 30, 0, 'guild'),
  buff('edana', 'Edana’s Blessing', 39, 100),
  buff('blackwings', '[Event] Heart of Black Wings', planner('inhouse_dpfo_furry_dragon_deco_02'), 50),
]
export const eventBuffs: DropBuff[] = [
  buff('valor', '[Event] Divine Blessing of Valor', planner('01000407'), 50),
  buff('ellie', '[Event] Ellie’s Magical Elixir', '00752450.webp', 20),
  buff('feast', 'Traditional Tea & Snacks', '00820853.webp', 100, 0, 'feast'),
  buff('blessingAgris', 'Blessing of Agris Scroll', planner('000890109'), 50, 0, 'scrollBonus'),
  buff('tteok', 'Assorted Tteok', gear(821139), 50, 0, 'feast'),
  buff('special', 'Great Adventure Scroll', '000890587.webp', 200, 0, 'scrollBonus'),
  buff('peach', '[Event] Sweet Peach', planner('01000258'), 20),
  buff('growth', '[Event] Leap of Growth', planner('00768436'), 10),
  buff('foxfire', '[Event] Foxfire', planner('00768898'), 15),
  buff('grim', '[Event] Grim Reaper’s Resolve (Combat)', '01000942.webp', 30),
  buff('sunset', '[Event] Terrmian Sunset', planner('01000269'), 20),
  buff('luck', '[Scroll] Adventurer’s Luck V', planner('00761895'), 50, 0, 'tent'),
  buff('book', 'Ancient Book of Combat (7 Days)', planner('00616406'), 20),
  buff('dragon', '[Event] Dragon King’s Hyangon Wine', planner('000760681'), 20),
  buff('whiskey', '[Event] Wild Bourbon Whiskey', planner('00016629'), 20),
  buff('gm1', "GM's Blessing 1", planner('00015993'), 2.5, 0, 'gm'),
  buff('gm2', "GM's Blessing 2", planner('00015994'), 2.5, 0, 'gm'),
  buff('gm3', "GM's Blessing 3", planner('00015995'), 2.5, 0, 'gm'),
  buff('scroll100', 'Item Drop Rate Increase Scroll · 100%', 4, 100, 0, 'scrollBonus'),
].map((row) => ({ ...row, extra: true }))
export const defaultEventPins = eventBuffs.slice(0, 10).map((item) => item.id)
export const buffMap = new Map<string, DropBuff>([...standardBuffs, ...eventBuffs].map((b) => [b.id, b]))
export function selectedScroll(ids: string[] = []) {
  return ids.includes('scroll2') ? 2 : ids.includes('scroll1') ? 1 : 0
}
export function activeEffects(details: RunDetails): DropBuff[] {
  return [
    ...buffMap.values(),
    ...(details.customBuffs ?? []).filter((b) => !buffMap.has(b.id)).map((b) => ({ ...b, image: '', extra: true })),
  ]
}
export function displayedBuffs(meta: RunDetails, settings: SessionPins) {
  // Keep a saved effect's own label and bonus if its shortcut changes or
  // disappears. Only a selected custom shortcut enters the session.
  const active = new Set(meta.buffs)
  const all = activeEffects(meta)
  const byId = new Map(all.map((b) => [b.id, b]))
  for (const row of settings.custom) if (!byId.has(row.id)) byId.set(row.id, { ...row, image: '', extra: true })
  const keys = new Set([
    ...settings.pins,
    ...all.filter((b) => b.extra && (active.has(b.id) || !buffMap.has(b.id))).map((b) => b.id),
  ])
  return [...standardBuffs, ...Array.from(keys, (id) => byId.get(id)).filter((b): b is DropBuff => !!b?.extra)]
}
export function changeBuff(ids: string[], buff: DropBuff) {
  if (ids.includes(buff.id)) return ids.filter((id) => id !== buff.id)
  return [...ids.filter((id) => !buff.family || buffMap.get(id)?.family !== buff.family), buff.id]
}
export function rateFor(m: RunDetails, agris: boolean) {
  const selected = new Set(m.buffs)
  const rows = activeEffects(m).filter((b) => selected.has(b.id))
  const fromCrystal = rows.some((b) => b.family === 'primordial') ? 0 : (m.crystalRate ?? 0)
  const buffs = rows.reduce((n, b) => n + b.rate, 0)
  const node = (m.node ?? 0) * 0.5
  const bonuses =
    (m.baseRate ?? 0) + (m.ecology ?? 0) + (m.fame ? 10 : 0) + (m.additionalRate ?? 0) + node + fromCrystal
  const raw = Math.round((buffs + bonuses) * 10000) / 10000
  // Node investment, Arsha, territory control and the Earth blessing are
  // outside the normal 300% limit. A recorded total can always override it.
  const outside = rows.reduce((n, b) => n + (b.exempt ? b.rate : 0), node)
  const cap = Math.min(400, 300 + outside)
  const amount = rows.reduce((n, b) => n + b.amount, 0) + (agris ? 300 : 0) + (m.additionalAmount ?? 0)
  return { raw, rate: Math.max(0, Math.min(cap, raw)), cap, amount, bonuses, buffs, fromCrystal, node }
}
