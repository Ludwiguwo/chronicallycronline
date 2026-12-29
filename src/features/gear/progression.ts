import {calculate,withPiece,type Build,type Summary} from './build'
import {available,canReforge,canUseCup,equipmentName,pieceByKey,pieceStats,profileFor,type Piece,type Slot} from './equipment'
import {exactAttack,meetsGoal,milestones,upgradeGap,type UpgradeGoal,type UpgradeStep,type WeaponMode} from './comparisonUpgrade'
import {upgradeMaterials} from './materialCosts'
import reference from './catalog/progression.json'

// Each list is the order in which the guest planner introduces equipment
// stages for that milestone. No player totals, deltas or prices are cached.
const stages = reference.stages as [Slot,string,number][]
const starter = (id:number)=>id<13
const paths = (mode:WeaponMode)=>reference[mode]

export function pathAttack(s:Summary,mode:WeaponMode){
  return mode==='Both'?Math.min(exactAttack(s,'Succession'),exactAttack(s,'Awakening')):exactAttack(s,mode)
}
export function progressionTargets(mode:WeaponMode) {
  const targets = new Map<Slot,Piece>()
  return paths(mode).map(ids=>{
    for(const id of ids){
      const [slot,key,level]=stages[id]
      targets.set(slot,{key,level})
    }
    return new Map(targets)
  })
}

function slotReady(b:Build,slot:Slot,to:Piece) {
  const from=b.gear[slot]
  if (!from) return false
  if(slot==='awake'&&b.cls==='Shai')return pieceByKey.get(from.key)?.name.includes('Primordial Artina Sol')??false
  const current=pieceStats(from,b.cls)
  const wanted=pieceStats(to,b.cls)
  return (['main','awake','sheet','dp'] as const).every(k=>(current[k]??0)>=(wanted[k]??0))
}
export function progressionProgress(b:Build,mode:WeaponMode){
  // A journal can improve AP without completing a single equipment slot.
  return progressionTargets(mode).map(targets=>{
    const met=[...targets].filter(([slot,to])=>slotReady(b,slot,to)).length
    return {met,total:targets.size,percent:Math.round(100*met/targets.size)}
  })
}

// The "After" column starts at the *displayed* AP. A weapon already worn at
// page load loses its fractional part here, while new deltas retain it. Keep
// exact AP for the build itself and for every goal and safety check.
export function projectedAttack(initial:Summary,current:Summary,mode:WeaponMode){
  const value=(spec:Build['spec'])=> (spec==='Awakening'?initial.aap:initial.ap)+exactAttack(current,spec)-exactAttack(initial,spec)
  return mode==='Both'?Math.min(value('Succession'),value('Awakening')):value(mode)
}

function nextPiece(b:Build,id:number,fill:boolean):Piece|undefined{
  const [slot,key,level]=stages[id]
  const current=b.gear[slot]
  const old=pieceByKey.get(current?.key??'')
  const target=pieceByKey.get(key)!
  if(!fill&&(!current||starter(id)))return
  // There is no catalog identity or safe upgrade rule for a custom listing.
  if(current&&(!old||current.listing||current.name||Object.keys(current.custom??{}).length))return
  if(slot==='awake'&&b.cls==='Shai'){
    if(!starter(id)||old?.name.includes('Primordial Artina Sol'))return
    return {key:'psol',level:5}
  }
  if(!available(target,b.cls))return
  if(!current||!old)return {key,level}
  if(old.family==='Apeiron'||old.family==='Preonne')return
  let chosen=key
  let grade=level
  if(old.family===target.family){
    if(target.family==='Sovereign'){
      // Add Fiery at the player's actual grade, including TRI through DEC.
      // Keep sub-weapon reforms, paired class variants and sparse sockets.
      const fiery=target.name.startsWith('Fiery ')&&!old.name.startsWith('Fiery ')
      if(fiery&&level>=2){
        grade=Math.max(level,current.level)
      }else{
        if(current.level>=level)return
        chosen=current.key
      }
    }else if(target.family==='Slumbering Origin'||target.family==='Edana'){
      if(current.level>=level)return
      chosen=current.key
    }else if(target.family==='Alchemy'){
      const name=equipmentName(old,b.cls)
      if(name.includes("Vell's Heart")&&target.name.includes("Khan's Heart")){
        if(target.levels[0]?.dp===2)chosen='blessed'
        else if(target.levels[0]?.dp===4)chosen='exalted'
        else return
      }
    }else if(current.level>=level)return
  }
  if(old.family==='Edana'&&target.family==='Slumbering Origin')return
  if(old.family==='Ekleta'&&target.family==='Kharazad')return
  if(old.family==='Kharazad'&&target.family==='Ekleta'&&current.level===10)grade=Math.max(grade,4)
  const next=pieceByKey.get(chosen)!
  if(!Object.hasOwn(profileFor(next,b.cls).levels,grade))return
  const to:Piece={key:chosen,level:grade}
  if(current.cup&&canUseCup(next))to.cup=current.cup
  if(current.reforges?.length&&canReforge(next)){
    to.reforges=current.reforges
    if(current.reforgeSlots)to.reforgeSlots=current.reforgeSlots
  }
  return to
}

