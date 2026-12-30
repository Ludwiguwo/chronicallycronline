import {buffMarketId} from './consumables'
import type { Build } from './build'
import { enhanceMark, gearGrade, pieceByKey, pieceLabel, type Slot } from './equipment'
import { lifeEquipment, type LifeSource } from './lifeGear'
import { lifeSlots, type LifeSlot } from './lifeBuilderItems'
import { baseQuote, bill, lookupPiece, priceRequests, type BillRow, type QuoteBook, type Source } from './pricing'
import { railRequests, railSilver } from './railSilver'
import { plannedLightstones } from './plannedStones'

export type ValueRow = Omit<BillRow,'source'> & {
  source?:Source|'Enhancement estimate'|'Reform estimate'
  partial?: number
  art?: number
  image?: string
  mark?: string
  grade?: number
}
export function lifeSlotName(o:LifeSource){
  const label=lifeSlots[o.slot as LifeSlot] ?? o.slot?.replace(/^lightstone/,'Lightstone ') ?? ''
  return o.group+' · '+label
}
export function lifeItemKey(o:LifeSource){
  return 'life-'+o.group+'-'+o.slot
}
function lifeQuote(entry:LifeSource, book:QuoteBook):ValueRow {
  const { id, level, slot, icon, image, mark, grade }=entry
  const key=id+':'+level
  const price = level?book.variants[key]:baseQuote(id,book).price
  const sid=level?book.variantSids?.[key]:0
  return {
    key:lifeItemKey(entry), label:lifeSlotName(entry), name:entry.name, id,
    art:icon,image,mark,grade,
    part:slot?.startsWith('artifact')||slot?.startsWith('lightstone')?'Artifacts':'Gear',
    source:price===undefined?'Unpriced':'Market', price,
    marketUrl:id&&sid!==undefined?'/market/item/'+id+'/'+sid:undefined
  }
}

// Include the exact ingredients requested by Silver for all compared builds.
// Only the hourly-cost worksheet needs the current consumables' prices.
export function valuationRequests(builds:Build[], hourly=false) {
  const requests=builds.map(railRequests)
  const ids=(key:'basic'|'variants')=>requests.flatMap(r=>r[key].split(',').map(Number).filter(Boolean))
  const buffs=hourly?builds.flatMap(b=>b.buffsOn?b.session.ids.map(buffMarketId):[]):[]
  return priceRequests([], [...ids('basic'),...buffs],ids('variants'))
}

export function valuationRows(b:Build,book:QuoteBook,estimates:boolean,extraLabels:Record<string,string>):ValueRow[] {
  const billRows:ValueRow[]=bill(b,book,estimates?'planner':'guide')
  const rows:ValueRow[]=b.kind==='life'?[
    ...lifeEquipment(b).map(entry=>lifeQuote(entry,book)),
    ...plannedLightstones(b).map(({ key, index, skill, name, icon, id }): ValueRow => ({
      key, label: skill + ' · Lightstone ' + (index+1), name, art: icon, id, grade: 3,
      part: 'Artifacts', price: id ? book.prices[id] : undefined,
    })),
    ...billRows.filter(r=>r.part==='Crystals'),
  ]:billRows
  for (const [key,p] of Object.entries(b.kind==='life'?{}:b.extras??{})){
    if(!p||rows.some(r=>r.key===key))continue
    rows.push({...lookupPiece(p,b.cls,book),key,part:'Gear',label:extraLabels[key]??key,name:pieceLabel(p,b.cls)})
  }
  if(b.kind!=='life')for(const row of rows){
    if(row.part!=='Gear')continue
    const piece=b.gear[row.key as Slot]??b.extras?.[row.key]
    if(!piece)continue
    row.mark=enhanceMark(piece)
    row.grade=gearGrade(pieceByKey.get(piece.key),b.cls)
  }
  if(!estimates)return rows
  const equipment=railSilver(b,book).groups.flatMap(g=>g.items)
  const bySlot=new Map(equipment.map(o=>[b.kind==='life'?'life-'+o.key:o.key,o]))
  for(const row of rows){
    const item=bySlot.get(row.key)
    const lines=item?.baseLines
    // Silver can source an earlier listing and enhance it for less.
    // Manual prices win, including zero. Sockets and cups have separate rows.
    if(row.price!==undefined && (row.source!=='Market'||!lines?.some(r=>r.kind==='upgrade')))continue
    if(!lines?.length)continue
    const value=lines.reduce((n,r)=>n+(r.value??0),0)
    if(lines.every(r=>r.value!==undefined))row.price=value
    else if(lines.some(r=>r.value!==undefined))row.partial=value
    else continue
    row.source=lines.some(r=>r.reference)?'EU reference · December 2026':lines.some(r=>r.kind)?'Enhancement estimate':'Reform estimate'
  }
  return rows
}

export function valueSubtotal(rows:ValueRow[]){
  return {
    count:rows.length,
    missing:rows.filter(r=>r.price===undefined).length,
    value:rows.reduce((n,r)=>n+(r.price??r.partial??0),0),
  }
}
