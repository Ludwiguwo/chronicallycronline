import { useState, type ReactNode } from 'react'
import {Copy} from 'lucide-react'
import {toast} from 'sonner'
import {Button,Check,Modal} from '@/components/ui'
import {type Build,calculate} from './build'
import {categoryNames, cupVariant, equipmentName, gearGrade, pieceIcon, pieceLabel, slotNames} from './equipment'
import {artifactGrade} from './lightstones'
import type {WheelSlot} from './GearWheel'
import {ArtTile} from './ArtTile'
import {canCopyEquipment,copyEquipment,slotItem} from './copyEquipment'
import {Tip,usePlanner} from './shared'
import './lifeBuilder.css'

function presentation(build:Build,slot:WheelSlot){
  const {artifact,piece,gear,main,side}=slotItem(build,slot)
  const item=gear&&piece?.cup?cupVariant.get(gear.key)??gear:gear
  const name=artifact?.name??(item?equipmentName(item,build.cls):pieceLabel(piece,build.cls))
  const grade=artifact?artifactGrade(artifact):gearGrade(item,build.cls)
  const icon=artifact?.icon??artifact?.id??(piece?pieceIcon(piece,build.cls):undefined)
  const kind=side!==undefined?'Artifact':item?categoryNames[item.type]:main?slotNames[main]:slot.replaceAll('_',' ')
  const title=kind.replace(/\b\w/g,c=>c.toUpperCase())
  return {name,title,grade,art:<ArtTile slot={slot} id={icon} name={name} piece={piece} grade={grade}/>,enabled:!!(piece||artifact)}
}
function CloneDialog({slot,close}:{slot:WheelSlot;close:()=>void}){
  const {b,library,updateOthers}=usePlanner()
  const [picked,setPicked]=useState<string[]>([])
  const candidates=library.builds.filter(other=>canCopyEquipment(b,other,slot))
  const {title,grade,name,art}=presentation(b,slot)
  const isWeapon=slot==='main'||slot==='awake'||slot==='sub'
  const selected=candidates.filter(other=>picked.includes(other.id))
  const all=selected.length===candidates.length
  const confirm=()=>{
    if(!selected.length||!updateOthers)return
    if(updateOthers(other=>picked.includes(other.id)?copyEquipment(b,other,slot):other)){
      toast.success(name+' copied to '+selected.length+(selected.length===1?' build':' builds'))
      close()
    }
  }
  return <Modal open onOpenChange={v=>!v&&close()} className="gp-life-clone-dialog gp-copy-equipment" title={'Clone '+title}>
    <div className="gp-life-clone-item" data-grade={grade}>{art}<strong>{name}</strong></div>
    <div className="gp-life-clone-targets">
      <b>Apply to</b><span>{selected.length} / {candidates.length}</span>
      <Button variant="ghost" size="sm" disabled={!candidates.length} onClick={()=>setPicked(all?[]:candidates.map(other=>other.id))}>
        {all&&candidates.length?'Clear':'Select all'}
      </Button>
    </div>
    <div className="gp-life-copy-list">
      {!!candidates.length&&<div className="gp-copy-labels" aria-hidden><span>AP</span><span>AAP</span><span>DP</span><span>Score</span></div>}
      {candidates.map(other=>{
        const current=presentation(other,slot)
        const {ap,aap,dp,score}=calculate(other)
        const receiving=isWeapon&&b.cls!==other.cls?pieceLabel(copyEquipment(b,other,slot).gear[slot],other.cls):''
        return <Check key={other.id} checked={selected.includes(other)} aria-label={other.name}
          label={<span>{current.art}<span className="gp-copy-summary">
            <strong>{other.name}</strong>
            {receiving&&<small>{other.cls} · {receiving}</small>}
            <span>{ap}</span><span>{aap}</span><span>{dp}</span><span>{score}</span>
          </span></span>}
          onChange={on=>setPicked(on?[...picked,other.id]:picked.filter(id=>id!==other.id))}/>
      })}
      {!candidates.length&&<small className="muted">No other combat build can equip this item.</small>}
    </div>
    <div className="gear-actions">
      <Button onClick={close}>Cancel</Button>
      <Button variant="primary" disabled={!selected.length||!updateOthers} onClick={confirm}>Clone ({selected.length})</Button>
    </div>
  </Modal>
}

export function CloneEquipment({slot,children}:{slot:WheelSlot;children:ReactNode}){
  const {b,library,updateOthers}=usePlanner()
  const [open,show]=useState(false)
  if(!updateOthers||library.builds.length<2)return <>{children}</>
  const {enabled,title}=presentation(b,slot)
  return <div className="gp-life-picker">
    {children}
    <Tip text={'Clone '+title}><Button className="gp-life-clone" variant="ghost" size="icon"
      disabled={!enabled} aria-label="Clone" aria-haspopup="dialog" onClick={()=>show(true)}><Copy size={17}/></Button></Tip>
    {open&&enabled&&<CloneDialog slot={slot} close={()=>show(false)}/>}
  </div>
}
