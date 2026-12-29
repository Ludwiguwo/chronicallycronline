import type { CSSProperties, ReactNode } from 'react'
import { Tooltip } from 'radix-ui'
import { Pencil, TriangleAlert } from 'lucide-react'
import clsx from 'clsx'
import { Button } from '@/components/ui'
import { type Build } from './build'
import { crystalById, crystalIconId, lockReason } from './crystals'
import { reforgeName, gearGrade, pieceByKey, pieceIcon, pieceLabel, pieceStats, slotNames, slots, enhanceMark, type Piece, type Slot } from './equipment'
import { classEmblemUrl, emptySlotUrl, gearItemUrl } from './itemArtwork'
import { artifactByKey, artifactGrade, stoneById, stoneIconId } from './lightstones'
import { Tip } from './shared'
import { arenaByKey } from './solare'
import { socketItem, socketSpecial } from './builderLightstones'
import { socketLines } from './lifeBuilderPresentation'
import { describe } from './stats'
import './wheel.css'

export const extraNames = {
  book: 'Adventurer’s tome', back: 'Back', outfit_armor: 'Outfit armor',
  outfit_helmet: 'Outfit helmet', outfit_gloves: 'Outfit gloves', outfit_shoes: 'Outfit shoes',
}
export type ExtraSlot = keyof typeof extraNames
export type WheelSlot = Slot | ExtraSlot | 'artifact1' | 'artifact2'
type Point = [x: number, y: number, size?: number]
// The reference equipment area is 386 by 399 at full desktop width.
// Keep the two weapon rows and the book/back corners independent of the orbit.
const layout: Record<WheelSlot, Point> = {
  main:[109,322], sub:[228,322], awake:[168,333], helmet:[109,12], chest:[228,12],
  ring1:[287,49],ring2:[324,108],gloves:[324,227],necklace:[287,285],belt:[51,285],shoes:[14,227],
  ear1:[51,49],ear2:[14,108],alchemy:[169,154],book:[0,341],back:[337,341],
  artifact1:[3,167],artifact2:[334,167],outfit_armor:[205,93,44],outfit_helmet:[136,93,44],
  outfit_gloves:[251,144,44],outfit_shoes:[90,144,44],
}
const position = ([x,y,size=48]:Point):CSSProperties => ({
  left:x / 386 * 100 + '%', top:y / 399 * 100 + '%', width:size / 386 * 100 + '%',
})
const crystalPattern = [12,null,0,null,13,null,1,2,3,null,4,5,16,6,7,null,8,9,10,null,14,null,11,null,15] as const
export function ArtTile({id,name,slot,piece,grade,children}:{id?:number;name:string;slot?:string;piece?:Piece;grade?:number;children?:ReactNode}){
  return <span className={clsx('gp-art',!id&&!piece&&'gp-unfilled')} data-grade={grade} title={name}>
    {id ? <img src={gearItemUrl(id)} alt="" draggable={false}/> :
      piece ? <Pencil size={16} aria-hidden/> : slot ? <img className="gp-empty-art" src={emptySlotUrl(slot)} alt="" draggable={false}/> : null}
    {enhanceMark(piece)&&<b>{enhanceMark(piece)}</b>}
    {piece?.caphras ? <small>{piece.caphras}</small> : null}
    {piece?.cup ? <i className="gp-cup" aria-label="Reformed"/> : null}
    {children}
  </span>
}
function MiniCrystals({build:b,onClick,name}:{build:Build;onClick?:()=>void;name?:string}){
  const count=b.crystals.filter(Boolean).length
  const dot=(i:number|null,index:number)=>{
    if(i===null)return <span key={index}/>
    const c=crystalById.get(b.crystals[i])
    const locked=!!lockReason(i,b.gear,b.unlocks)
    const icon=c ? crystalIconId(c.id) : 0
    return <span key={index} className={clsx('gp-crystal',locked&&'gp-locked',c&&'gp-filled')} title={c?.name}>
      {icon>0&&<img src={gearItemUrl(icon)} alt=""/>}
    </span>
  }
  return <Tip text={count ? count+' crystals selected' : 'Set up crystals'}>
    <Button className="gp-mini" variant="ghost" aria-label="Crystal preset" disabled={!onClick} onClick={onClick}>
      <span>{crystalPattern.map(dot)}</span><span>{[17,18,19,20,21,22].map(dot)}</span>
      <small className={count?'':'gp-none'}>{name || (count ? count+' crystals' : 'None')}</small>
    </Button>
  </Tip>
}

