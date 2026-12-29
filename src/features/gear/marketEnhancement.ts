import { stackItems } from '@/features/enhance/stack'
import { enhancementStage } from './enhancing'
import { gearGrade, isWeapon, marketId, marketLevel, stages, type Gear, type Piece } from './equipment'
import type { LifeSource } from './lifeBuilderModel'
import { lifeCatalog } from './lifeBuilderItems'
import { marketIds } from './materialCosts'
import { baseQuote, type QuoteBook } from './pricing'
import { type Cost, type Estimate, type PriceStep, type enhancementEstimator, upgradeLine } from './railEnhancement'
import accessoryCrons from './catalog/accessoryCrons.json'

// Indexed by market enhancement number, including +1…+15. A rate is for
// the attempt TO that level, not the current item shown by the simulator.
type OfferStep = PriceStep & { replaceOnFailure?: boolean }
export type Ladder = { id: number; steps: OfferStep[]; plus: boolean }
const accessoryTable = accessoryCrons as unknown as Record<number, [string,number[]]>
const armorRates=[70,25.641,17.2414,11.7647,7.69231,6.25,5,4,2.85714,2]
const greenArmor=[90,51.2821,34.4828,23.5294,15.3846,12.5,10,8,7.5,6]
const weaponRates=[70,20.4082,14.2857,10,6.66667,4,2.5,2]
const greenWeapon=[70,40.8163,28.5714,20,13.3333,8,7.5,6]
const regularHigh=[11.7647,7.69231,6.25,2,.3]
const blackstarHigh=[13.0769,10.625,3.4,.51,.2]
const regularPity=[3,7,8,9,10,13,17,20,5,7,8,12,35]

function gearSteps(limit:number,grade:number, weapon:boolean,blackstar=false,dandelion=false,tool?:string) {
  const first=weapon?8:6
  const green=grade===2&&!['fishingchair','huntingbag','ladle','flask'].includes(tool??'')
  const lower=weapon?(green?greenWeapon:weaponRates):(grade===2?greenArmor:armorRates)
  const upper=blackstar?blackstarHigh:regularHigh
  const crons=blackstar?(weapon?[100,591,3670]:[190,570,980]):
    grade===2?(weapon?[19,37,69]:[10,31,54]):
    grade===3?(weapon?[37,89,393]:[14,42,175]):
    !weapon?[38,114,429]:dandelion?[40,146,611]:tool?[34,127,549]:[34,127,531]
  return Array.from({length:limit},(_,index):OfferStep=>{
    const level=index+1
    const base=level<first?100:blackstar&&level===6?90:level<=15?lower[level-first]:upper[level-16]
    return {
      base, fixed:base>=70, count:1, replaceOnFailure:true,
      pity:blackstar?([5,6,9,15][level-17]??0):(regularPity[level-8]??0),
      cron:crons[level-18]??0,
      failGain:level>15?level-14:1,
      durability:(blackstar?10:5)*(level>15?2:1),
      material:blackstar?(level>15?'flawless':'concentrated'):(level>15?'concentrated':'black'),
    }
  })
}

export function listedLadder(g:Gear|undefined,p:Piece,cls:string):Ladder|undefined {
  if(!g||p.price!==undefined||!p.level)return
  const id=marketId(g,cls)
  if(!id)return
  const limit=marketLevel(g,p.level)
  const grade=gearGrade(g,cls)!
  if(g.family==='Apeiron'||g.family==='Slumbering Origin'){
    const steps:OfferStep[]=[]
    for(let i=0;i<limit;i++){
      const stage=enhancementStage(g,{key:g.key,level:i})
      if(!stage)return
      steps.push(stage.step)
    }
    return {id,steps,plus:false}
  }
  const crons=accessoryTable[id]?.[1]
  if(crons && limit<=crons.length){
    const green=grade===2
    const steps=crons.slice(0,limit).map((cron,i):OfferStep=>({
      base:[green?30:25,10,7.5,2.5,.5][i],softcapRate:[70,50,40,30,25][i],
      pity:green?0:[5,6,8,10,20][i], cron, failGain:1,
      count:0,material:'',durability:0,replaceOnFailure:true,
    }))
    return {id,steps,plus:false}
  }
  if(Object.hasOwn(g.levels,-15)&&limit<=20&&grade>=2&&grade<=5&&
     (isWeapon(g.type)||['chest','shoes','helmet','gloves'].includes(g.type))&&
     !g.name.startsWith("Hughol's ")){
    return {id,steps:gearSteps(limit,grade,isWeapon(g.type),g.family==='Blackstar',g.key==='dandelion'),plus:true}
  }
}

const lifeItems=new Map(lifeCatalog.filter(item=>item.id).map(item=>[item.id!,item]))

