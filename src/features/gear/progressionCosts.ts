import {materials} from '@/features/enhance/prices'
import {stackItems} from '@/features/enhance/stack'
import {stepQuote,type UpgradeStep,type WeaponMode} from './comparisonUpgrade'
import {enhancementStage} from './enhancing'
import {marketId,pieceByKey,slotType,type Piece} from './equipment'
import {marketIds} from './materialCosts'
import {baseQuote,lookupPiece,type QuoteBook} from './pricing'
import {enhancementEstimator,enhancementPaths,planningStep} from './railEnhancement'

export type PriceMethod='expected'|'attempt'|'purchase'
export type StepPrice={
  cost?:number
  perPoint?:number
  source:string
  url?:string
  ingredients?:number[]
  alternative?:number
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
      const base=pieceByKey.get(option.base.key)
      const id=base&&marketId(base,build.cls)
      if(id)variants.add(id)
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
function replacement(to:Piece,cls:string,book:QuoteBook,estimate:ReturnType<typeof enhancementEstimator>):StepPrice{
  const direct=lookupPiece(to,cls,book)
  if(direct.price!==undefined)return {cost:direct.price,source:direct.source,url:direct.marketUrl,variant:'market'}
  const offers=enhancementPaths(pieceByKey.get(to.key),to,cls).map((path):StepPrice=>{
    const lines=estimate(path,cls)
    const base=lookupPiece(path.base,cls,book)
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

function expected(row:UpgradeStep,book:QuoteBook,estimate:ReturnType<typeof enhancementEstimator>,resale:number):StepPrice{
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
    return replacement(to,cls,book,estimate)
  }

  if(from&&g.family==='Sovereign'&&old?.family==='Sovereign'&&from.key!==to.key&&from.level===to.level)
    return ingredientCost([9771],'Inverted Heart of Garmoth',book)
  if(from&&old?.family==='Kharazad'&&g.family==='Ekleta'&&((from.level===9&&to.level===0)||(from.level===10&&to.level===4)))
    return {source:'Kharazad exchange',cost:0,variant:'exchange'}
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
  return replacement(to,cls,book,estimate)
}

export function priceRoute(mode:WeaponMode,book:QuoteBook,method:PriceMethod,protect=false,resale=.845){
  const estimate=enhancementEstimator(book)
  return (row:UpgradeStep):StepPrice=>{
    if(method!=='expected')return stepQuote(row,mode,book,method,protect)
    const result=expected(row,book,estimate,resale)
    const {ap,aap,dp}=row.delta
    const points=dp+(mode==='Both'?Math.max(ap,aap):mode==='Succession'?ap:aap)
    return {...result,perPoint:points>0&&result.cost!==undefined?result.cost/points:undefined}
  }
}
export function routePrices(steps:UpgradeStep[],mode:WeaponMode,book:QuoteBook,method:PriceMethod,protect=false,resale=.845) {
  return steps.map(priceRoute(mode,book,method,protect,resale))
}
