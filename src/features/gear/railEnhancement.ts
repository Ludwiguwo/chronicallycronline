import type { Step } from '@/features/enhance/gear'
import { materials, quote } from '@/features/enhance/prices'
import { forecast } from '@/features/enhance/simulation'
import { stackItems, stackPath, type StackPrices } from '@/features/enhance/stack'
import { enhancementStage } from './enhancing'
import { marketId, pieceByKey, type Gear, type Piece } from './equipment'
import { lookupPiece, type QuoteBook } from './pricing'
import { itemName } from './railSources'

export type Cost = { label: string; icon?:number; value?: number; detail?: string; kind?: 'exchange' | 'upgrade' }
type Exchange = { base: Piece; count: number; start: number; viaKharazad?:boolean }
type Path = Exchange & { steps: Step[] }

const edanaBases: Partial<Record<Gear['type'], string>> = {
  helmet: 'labreska',
  chest: 'fallen',
  gloves: 'dahn',
  shoes: 'ator',
}

// The Silver panel values these exchanges at the matching market stage.
// At NOV Kharazad, compare the direct PEN Deboreka exchange with continuing
// to enhance from the TET exchange. Cheap Cron Stones can change the winner.
function exchanges(g: Gear, level: number): Exchange[] {
  if (g.family === 'Sovereign') return [{ base: { key: 'bs-' + g.type, level: 5 }, count: 2, start: 0 }]
  if (g.family === 'Edana') {
    const key = edanaBases[g.type]
    return key ? [{ base: { key, level: 4 }, count: 1, start: 0 }] : []
  }
  const key = 'deb-' + g.type
  if (g.family === 'Ekleta') return [
    { base: { key, level: 5 }, count: 1, start: 0 },
    { base: { key, level: 4 }, count: 1, start: 0, viaKharazad:true },
  ]
  if (g.family !== 'Kharazad' || level < 5) return []
  const paths = [{ base: { key, level: 4 }, count: 1, start: 5 }]
  if (level >= 9) paths.unshift({ base: { key, level: 5 }, count: 1, start: 9 })
  return paths
}

// Published Edana stack examples and the gear planner use different values
// at high grades. Keep these observed planning rates local to Silver.
const edanaRates = [5.3,2.95,1.65,1.1,.595,.238,.19,.156,.0705,.04585]
export function planningStep(g: Gear,level:number,step:Step){
  return g.family==='Edana'?{...step,base:edanaRates[level]}:step
}
export function enhancementPaths(g: Gear | undefined, p: Piece, cls: string): Path[] {
  if (!g || p.price !== undefined || marketId(g, cls)) return []
  const gear = g.family === 'Sovereign' ? pieceByKey.get('sov-' + g.type) : g
  return exchanges(g, p.level).flatMap((path) => {
    const steps: Step[] = []
    if(path.viaKharazad){
      const base=pieceByKey.get('kh-'+g.type)
      for(let level=5;level<9;level++){
        const stage=enhancementStage(base,{key:base!.key,level})
        if(!stage)return []
        steps.push(stage.step)
      }
    }
    for (let level = path.start; level < p.level; level++) {
      const stage = enhancementStage(gear, { ...p, level })
      // An unprotected downgrade would need a separate recovery path.
      if (!stage || (stage.step.drop && !stage.step.cron)) return []
      steps.push(planningStep(g,level,stage.step))
    }
    return [{ steps, ...path }]
  })
}

// Stack exchanges and Origin gains live in the project's stack planner.
// Only compare attainable starting stacks with complete purchase quotes.
// A higher stack at the same or lower cost dominates a smaller one.
function startingStacks(book: QuoteBook) {
  const prices: StackPrices = {}
  for (const key of stackItems) {
    const { value } = quote(key, book.manual ?? {}, book.prices)
    if (value !== undefined) prices[key] = value
  }
  const options = []
  let lowest = Infinity
  for (let stack = 350; stack >= 0; stack--) {
    const path = stackPath(0, stack, prices, true)
    if (path && path.cost < lowest) {
      options.push({ stack, cost: path.cost })
      lowest = path.cost
      if (!lowest) break
    }
  }
  return options
}

