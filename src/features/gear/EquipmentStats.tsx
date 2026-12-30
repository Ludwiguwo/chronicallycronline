import {type ReactNode} from 'react'
import clsx from 'clsx'
import {armorSets, familyCount, profileFor, type Gear,type Piece} from './equipment'
import {caphrasDetails} from './enhancing'
import {add,entries, type Stats} from './stats'
import {usePlanner} from './shared'
import {equipmentLines} from './itemEffects'
export {equipmentLines} from './itemEffects'

export function Section({title,right,children,className}:{title:string;right?:ReactNode;children:ReactNode;className?:string}){
  return <section className={clsx("gp-section",className)}>
    <div className="gp-section-heading"><h3>{title}</h3>{right&&<div>{right}</div>}</div>{children}
  </section>
}

export function Effects({stats}:{stats:Stats}){
  return <div className="gp-effects">
    {equipmentLines(stats).map(({key,label,amount})=><div key={key}>
      <span>{label}</span>
      <b>{amount}</b>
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
  let data=add(profile.levels[p.level],cap,includeActive?profile.active:undefined)
  // The combined stone tooltip interleaves its active and passive effects.
  // The editor keeps the two groups separate.
  if(includeActive&&g.type==='alchemy'&&profile.levels[p.level].monsterReduction){
    const {monsterReduction,ap,...rest}=data
    data={...rest,monsterReduction,...(ap?{ap}:{})}
  }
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
export function ItemDetails({item,piece}:{item:Gear;piece:Piece}){
  const {b}=usePlanner()
  const current=equipmentDetails(item,piece,b.cls)
  const labels=mainLabels
  const visible=(Object.keys(labels) as Array<keyof typeof labels>).filter(k=>current.main[k]!=null)
  return <>
    {!!visible.length&&<Section title="Main Stats">
      <div className="gp-main-stats">
        {visible.map(k=>{
          const hidden=k==='dr'||k==='eva'?current.hidden[k]??0:0
          const val=current.main[k]??0
          return <div key={k}>
            <span>{labels[k]}</span>
            <div><b>{k==='ap'&&current.range?current.range.join(' ~ '):val}</b>
              {hidden>0&&<small>+{hidden} hidden</small>}
            </div>
          </div>
        })}
      </div>
    </Section>}
    {entries(current.rest).length>0&&<Section title="Item Effect"><Effects stats={current.rest}/></Section>}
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
