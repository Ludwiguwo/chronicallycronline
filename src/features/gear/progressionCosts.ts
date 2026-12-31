import { resourceName } from '@/features/enhance/lab/resources'
import { upgradeItem, type UpgradeForecast, type UpgradeRange } from './upgradeForecast'
import {materials} from '@/features/enhance/prices'
import {stackItems} from '@/features/enhance/stack'
import {stepQuote,type UpgradeStep,type WeaponMode} from './comparisonUpgrade'
import {enhancementStage} from './enhancing'
import {marketId,pieceByKey,slotType,type Piece} from './equipment'
import {marketIds} from './materialCosts'
import {baseQuote,lookupPiece,type QuoteBook} from './pricing'
import {enhancementEstimator,enhancementPaths,exchangeIds,exchangeQuote,planningStep} from './railEnhancement'

export type PriceMethod='expected'|'attempt'|'purchase'
export type StepPrice={
  cost?:number
  perPoint?:number
  source:string
  url?:string
  ingredients?:number[]
  alternative?:number
  usesRange?:boolean
  range?:UpgradeRange
  secondary?:UpgradeRange
  sharedStack?:number
  excluded?:string[]
  missing?:string[]
  variant?:'exchange'|'market'|'reform'|'starter'|'enhance'|'resale'
}

export function progressionRequests(steps:UpgradeStep[]){
  const basic = new Set<number>(marketIds([...stackItems]))
  const variants = new Set<number>()
  for(const {to,build,from} of steps){
    const g=pieceByKey.get(to.key)
    if(!g)continue
    for(const option of enhancementPaths(g,to,build.cls)){
      for(const id of exchangeIds(option.base,build.cls))variants.add(id)
      for(const id of marketIds(option.steps.flatMap(step=>[step.material,'memory'])))basic.add(id)
    }
    if(g.family==='Slumbering Origin'||g.family==='Edana'){
      for(const id of marketIds(['chaotic','edana','memory']))basic.add(id)
    }
    if(g.family==='Sovereign'||g.family==='Shai')basic.add(9771)
    if(g.type==='alchemy')for(const id of [45332,45503,8421,8432])basic.add(id)
    if(from){
      const base=pieceByKey.get(from.key)
      const id=base&&marketId(base,build.cls)
      if(id)(from.level?variants:basic).add(id)
    }
  }
  return {basic:[...basic],variants:[...variants]}
}

function ingredientCost(ids:number[],source:string,book:QuoteBook):StepPrice{
  const prices=ids.map(id=>baseQuote(id,book).price)
  return {
    cost:prices.some(value=>value===undefined)?undefined:prices.reduce<number>((sum,value)=>sum+value!,0),
    ingredients:ids,source,variant:'reform',url:ids.length===1?'/market/item/'+ids[0]+'/0':undefined,
  }
}
function best(offers:StepPrice[]){
  return [...offers].sort((a,b)=>(a.cost??Infinity)-(b.cost??Infinity))[0]
}
// Some unlisted replacements start from a market exchange and still need
// one or two enhancement ranges. Use the same forecasts as a worn piece.
function exchanged(
  to: Piece,
  cls: string,
  book: QuoteBook,
  path: ReturnType<typeof enhancementPaths>[number],
  engine: UpgradeForecast,
): StepPrice | undefined {
  const gear = pieceByKey.get(to.key)!
  const target = upgradeItem(to, cls)
  if (!target) return
  const base = exchangeQuote(path.base, cls, book)
  const ranges: UpgradeRange[] = []
  if (path.viaKharazad) {
    const kh = upgradeItem({ key: 'kh-' + gear.type, level: path.viaKharazad }, cls)
    if (!kh) return
    ranges.push(engine.price(kh, path.base.level === 5 ? 9 : 5, kh.stage))
  }
  if (target.stage > path.start) ranges.unshift(engine.price(target, path.start, target.stage))
  const missing = new Set(ranges.flatMap((r) => r.cost.missing.map(resourceName)))
  if (base.price == null) missing.add(base.name)
  const fiery = gear.family === 'Sovereign' && gear.name.startsWith('Fiery ')
  const heart = fiery ? baseQuote(9771, book).price : 0
  if (heart == null) missing.add('Inverted Heart of Garmoth')
  const cost = missing.size
    ? undefined
    : Math.round((base.price ?? 0) * path.count + (heart ?? 0) + ranges.reduce((sum, r) => sum + r.cost.total, 0))
  const source =
    (path.count > 1 ? path.count + ' × ' : '') +
    base.name +
    (fiery ? ' + Inverted Heart' : '') +
    (ranges.length ? ' + enhancement' : '')
  return {
    cost,
    source,
    variant: 'exchange',
    usesRange: !!ranges.length,
    range: ranges[0],
    secondary: ranges[1],
    url: base.marketUrl,
    ingredients: [...(base.id ? [base.id] : []), ...(fiery ? [9771] : [])],
    missing: [...missing],
  }
}
function replacement(to:Piece,cls:string,book:QuoteBook,estimate:ReturnType<typeof enhancementEstimator>,engine?:UpgradeForecast):StepPrice{
  const direct=lookupPiece(to,cls,book)
  if(direct.price!==undefined)return {cost:direct.price,source:direct.source,url:direct.marketUrl,variant:'market'}
  const offers=enhancementPaths(pieceByKey.get(to.key),to,cls).map((path):StepPrice=>{
    const quote=engine&&exchanged(to,cls,book,path,engine)
    if(quote) return quote
    const lines=estimate(path,cls)
    const base=exchangeQuote(path.base,cls,book)
    const missing=lines.filter(line=>line.value===undefined).map(line=>line.label)
    return {
      cost:missing.length?undefined:lines.reduce((n,line)=>n+line.value!,0),
      source:lines[0].detail??'Exchange',
      url:base.marketUrl,ingredients:base.id?[base.id]:[],missing,variant:'exchange',
      excluded: [...new Set(path.steps.map(s=>estimate.step(s).excluded).filter((s):s is string=>!!s))],
    }
  })
  return best(offers)??{source:'Unpriced'}
}

