import { caphrasCosts, caphrasStats, infused, pieces, type Grade } from '@/features/enhance/caphras'
import { gear as simulationGear, stepFor } from '@/features/enhance/gear'
import { dpBrackets, drBrackets } from '@/features/enhance/brackets'
import type { Gear, Piece } from './equipment'
import type { Stats } from './stats'

export const caphrasId = 721003
// Both percentage DR and flat DR have their own thresholds. The progress
// meter and upgrade page should stop at whichever one the build reaches first.
export const defenseMilestones = [...dpBrackets, ...drBrackets].sort(([a], [b]) => a - b)
// The shared calculator uses one representative weapon for each cost table.
const representatives: Record<string, number> = {
  kzarka: 10010,
  offin: 10010,
  dandelion: 14702,
  kutum: 10140,
  nouver: 10138,
}
const byId = new Map(pieces.map((p) => [p.id, p]))
export function caphrasDetails(g: Gear | undefined, p: Piece) {
  if (!g || !g.caphras && g.family !== 'Boss' || p.level < 3 || p.level > 5) return
  const boss = /Kzarka|Offin|Dandelion|Dragon Slayer|Kutum|Nouver/.test(g.name)
  const blue = g.grade===3||/Akum|Lemoria|Liverto/.test(g.name)
  const fallback=g.type==='sub'?boss?10140:10102:
    g.type==='main'||g.type==='awake'?boss?(g.type==='main'?10010:14702):blue?10009:10005:
      g.family==='Boss'?11101:blue?11071:10934
  const representative = byId.get(g.id ?? representatives[g.key])??byId.get(fallback)
  if (!representative) return
  const grade: Grade = p.level === 3 ? 'TRI' : p.level === 4 ? 'TET' : 'PEN'
  const costs = caphrasCosts[representative.cost][grade]
  const c = p.caphras ?? 0
  const v = caphrasStats(representative, grade, c)
  const stats: Stats = {
    [g.type === 'main' || g.type === 'awake' ? g.type : 'sheet']: v.AP ?? 0,
    accuracy: v.Accuracy ?? 0,
    dp: v.DP ?? 0,
    hp: v.HP ?? 0,
    resource: v['MP / WP / SP'] ?? 0,
    eva: (v.Evasion ?? 0) + (v['Extra evasion'] ?? 0),
    dr: (v.DR ?? 0) + (v['Extra DR'] ?? 0),
    hiddenDr: v['Extra DR'] ?? 0,
    hiddenEva: v['Extra evasion'] ?? 0,
  }
  return { stats, stones: infused(costs, c), costs }
}
const simulatorIds: Record<string, string> = {
  'sov-main': 'sovereign-0',
  'sov-awake': 'sovereign-1',
  'sov-sub': 'sovereign-2',
  'bs-main': 'blackstar-0',
  'bs-awake': 'blackstar-2',
  'bs-sub': 'blackstar-3',
  fallen: 'slumbering-0',
  labreska: 'slumbering-1',
  dahn: 'slumbering-2',
  'dahn-eva': 'slumbering-2',
  ator: 'slumbering-3',
  'ator-eva': 'slumbering-3',
}
const armorTypes = ['helmet', 'chest', 'gloves', 'shoes']
const weaponTypes = ['main', 'awake', 'sub']
const accessoryTypes = ['necklace', 'ear', 'ring', 'belt']
/** Only price and link stages actually supported in the enhancing simulator. */
export function enhancementStage(g: Gear | undefined, p: Piece) {
  if (!g) return
  let id = simulatorIds[g.key]
  if (g.family === 'Sovereign') id = simulatorIds['sov-' + g.type]
  if (g.family === 'Boss' && g.id)
    id = simulationGear.find((item) => item.key === 'boss' && item.icon === g.id)?.id ?? ''
  if (g.family === 'Edana') id = 'edana-' + armorTypes.indexOf(g.type)
  if (g.family === 'Tuvala')
    id = weaponTypes.includes(g.type)
      ? 'tuvala-weapon-' + weaponTypes.indexOf(g.type)
      : 'tuvala-armor-' + armorTypes.indexOf(g.type)
  if (['Kharazad', 'Apeiron', 'Ekleta', 'Preonne'].includes(g.family))
    id = g.family.toLowerCase() + '-' + accessoryTypes.indexOf(g.type)
  const line = simulationGear.find((item) => item.id === id)
  // Gear saves use 0 for base, -15…-1 for +1…+15 and then 1 for PRI.
  // The enhancement simulator uses -15 for base and 0 for +15.
  const plus = Object.hasOwn(g.levels,-15)
  const nextLevel = plus && p.level===0 ? -15 : p.level===-1 ? 1 : p.level+1
  if(!Object.hasOwn(g.levels,nextLevel))return
  const target = nextLevel<0 ? nextLevel+1 : nextLevel
  if (!line?.steps.some((step) => step.target === target)) return
  return { line, nextLevel, step: stepFor(line, target), url: '/enhancing-simulator?gear=' + id + '&target=' + target }
}
export function simulationLink(g: Gear | undefined, p: Piece) {
  return enhancementStage(g, p)?.url
}