function improvement(before:Build,previous:Summary,id:number,fill:boolean):UpgradeStep|undefined{
  const [slot]=stages[id]
  const from=before.gear[slot]
  const to=nextPiece(before,id,fill)
  if(!to)return
  const build=withPiece(before,slot,to)
  const summary=calculate(build)
  const delta={
    ap:exactAttack(summary,'Succession')-exactAttack(previous,'Succession'),
    aap:exactAttack(summary,'Awakening')-exactAttack(previous,'Awakening'),
    dp:summary.dp-previous.dp
  }
  if(Math.min(delta.ap,delta.aap,delta.dp)<0||!Math.max(delta.ap,delta.aap,delta.dp))return
  const kind=starter(id)&&to.key!=='psol'?'starter':from?.key===to.key?'enhancement':'replacement'
  const edana=pieceByKey.get(to.key)?.family==='Edana'&&pieceByKey.get(from?.key??'')?.family==='Slumbering Origin'&&from?.level===4
  const base=edana?{key:to.key,level:0}:kind==='enhancement'?from:undefined
  const [stage]=base?upgradeMaterials({...before,gear:{[slot]:base}}):[]
  return {slot,before,from,to,kind,build,summary,delta,stage:stage?.nextLevel===to.level?stage:undefined}
}

function helps(s:Summary,step:UpgradeStep,goal:UpgradeGoal,mode:WeaponMode) {
  const {ap,aap,dp}=step.delta
  return (dp&&s.dp<goal.dp)||(ap&&mode!=='Awakening'&&s.ap<goal.ap)||(aap&&mode!=='Succession'&&s.aap<goal.ap)
}

type StepCost=(row:UpgradeStep)=>number|undefined
// Before the later fixed bundles, the guest page compares the silver
// needed to close a fraction of each starting shortfall. In Both mode an
// upgrade to one weapon counts half as much as the same gain to both.
// Rank only independent heads of the queues. Missing prices keep the
// observed sequence instead of promoting an unpriced item to first place.
function priceOrder(original:Build,initial:Summary,start:Summary,ids:number[],mode:WeaponMode,goal:UpgradeGoal,fill:boolean,cost:StepCost){
  const remaining=(s:Summary)=>[
    mode==='Awakening'?0:Math.max(0,goal.ap-projectedAttack(start,s,'Succession')),
    mode==='Succession'?0:Math.max(0,goal.ap-projectedAttack(start,s,'Awakening')),
    Math.max(0,goal.dp-s.dp),
  ]
  const gap=remaining(initial)
  type Entry={id:number;cost:number;gains:number[];order:number}
  const queues=new Map<Slot,Entry[]>()
  let draft=original, summary=initial
  for(const [order,id] of ids.entries()){
    const step=improvement(draft,summary,id,fill)
    if(!step)continue
    const price=cost(step)
    if(price===undefined||!Number.isFinite(price))return ids
    const {ap,aap,dp}=step.delta
    const list=queues.get(step.slot)??[]
    list.push({id,cost:price,gains:[ap,aap,dp],order})
    queues.set(step.slot,list)
    draft=step.build
    summary=step.summary
  }
  const left=[...gap]
  const order:number[]=[]
  const rank=(step:Entry)=>{
    if(!step.cost)return 0
    const fraction=step.gains.reduce((sum,gain,k)=>{
      const weight=mode==='Both'&&k<2?.5:1
      return sum+(gap[k]?weight*Math.min(left[k],gain)/gap[k]:0)
    },0)
    return fraction?step.cost/fraction:Infinity
  }
  while(queues.size){
    const [slot,queue]=[...queues].sort((a,b)=>rank(a[1][0])-rank(b[1][0])||a[1][0].order-b[1][0].order)[0]
    const entry=queue.shift()!
    order.push(entry.id)
    entry.gains.forEach((v,i)=>left[i]=Math.max(0,left[i]-v))
    if(!queue.length)queues.delete(slot)
  }
  return order
}

export function planProgression(original:Build,mode:WeaponMode,milestone:number,fill=true,complete=false,cost?:StepCost){
  const goal=milestones[milestone]
  const targets=progressionTargets(mode)
  const steps:UpgradeStep[]=[]
  let build=original
  const initial=calculate(original)
  let summary=initial
  const reached=()=>meetsGoal(summary,goal,mode)
  const take=(step:UpgradeStep)=>{
    steps.push(step)
    build=step.build
    summary=step.summary
  }
  for(const [index,group] of paths(mode).entries()){
    if(reached()||(!complete&&index>milestone))break
    // Once a stat is met, finish useful steps first. Reconsider the others
    // at this bracket's end, preserving the order within each slot.
    const pending:number[]=[]
    const deferred=new Set<Slot>()
    const focus=milestones[Math.min(index,milestone)]
    const eligible=group.filter(id=>!slotReady(build,stages[id][0],targets[index].get(stages[id][0])!))
    // Cartian, Caphras and Agris split upgrades into curated bundles.
    // Keep their progression order even when another piece looks cheaper.
    const bundled=index>=3&&index<=5
    const ids=cost&&!bundled?priceOrder(build,summary,initial,eligible,mode,focus,fill,cost):eligible
    for(const id of ids){
      if(reached())break
      const [slot]=stages[id]
      if(deferred.has(slot)){pending.push(id);continue}
      const step=improvement(build,summary,id,fill)
      if(!step)continue
      if(!starter(id)&&!helps(summary,step,focus,mode)){
        pending.push(id)
        deferred.add(slot)
      }else take(step)
    }
    for(const id of pending){
      if(reached())break
      const step=improvement(build,summary,id,fill)
      if(step&&(index<=milestone||helps(summary,step,goal,mode)))take(step)
    }
  }
  return {steps,summary,build,reached:reached(),gap:upgradeGap(summary,goal,mode)}
}

export function progressionMarkers(initial:Summary,steps:UpgradeStep[],mode:WeaponMode){
  let before=initial
  return steps.map(row=>{
    const met=milestones.filter(g=>!meetsGoal(before,g,mode)&&meetsGoal(row.summary,g,mode))
    before=row.summary
    return met
  })
}