// Life accessories and clothes have fixed chances. The displayed gem
// quantity is distinct from the optional Cron count, even when both are
// shown on the same row of the enhancement simulator.
const lifeAccessories={
  Manos:{rates:[75,45,30,15,5],gems:[10,11,13,16,20],crons:[25,80,275,1100,2200],pity:[2,4,5,10,30]},
  Preonne:{rates:[25,20,15,13,11,10,9,8.5,8,7.5],gems:[15,16,17,18,19,20,21,22,23,25],crons:[0,360,670,990,1430,1890,2390,2690,2750,2810],pity:[6,8,10,12,14,15,17,18,19,20]},
  Geranoa:{rates:[70,45,30,18,8],gems:[1,2,3,4,5],crons:[0,2,35,135,330],pity:[]},
  Loggia:{rates:[70,40,30,20,10],gems:[1,2,3,4,5],crons:[0,1,5,20,65],pity:[]},
}

export function lifeLadder({id,level}:LifeSource):Ladder|undefined {
  if(!id||!level)return
  const item=lifeItems.get(id)
  if(!item||level>item.max)return
  const {slot,grade,max}=item
  const family=item.sets.includes('Preonne')?'Preonne':item.sets[0]
  if(family){
    const {rates,gems,crons,pity}=lifeAccessories[family]
    return {id,plus:false,steps:rates.slice(0,level).map((base,i)=>({
      base,fixed:true,material:family==='Loggia'?'blackGem':'gem',count:gems[i],
      cron:i?crons[i]:0,pity:pity[i]??0,failGain:0,durability:100,replaceOnFailure:i>0,
    }))}
  }
  if(item.name.startsWith('Silver Embroidered ')){
    return {id,plus:false,steps:[30,10,7.5,2.5,.5].slice(0,level).map((base,i)=>({
      base,softcapRate:[70,50,40,30,25][i],material:'',count:0,cron:0,pity:0,
      failGain:1,durability:0,replaceOnFailure:true,
    }))}
  }
  if(max!==20)return
  if(slot!=='armor')return {id,plus:true,steps:gearSteps(level,grade,true,false,false,slot)}
  const manos=grade===5
  const rates=[100,100,100,100,100,90,80,70,60,50,
    ...(manos?[40,30,20,15,10,30,25,20,15,6]:[45,40,35,30,20,...(grade===3?[35,30,25,20,8]:[50,40,30,20,10])])]
  const crons=manos?[60,355,1680]:grade===3?[35,210,950]:[20,120,525]
  return {id,plus:true,steps:rates.slice(0,level).map((base,i)=>({
    base,fixed:true,material:i<15?'blackGem':'gem',count:1,cron:crons[i-17]??0,
    pity:manos?([8,10,15,35][i-16]??0):0,failGain:0,durability:i<15?5:10,replaceOnFailure:true,
  }))}
}

export function ladderMaterials({steps,id}:Ladder){
  const keys=steps.flatMap(s=>s.material?[s.material]:[])
  if(steps.some(s=>s.base<100&&!s.fixed))keys.push(...stackItems)
  if(steps.some(s=>s.durability&&s.base<100))keys.push('memory')
  return [id,...marketIds(keys)]
}

function listingPrice(id:number,level:number,book:QuoteBook){
  if(level===0)return baseQuote(id,book).price??book.variants[id+':0']
  const key=id+':'+level
  // A grouped listing such as +8…+10 buys the entry stage. The ordinary
  // purchase worksheet keeps the entire range. Replacement estimates
  // charge to go from the entry stage to the requested level.
  const sid=book.variantSids?.[key]
  if(sid!==undefined && book.variantSids?.[id+':'+(level-1)]===sid)return
  return book.variants[key]
}

// Every intermediate grade is a possible entry point. Keep the cheapest
// complete prefix and compare it with buying the next grade. Replacing a
// more expensive prefix can only lower the cost of the remaining steps.
export function listedEnhancement(ladder:Ladder,name:string,book:QuoteBook,estimate:ReturnType<typeof enhancementEstimator>):Cost[]|undefined {
  const {id,steps,plus}=ladder
  let start=0,base=listingPrice(id,0,book),total=base
  let results:Estimate[]=[]
  for(const [index,step] of steps.entries()){
    if(total!==undefined){
      const next=estimate.step(step,step.replaceOnFailure?total:undefined)
      if(next.missing.length)total=undefined
      else {
        results.push(next)
        total+=next.value
      }
    }
    const price=listingPrice(id,index+1,book)
    if(price!==undefined&&(total===undefined||price<=total)){
      total=base=price
      start=index+1
      results=[]
    }
  }
  if(total===undefined||base===undefined||!results.length)return
  const mark=plus&&start<=15?(start?'+'+start:'Base'):stages[start-(plus?15:0)]
  return [
    {kind:'exchange',label:'Base item cost',value:base,detail:mark+' '+name},
    upgradeLine(results,listingPrice(id,steps.length,book))
  ]
}
