import { families, ladders, isFamily, type Ladder, type Family } from './ladders.ts'
import { ranks } from '../gear.ts'

export type Method = 'raw' | 'cron' | 'origin'
export type Rule = {
  family: Family
  index: number
  target: string
  rank: number
  rate: number
  fixed: boolean
  cap: number
  slow: number
  gain: number
  crons: number
  pity: number
  method: Method
  stacks: number
  valks: boolean
  repairs: number
  material: string
  quantity: number
  time: number
  failure: 'none' | 'downgrade' | 'break' | 'manos'
}
export type Choice = {
  id: string
  family: Family
  name: string
  subtype: string
  label: string
  index: number
  market: number
  stages: string[]
  start: number
  steps: Rule[]
  resource?: string
  base: string
  example: number
}
export const ekletaPreset = [260, 260, 291, 310, 310, 310, 335, 360, 360, 360]
export const stackNames = [
  'black',
  'despair',
  'primordial',
  'faint',
  'origin',
  'refined',
  'resplendent',
  'essence',
  'refinedEssence',
  'resplendentEssence',
]
export const accessory = (f: Family) => f === 'yellow' || f === 'old-manos' || f === 'deboreka'
const armor = (f: Family) =>
  f === 'blackstar' || f === 'manos-armor' || f === 'manos-tool' || f === 'boss' || f === 'tuvala'
const modes: Record<string, Method> = { c: 'cron', r: 'raw', o: 'origin' }