function forecastQuote(
  range: UpgradeRange,
  book: QuoteBook,
  attempt?: ReturnType<UpgradeForecast['attempt']>,
): StepPrice {
  const price = attempt ?? range.cost
  const missing = price.missing.map(resourceName)
  const fiery = range.transform === 'fiery'
  const extra = fiery ? baseQuote(9771, book).price : 0
  if (extra == null) missing.push('Inverted Heart of Garmoth')
  const source = attempt
    ? 'One attempt per grade'
    : range.transform === 'edana'
      ? 'Exchange and enhance'
      : fiery
        ? 'Inverted Heart and enhancement'
        : 'Enhancement costs'
  return {
    cost: missing.length ? undefined : Math.round(price.total + (extra ?? 0)),
    source,
    range,
    missing,
    usesRange: true,
    variant: range.transform === 'edana' ? 'exchange' : 'enhance',
    ingredients: fiery ? [9771] : [],
  }
}
function expected(row:UpgradeStep,book:QuoteBook,estimate:ReturnType<typeof enhancementEstimator>,resale:number,engine?:UpgradeForecast):StepPrice{
  const {to,from,build,slot}=row
  const cls=build.cls
  const g=pieceByKey.get(to.key)!
  const old=pieceByKey.get(from?.key??'')
  if(row.kind==='starter')return {source:'Hyperboost reward',cost:0,variant:'starter'}
  if(slot==='alchemy'){
    const fromVell=old?.name.includes("Vell's Heart")
    if(to.key==='exalted'&&!fromVell)return ingredientCost([45332,8421,8432],"Vell's Heart and two Soul Fragments",book)
    if(g.name.startsWith('Blessed '))return ingredientCost([8421],'Blessed Soul Fragment',book)
    if(g.name.startsWith('Exalted '))return ingredientCost(old?.name.startsWith('Blessed ')?[8432]:[8421,8432],'Exalted Soul Fragment',book)
    return replacement(to,cls,book,estimate,engine)
  }

  if(from&&g.family==='Sovereign'&&old?.family==='Sovereign'&&from.key!==to.key&&from.level===to.level)
    return ingredientCost([9771],'Inverted Heart of Garmoth',book)
  if(from&&old?.family==='Kharazad'&&g.family==='Ekleta'&&((from.level===9&&to.level===0)||(from.level===10&&to.level===4)))
    return {source:'Kharazad exchange',cost:0,variant:'exchange'}
  const range = engine?.forStep(row)
  if (range) {
    const enhance = forecastQuote(range, book)
    if (g.family === 'Slumbering Origin' && from) {
      const buy = lookupPiece(to, cls, book),
        sell = lookupPiece(from, cls, book)
      if (buy.price != null && (!resale || sell.price != null)) {
        const net = Math.max(0, Math.round(buy.price - (sell.price ?? 0) * resale))
        if (net < (enhance.cost ?? Infinity))
          return {
            cost: net,
            source: resale
              ? 'Buy and sell yours · ' + Number((100 * resale).toFixed(2)) + '% return'
              : 'Buy and keep yours',
            variant: resale ? 'resale' : 'market',
            url: buy.marketUrl,
            alternative: enhance.cost,
            range,
          }
      }
    }
    if (g.family === 'Kharazad' && to.level === 9) {
      const trade = lookupPiece({ key: 'deb-' + slotType[slot], level: 5 }, cls, book)
      if (trade.price != null && trade.price < (enhance.cost ?? Infinity))
        return {
          source: 'PEN Deboreka exchange',
          variant: 'exchange',
          cost: trade.price,
          url: trade.marketUrl,
          ingredients: trade.id ? [trade.id] : [],
          alternative: enhance.cost,
          range,
        }
    }
    return enhance
  }
  if(from&&old?.family==='Kharazad'&&g.family==='Kharazad'&&to.level===9){
    const exchange=lookupPiece({key:'deb-'+slotType[slot],level:5},cls,book)
    if(exchange.price!==undefined)return {source:'PEN Deboreka exchange',variant:'exchange',cost:exchange.price,url:exchange.marketUrl,ingredients:exchange.id?[exchange.id]:[]}
  }

  const createEdana=old?.family==='Slumbering Origin'&&from?.level===4&&g.family==='Edana'
  if(from&&(from.key===to.key||createEdana)){
    let level=createEdana?0:from.level
    let total=0
    const missing=new Set<string>()
    const excluded=new Set<string>()
    let url:string|undefined
    const ingredients=new Set<number>()
    for(let i=0;i<30&&level!==to.level;i++){
      const stage=enhancementStage(g,{...to,level})
      if(!stage||(stage.step.drop&&!stage.step.cron))break
      const step=planningStep(g,level,stage.step)
      const result=estimate.step(step)
      total+=result.value
      if(result.excluded)excluded.add(result.excluded)
      for(const id of result.missing)missing.add(materials[id]?.name??id)
      const material=materials[step.material]
      if(material)ingredients.add(material.item??material.art!)
      url??=stage.url
      level=stage.nextLevel
    }
    if(level===to.level){
      const enhance:StepPrice={
        cost:missing.size?undefined:Math.round(total),source:createEdana?'Exchange and enhance':'Average enhancement',
        variant:createEdana?'exchange':'enhance',excluded:[...excluded],missing:[...missing],ingredients:[...ingredients],url,
      }
      if(g.family==='Slumbering Origin'){
        const buy=lookupPiece(to,cls,book),sell=lookupPiece(from,cls,book)
        if(buy.price!==undefined&&sell.price!==undefined){
          const net=Math.max(0,Math.round(buy.price-sell.price*resale))
          if(net<(enhance.cost??Infinity))
            return {cost:net,source:'Buy and sell yours · '+Number((100*resale).toFixed(2))+'% return',url:buy.marketUrl,alternative:enhance.cost,variant:'resale',excluded:enhance.excluded}
        }
      }
      return enhance
    }
  }
  return replacement(to,cls,book,estimate,engine)
}

