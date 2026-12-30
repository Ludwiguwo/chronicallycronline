import {type ReactNode} from 'react'
import clsx from 'clsx'
import {armorSets, familyCount, profileFor, type Gear,type Piece} from './equipment'
import {caphrasDetails} from './enhancing'
import {add,amount,entries,statNames, type Stat,type Stats} from './stats'
import {usePlanner} from './shared'

export function Section({title,right,children,className}:{title:string;right?:ReactNode;children:ReactNode;className?:string}){
  return <section className={clsx("gp-section",className)}>
    <div className="gp-section-heading"><h3>{title}</h3>{right&&<div>{right}</div>}</div>{children}
  </section>
}

const labels:Partial<Record<Stat,string>>={crit:'Critical Hit Chance',edania:'Extra AP Against Edania',ap:'Hidden AP',hp:'Health Points',resource:'MP/WP/SP',stamina:'Stamina',dr:'Damage Reduction',eva:'Evasion',
  special:'All Special Attack Extra Damage',demi:'Extra AP Against Demihumans',kama:'Extra AP Against Kamasylvian Monsters',
  critLevel:'Critical Hit Level',moveLevel:'Movement Level',lucky:'Luck', bSr:'Black Spirit Rage',rage:'Black Spirit Recovery',
  back:'Additional Back Attack Damage',down:'Additional Down Attack Damage',air:'Additional Air Attack Damage',
  recovery:'HP Recovery Per Hit',jumpMeters:'Jump Height'}
function difference(current:number,next:number|undefined,key?:Stat) {
  if(next===undefined||current===next)return null
  const d=next-current
  return <em className={d>0?'gp-rise':'gp-drop'}>{key?amount(key,d):(d>0?'+':'')+d}</em>
}
function expanded(data:Stats){
  // Keep the display order from the catalog, including paired speed effects.
  const result:Stats={}
  const addKey=(key:Stat,n:number)=>{result[key]=(result[key]??0)+n}
  for(const [key,n] of entries(data)){
    if(key==='speed'){addKey('attackSpeed',n);addKey('castSpeed',n)}
    else if(key==='speedLevel'){addKey('attackLevel',n);addKey('castLevel',n)}
    else addKey(key,n)
  }
  return result
}
export function equipmentLines(stats:Stats,signed=true) {
  return entries(expanded(stats)).map(([key,n])=>({
    key,label:labels[key]??statNames[key],amount:amount(key,n,signed),
  }))
}
export function Effects({stats,preview}:{stats:Stats;preview?:Stats}){
  const shown=expanded(stats)
  const other=preview&&expanded(preview)
  const keys=[...new Set([...Object.keys(shown),...Object.keys(other??{})])] as Stat[]
  return <div className="gp-effects">
    {keys.map(k=><div key={k}>
      <span>{labels[k]??statNames[k]}</span>
      <b>{amount(k,shown[k]??0)}{difference(shown[k]??0,other?(other[k]??0):undefined,k)}</b>
    </div>)}
  </div>
}
const mainLabels={ap:'AP',dp:'DP',accuracy:'Accuracy',dr:'Dmg. Reduc.',eva:'Evasion'}
export function displayStats(data:Stats,range?:number[]){
  const {main,awake,sheet,accuracy,dp,dr,hiddenDr,eva,hiddenEva,...rest}=data
  return {
    main:{
      ap:main??awake??sheet,dp,accuracy,dr:dr===undefined?undefined:dr-(hiddenDr??0),eva:eva===undefined?undefined:eva-(hiddenEva??0),
    },
    range,hidden:{dr:hiddenDr,eva:hiddenEva}, rest,
  }
}
export function equipmentDetails(g:Gear,p:Piece,cls:string,includeActive=false){
  const profile=profileFor(g,cls)
  const cap=caphrasDetails(g,p)?.stats
  const data=add(profile.levels[p.level],cap,includeActive?profile.active:undefined)
  const range=profile.ranges?.[p.level]
  const added=cap?.main??cap?.awake??cap?.sheet??0
  return {
    ...displayStats(data,range?[range[0]+added,range[1]+added]:undefined),
    active:profile.active,cap,
  }
}
export type DisplayStats=ReturnType<typeof displayStats>
export function MainNumbers({data}:{data:DisplayStats}){
  return <span className="gp-preview-numbers">
    {(Object.keys(mainLabels) as Array<keyof typeof mainLabels>).map(k=>{
      const value=data.main[k]
      const hidden=k==='dr'||k==='eva'?data.hidden[k]:undefined
      if(value===undefined)return null
      return <span key={k} data-core={k==='ap'||k==='dp'}>{mainLabels[k]} <b>{k==='ap'&&data.range?data.range.join(' ~ '):value}</b>
        {!!hidden&&<em> (+{hidden})</em>}</span>
    })}
  </span>
}
function CaphrasStats({stats}:{stats:Stats}){
  const data=displayStats(add(stats))
  return <Section title="Caphras">
    <MainNumbers data={data}/>
    {!!entries(data.rest).length&&<div className="gp-caph-effects">
      <small>– Item Effect</small><Effects stats={data.rest}/>
    </div>}
  </Section>
}
export function ItemDetails({item,piece,preview}:{item:Gear;piece:Piece;preview?:Piece}){
  const {b}=usePlanner()
  const current=equipmentDetails(item,piece,b.cls)
  const next=preview&&equipmentDetails(item,preview,b.cls)
  const labels=mainLabels
  const visible=(Object.keys(labels) as Array<keyof typeof labels>).filter(k=>current.main[k]!=null||next?.main[k]!=null)
  return <>
    {!!visible.length&&<Section title="Main Stats">
      <div className="gp-main-stats">
        {visible.map(k=>{
          const hidden=k==='dr'||k==='eva'?current.hidden[k]??0:0
          const nextHidden=k==='dr'||k==='eva'?next?.hidden[k]??0:0
          const val=current.main[k]??0
          return <div key={k}>
            <span>{labels[k]}</span>
            <div><b>{k==='ap'&&current.range?current.range.join(' ~ '):val}</b>
              {hidden>0&&<small>+{hidden} hidden</small>}
              {difference(val,next?next.main[k]??0:undefined)}
              {next&&hidden!==nextHidden&&<span>{difference(hidden,nextHidden)} hidden</span>}
            </div>
          </div>
        })}
      </div>
    </Section>}
    {(entries(current.rest).length>0||next&&entries(next.rest).length>0)&&<Section title="Item Effect"><Effects stats={current.rest} preview={next?.rest}/></Section>}
    {current.active&&<Section title="Alchemy Stone Effect"><Effects stats={current.active}/></Section>}
    {piece.custom&&entries(piece.custom).length>0&&<Section title="Adjustments"><Effects stats={piece.custom}/></Section>}
    {item.sets?.length?<Section title="Set Effects">
      {item.sets.map(family=>{
        const thresholds=armorSets.filter(s=>s.family===family)
        const count=familyCount(b.gear,family)
        const max=Math.max(0,...thresholds.map(s=>s.size))
        if(!max)return null
        return <section className="gp-set" key={family}>
          <div className="gp-set-title"><b>{family}</b> {count} / {max}
            <span>{Array.from({length:max},(_,i)=><i key={i} data-active={i<count}/>)}</span>
          </div>
          {thresholds.map(t=><div className="gp-threshold" key={t.size} data-active={count>=t.size}>
            <small>{t.size}-Set Effect</small><Effects stats={t.stats}/>
          </div>)}
        </section>
      })}
    </Section>:null}
    {!!piece.caphras&&current.cap&&<CaphrasStats stats={current.cap}/>}
  </>
}