type Estimate = { value: number; missing: string[]; excluded?:string }

// Local to one quote book. Matching weapons or accessory pairs reuse the
// same stack search. No computed costs persist across regions or overrides.
export function enhancementEstimator(book: QuoteBook) {
  const unit = (key: string) => quote(key, book.manual ?? {}, book.prices)
  const cron = unit('cron'),
    memory = unit('memory')
  let stacks: ReturnType<typeof startingStacks> | undefined
  const calculated = new Map<string, Estimate>()
  function estimateStep(step: Step): Estimate {
    const key = JSON.stringify(step)
    const previous = calculated.get(key)
    if (previous) return previous
    // The guest replacement estimates do not charge a separate Edana or
    // Dawn Black Stone. An explicit stone/ingredient price opts back in.
    const omit = (step.material==='edana' && book.manual?.piece===undefined && book.manual?.edana===undefined)
        || (step.material==='dawnStone' && book.manual?.dawnStone===undefined)
        || (step.material==='chaotic' && ['chaotic','flawless','pure'].every(key=>book.manual?.[key]===undefined))
    const material = omit ? {value:0,missing:[]} : unit(step.material)
    const missing = [...material.missing, ...(step.durability ? memory.missing : [])]
    let value = Infinity
    for (const { stack, cost } of (stacks ??= startingStacks(book))) {
      const result = forecast({
        step,
        stack,
        pity: 0,
        protected: !!step.cron,
        // Unprotected averages keep the starting stack constant in the
        // planner. The hands-on simulator still follows actual fail gains.
        failGain: step.cron ? step.failGain : 0,
        artisan: false,
        cronPrice: cron.value ?? 0,
        fragmentPrice: memory.value,
        materialPrice: material.value,
      })
      // Silver charges for paid attempts before the guaranteed tap.
      // Keep that convention separate from the hands-on simulator.
      const attempts = result.expected - result.anvil/100
      const average = attempts * step.count * (material.value??0) +
        Math.max(0,attempts-1)*step.durability*(memory.value??0) +
        result.expectedCron*(cron.value??0)
      value = Math.min(value, cost + average)
    }
    const estimate = { value, missing, excluded:omit?materials[step.material]?.name:undefined }
    calculated.set(key, estimate)
    return estimate
  }

  function estimatePath(path: Path, cls: string): Cost[] {
    const { price } = lookupPiece(path.base, cls, book)
    const detailBase =
      (path.count > 1 ? path.count + ' × ' : '') + (path.base.level === 5 ? 'PEN ' : 'TET ') + itemName(path.base, cls)
    const lines: Cost[] = [
      {
        kind: 'exchange',
        label: 'Base item cost',
        value: price === undefined ? undefined : path.count * price,
        detail: detailBase,
      },
    ]
    if (!path.steps.length) return lines
    let expected = 0,
      protectedSteps = 0
    const missing = new Set<string>()
    const omitted = new Set<string>()
    for (const step of path.steps) {
      if (step.cron) protectedSteps++
      const result = estimateStep(step)
      if(result.excluded)omitted.add(result.excluded)
      for (const key of result.missing) missing.add(key)
      expected += result.value
    }
    const raw = path.steps.length - protectedSteps
    const method = raw && protectedSteps ? 'Raw ×' + raw + ' / Cron ×' + protectedSteps : raw ? 'Raw' : 'Cron'
    const detail = method + (omitted.size?' · Excludes '+[...omitted].join(', '):'')
    lines.push({ kind: 'upgrade', label: 'Avg. enhance cost', value: Math.round(expected), detail })
    for (const key of missing) lines.push({ label: materials[key]?.name ?? key })
    return lines
  }
  return Object.assign(estimatePath,{step:estimateStep})
}