export function priceRoute(
  mode: WeaponMode,
  book: QuoteBook,
  method: PriceMethod,
  protect = false,
  resale = 0.845,
  engine?: UpgradeForecast,
) {
  const estimate = enhancementEstimator(book)
  return (row: UpgradeStep): StepPrice => {
    const range = method !== 'expected' ? engine?.forStep(row) : undefined
    if (method === 'purchase' || (method === 'attempt' && !range))
      return { ...stepQuote(row, mode, book, method, protect), range }
    const result =
      range && engine
        ? forecastQuote(range, book, engine.attempt(range, protect))
        : expected(row, book, estimate, resale, engine)
    const { ap, aap, dp } = row.delta
    const points = dp + (mode === 'Both' ? Math.max(ap, aap) : mode === 'Succession' ? ap : aap)
    return { ...result, perPoint: points > 0 && result.cost !== undefined ? result.cost / points : undefined }
  }
}
export function priceSteps(steps: UpgradeStep[], price: (row: UpgradeStep) => StepPrice, method: PriceMethod) {
  const quotes = steps.map(price)
  if (method !== 'expected') return quotes
  // Different slots can be interleaved by the price sorter. Consecutive raw
  // destructive stages on one item only consume the last stack (rangePrice).
  const previous = new Map<UpgradeStep['slot'], StepPrice>()
  steps.forEach(({ slot }, i) => {
    const current = quotes[i],
      prior = previous.get(slot)
    previous.set(slot, current)
    const a = prior?.range,
      b = current.range
    if (!prior?.usesRange || !current.usesRange || !a || !b || a.item !== b.item || a.to !== b.from) return
    const last = a.selected.at(-1)
    if (
      last?.rule.failure !== 'break' ||
      last.method !== 'raw' ||
      b.selected[0]?.method !== 'raw' ||
      prior.cost == null
    )
      return
    const shared = last.level.stacks
    if (!shared || !Number.isFinite(shared)) return
    const net = Math.max(0, prior.cost - Math.round(shared))
    if (prior.perPoint != null && prior.cost) prior.perPoint *= net / prior.cost
    prior.cost = net
    prior.sharedStack = shared
  })
  return quotes
}
export function routePrices(
  steps: UpgradeStep[],
  mode: WeaponMode,
  book: QuoteBook,
  method: PriceMethod,
  protect = false,
  resale = 0.845,
  engine?: UpgradeForecast,
) {
  return priceSteps(steps, priceRoute(mode, book, method, protect, resale, engine), method)
}