export interface GearWheelProps{
  build:Build
  selected?:WheelSlot
  onSlot?:(slot:Slot)=>void
  onExtra?:(slot:ExtraSlot)=>void
  onArtifact?:(slot:number)=>void
  onStone?:(position:0|1|2|3)=>void
  onClearStone?:(position:number)=>void
  onCrystals?:()=>void
  onBlessing?:(key:'sun'|'moon')=>void
  onUnequip?:(slot:WheelSlot)=>void
  crystalName?:string
  className?:string
}
export function GearWheel({build:b,selected,onSlot,onExtra,onArtifact,onStone,onClearStone,onCrystals,onBlessing,onUnequip,crystalName,className}:GearWheelProps){
  function tile(slot:WheelSlot){
    const equipped = slots.includes(slot as Slot)
    const artifact = slot==='artifact1'?0:slot==='artifact2'?1:undefined
    const a=artifact===undefined?undefined:artifactByKey.get(b.artifacts[artifact])
    const p=equipped?b.gear[slot as Slot]:b.extras?.[slot]
    const g=pieceByKey.get(p?.key??'')
    const name=artifact!==undefined?'Artifact '+(artifact+1):equipped?slotNames[slot as Slot]:extraNames[slot as ExtraSlot]
    const id=p ? pieceIcon(p,b.cls) : a?.icon??a?.id
    const label=a?.name??pieceLabel(p,b.cls)
    const action=artifact!==undefined?onArtifact&&(()=>onArtifact(artifact)):
      equipped?onSlot&&(()=>onSlot(slot as Slot)):onExtra&&(()=>onExtra(slot as ExtraSlot))
    const decorative=slot.startsWith('outfit_')&&slot!=='outfit_armor'
    const sockets=p?.solare?.flatMap((key,socket)=>key?[{name:arenaByKey.get(key)!.name,socket}]:[])
      ??p?.reforges?.map((key,i)=>({name:reforgeName(key),socket:p.reforgeSlots?.[i]??i}))??[]
    const detail=p?describe(pieceStats(p,b.cls)):a?describe(a.stats):''
    return <Tip key={slot} text={<><b>{name}{p||a?' · '+label:''}</b>{detail&&<div>{detail}</div>}{sockets.map(({name,socket})=><div key={socket}>Crystal Slot {socket+1} · {name}</div>)}{onUnequip&&(p||a)&&<small>Right-click to remove</small>}</>}>
      <Button variant="ghost" aria-label={name+' · '+label} aria-pressed={selected===slot}
        data-slot={slot} disabled={!action||decorative}
        style={position(layout[slot])} className={clsx('gp-slot',decorative&&'gp-ornament')}
        onContextMenu={e=>{if(onUnequip&&(p||a)){e.preventDefault();onUnequip(slot)}}}
        onKeyDown={e=>{if(onUnequip&&(e.key==='Delete'||e.key==='Backspace')&&(p||a)){e.preventDefault();onUnequip(slot)}}}
        onClick={action}>
        <ArtTile id={id} name={label} slot={slot} piece={p} grade={gearGrade(g,b.cls)??(a?artifactGrade(a):undefined)}>
          {sockets.length>0&&<span className="gp-reforges">{sockets.map(({name,socket})=><i key={socket} data-socket={socket+1} aria-label={'Crystal Slot '+(socket+1)+' · '+name}/>)}</span>}
        </ArtTile>
      </Button>
    </Tip>
  }
  return <Tooltip.Provider delayDuration={260}>
    <div className={clsx('gp-wheel',className)} role="group" aria-label="Equipment slots">
      <div className="gp-orbit"/><img className="gp-emblem" alt={b.cls} src={classEmblemUrl(b.cls)} draggable={false}/>
      <div className="gp-blessings">
        {(['sun','moon'] as const).map(key=>{
          const label=key==='sun'?'Warm Sun · AP +1':'Soft Moon · DP +1'
          const hint=key==='moon'?<><strong>{label}</strong><div>The channel bonus can fail to apply in game. Check your displayed DP before including it.</div></>:label
          return <Tip key={key} text={hint}><Button variant="ghost" aria-label={label} disabled={!onBlessing}
            aria-pressed={!!b.blessings?.[key]} onClick={()=>onBlessing?.(key)}>
            <img alt="" src={'/gear/'+key+'.png'}/>
            {key==='moon'&&<TriangleAlert aria-hidden className="gp-moon-warning" size={13} strokeWidth={2.5}/>}
          </Button></Tip>
        })}
      </div>
      {(Object.keys(layout) as WheelSlot[]).map(tile)}
      {b.stones.map((id,i)=>{
        const stone=stoneById[id]
        if(!stone)return null
        return <Tip key={i} text={<><b>{stone.name}</b><div>{socketLines(socketItem(id)!.stats,socketSpecial(id)).map(row=>row.label+' '+row.amount).join(' · ')}</div>{!b.artifacts[Math.floor(i/2)]&&<small>Equip this artifact to activate the socket.</small>}</>}>
          <Button className="gp-stone" style={position([i<2?55:309,167+(i%2)*25,21])} variant="ghost" disabled={!onStone}
          onContextMenu={e=>{if(onClearStone){e.preventDefault();onClearStone(i)}}}
          onKeyDown={e=>{if(onClearStone&&(e.key==='Backspace'||e.key==='Delete')){e.preventDefault();onClearStone(i)}}}
          aria-label={'Lightstone '+(i+1)+' · '+stone.name} onClick={()=>onStone?.(i as 0|1|2|3)}>
          <img alt="" src={gearItemUrl(stoneIconId(id))}/></Button></Tip>
      })}
      <MiniCrystals build={b} onClick={onCrystals} name={crystalName}/>
    </div>
  </Tooltip.Provider>
}
export default GearWheel