function build(f: Family, l: Ladder, v: number, variant: Ladder['variants'][number]): Choice {
  const [subtype, market, example, defaults = l.stacks] = variant
  const id = f + (l.variants.length > 1 ? '-' + (market || v) : '')
  const base = 'base-' + id
  const label = !subtype
    ? l.name
    : f === 'sovereign' || f === 'blackstar' || f === 'deboreka'
      ? l.name + ' ' + subtype
      : subtype
  const rawAccessory = accessory(f)
  const fixed = f === 'preonne' || f === 'manos' || f === 'manos-armor'
  const steps = l.base.map((rate, i): Rule => {
    const rank = i + 1 - (l.plus ? 8 : 0),
      target = rank > 0 ? ranks[rank] : '+' + (rank + 15)
    const stacks = defaults[i],
      time = l.weekly?.[i] ?? 0
    const cap = rawAccessory
      ? [70, 50, 40, 30, 25][i]
      : f === 'apeiron' || f === 'ekleta'
        ? ([70, 50, 40, 30][i] ?? 20)
        : 70
    const slow = rawAccessory || f === 'edana' || f === 'ekleta' ? 0.02 : 0.01
    let gain = 1,
      repairs = 0,
      quantity = 1,
      material = ''
    switch (f) {
      case 'apeiron':
      case 'ekleta':
        material = (f === 'apeiron' ? 'apeiron' : 'causality') + [0, 2, 1, 3][v]
        repairs = 20
        break
      case 'sovereign':
        material = 'primordial'
        repairs = 20
        gain = rank + 1
        break
      case 'kharazad':
        material = rank === 10 ? 'dawnStone' : 'dawn'
        quantity = [1, 2, 3, 4, 6, 8, 10, 12, 15, 1][i]
        repairs = 20
        break
      case 'slumbering':
        material = 'chaotic'
        repairs = 30
        gain = rank + 1
        break
      case 'edana':
        repairs = 20
        gain = rank + 1
        break
      case 'godr':
        material = 'flawless'
        repairs = 10
        gain = rank + 1
        break
      case 'blackstar':
        material = rank <= 0 ? 'concentrated' : 'flawless'
        repairs = rank <= 0 ? 10 : 20
        gain = rank <= 0 ? 1 : rank + 1
        break
      case 'tuvala':
        material = rank <= 0 ? 'black' : rank === 6 ? '' : 'concentrated'
        quantity = rank <= 6 ? 1 : [15, 25, 35, 50][rank - 7]
        repairs = rank <= 0 ? 5 : 10
        gain = rank <= 5 ? 0 : 6
        break
      case 'preonne':
        material = 'gem'
        quantity = [15, 16, 17, 18, 19, 20, 21, 22, 23, 25][i]
        repairs = 10
        break
      case 'manos':
        material = 'gem'
        quantity = [10, 11, 13, 16, 20][i]
        break
      case 'manos-armor':
        material = rank <= 0 ? 'blackGem' : 'gem'
        quantity = [2, 3, 3, 3, 4, 4, 5, 5][i] ?? 1
        repairs = rank <= 0 ? 5 : 10
        break
      case 'manos-tool':
      case 'boss':
        material = rank <= 0 ? 'black' : 'concentrated'
        repairs = rank <= 0 ? 5 : 10
        gain = f === 'boss' ? 0 : 1
        break
      case 'deboreka':
      case 'old-manos':
      case 'yellow':
        material = base
        break
      case 'carrack':
        material = 'sunset'
        repairs = 10
        break
      case 'evergreen':
        material = 'evergreenShard'
        break
      default:
        repairs = 20
    }
    const drop = f === 'godr' ? rank >= 3 : armor(f) ? rank >= 3 && !(f === 'tuvala' && rank < 8) : rank >= 2
    return {
      family: f,
      index: i,
      target,
      rank,
      rate,
      fixed: fixed || rate === 100,
      cap,
      slow,
      gain,
      crons: l.crons[i],
      pity: l.pity[i],
      method: modes[l.methods[i]],
      stacks,
      valks: stacks >= 55,
      repairs,
      material,
      quantity,
      time,
      failure: rawAccessory ? 'break' : f === 'manos' ? 'manos' : drop ? 'downgrade' : 'none',
    }
  })
  return {
    id,
    family: f,
    name: l.name,
    subtype,
    label,
    index: v,
    market,
    steps,
    base,
    example,
    start: l.start,
    stages: ['Base', ...steps.map((s) => s.target)],
    resource: l.weekly ? (f === 'edana' ? 'Edania Armor Stone' : 'Abyssal Energy') : undefined,
  }
}
export const choices = families.flatMap((f) => ladders[f].variants.map((v, i) => build(f, ladders[f], i, v)))
export const legacyChoice = build('godr', ladders.godr, 0, ladders.godr.variants[0])
export const byChoice = new Map(choices.map((c) => [c.id, c]))
export function choiceOf(id?: string | null) {
  return id ? (byChoice.get(id) ?? (isFamily(id) ? choices.find((c) => c.family === id) : undefined)) : undefined
}
export const defaultChoice = choiceOf('sovereign')!
export function ruleKey(choice: Choice, step: Rule) {
  return (accessory(choice.family) ? choice.id : choice.family) + ':' + step.target
}
export function methods(s: Rule): Method[] {
  const result: Method[] = ['raw']
  if (s.crons) result.push('cron')
  if (s.family === 'slumbering' && s.rank >= 2 && s.rank <= 4) result.push('origin')
  return result
}
export const originCrystal = (s: Rule) => 'originCrystal' + s.rank
export function gradeNumber(c: Choice, stage: number) {
  return stage === 0 ? 0 : c.steps[stage - 1]?.rank + (ladders[c.family].plus ? 15 : 0)
}
export function stepForMarket(c: Choice, level: number) {
  if (level === 0) return 0
  return c.steps.findIndex((_, i) => gradeNumber(c, i + 1) === level) + 1
}
export function costUrl(c: Choice, from = c.start, to = c.steps.length, params: Record<string, string> = {}) {
  return (
    '/enhancing-simulator/costs/' +
    c.id +
    '?' +
    new URLSearchParams({ from: c.stages[from] ?? 'Base', to: c.stages[to] ?? c.stages.at(-1)!, ...params })
  )
}

export function choiceIcon(c: Choice) {
  // Five old jewelry IDs have no verified sprite. Use the neutral gem icon.
  if ([12130, 12129, 12127, 11929, 11930].includes(c.market)) return 0
  if (c.market) return c.market
  switch (c.family) {
    case 'sovereign':
      return [747201, 747401, 930001][c.index]
    case 'ekleta':
      return [11731, 12142, 11896, 12296][c.index]
    case 'kharazad':
      return 11697
    case 'tuvala':
      return 694106
    case 'edana':
      return 930602
    case 'carrack':
      return 49780
    default:
      return 0
  }
}
