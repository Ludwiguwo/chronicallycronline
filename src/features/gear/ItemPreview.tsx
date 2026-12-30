import {type ReactNode} from 'react'
import {Check} from 'lucide-react'
import clsx from 'clsx'
import type {Build} from './build'
import {ArtTile} from './ArtTile'
import {arenaSetCount, arenaSets} from './crystals'
import {arenaByKey, arenaIconId} from './solare'
import {
  armorSets, categoryNames, equipmentName, familyCount, gearGrade, gearIcon, levelChoices, reforgeEffect,
  reforgeIcon, reforgeName, pieceGrade, type Category, type Gear, type Piece, type Slot,
} from './equipment'
import {displayStats, equipmentDetails, equipmentLines, MainNumbers, type DisplayStats} from './EquipmentStats'
import {artifactGrade,type Artifact} from './lightstones'
import {socketItem,socketSpecial,socketUrl} from './builderLightstones'
import {socketLines} from './lifeBuilderPresentation'
import {usePlanner} from './shared'
import {type Stats} from './stats'
import {MarketPreview} from './MarketPreview'
import './lifeBuilder.css'
import './item-preview.css'

const kinds:Partial<Record<Category,string>>={
  main:'Main Weapon',sub:'Sub Weapon',awake:'Awakening Weapon',alchemy:'Alchemy Stone',book:'Tome',outfit_armor:'Artifact',
}
export function Heading({name,kind,art,values}:{name:string;kind:string;art:ReactNode;values?:DisplayStats}){
  const hasMain=values&&Object.values(values.main).some(n=>n!==undefined)
  return <span className={clsx('gp-life-preview-name',hasMain&&'gp-life-preview-stats')}>
    {!hasMain&&art}
    <strong>{name}</strong>
    <small>{kind}</small>
    {hasMain&&<span className="gp-life-preview-numbers">{art}<MainNumbers data={values}/></span>}
  </span>
}
function Lines({stats,heading,signed=true}:{stats:Stats;heading?:string;signed?:boolean}){
  const lines=equipmentLines(stats,signed)
  return lines.length?<>{heading&&<small>– {heading}</small>}
    {lines.map(row=><span key={row.key}>{row.label}<b>{row.amount}</b></span>)}
  </>:null
}
export function SetEffect({family,count,size,stats,signed=true}:{family:string;count:number;size:number;stats:Stats;signed?:boolean}){
  const active=count>=size
  return <span className="gp-life-preview-set" data-active={active}>
    <small>{active&&<Check size={12}/>} – {family} · {size}-Set Effect
      {!active&&<span>{count} / {size}</span>}
    </small>
    <Lines stats={stats} signed={signed}/>
  </span>
}
function socketInfo(id:number,arena:boolean){
  if(!arena)return {icon:reforgeIcon(id),name:reforgeName(id),grade:5,stats:reforgeEffect(id)}
  const crystal=arenaByKey.get(id)
  if(crystal)return {icon:arenaIconId(id),name:crystal.name,grade:5,stats:crystal.stats}
}
function Sockets({piece}:{piece:Piece}){
  const values=piece.solare??piece.reforges
  if(!values?.length||piece.solare&&!values.some(Boolean))return null
  return <span className="gp-preview-sockets">
    {values.map((id,i)=>{
      const socket=socketInfo(id,!!piece.solare)
      return socket&&<span key={i}>
        <ArtTile id={socket.icon} name={socket.name} grade={socket.grade}/>
        <span><strong>{socket.name}</strong><small>{equipmentLines(socket.stats).map(r=>r.label+' '+r.amount).join(' · ')}</small></span>
      </span>
    })}
  </span>
}

export function SocketPreview({id,arena=false,replaces}:{id:number;arena?:boolean;replaces?:number}){
  const {b}=usePlanner()
  const socket=socketInfo(id,arena)
  if(!socket)return null
  const {name,grade,icon,stats}=socket
  // Preview replacing this one socket. An already-equipped copy counts once.
  const count=arena?arenaSetCount(b.gear,id)+(replaces===id?0:1):0
  return <span className="gp-life-preview gp-item-preview" data-grade={grade}>
    <Heading name={name} kind={arena?'ARENA OF SOLARE':'SOVEREIGN'} art={<ArtTile name={name} id={icon} grade={grade}/>}/>
    <Lines stats={stats} signed={false}/>
    {arena&&arenaSets.filter(s=>s.key===id).map(s=>
      <SetEffect key={s.count} family={s.family} count={count} size={s.count} stats={s.stats} signed={false}/>
    )}
  </span>
}

// Lazily resolve a candidate when its Radix tooltip opens. The list previews
// max grade, a variant retains the selected level, and the wheel uses the
// actual equipped piece, including its sockets and Caphras.
export function PickerPreview({item,slot,level}:{item:Gear;slot?:Slot;level?:number}){
  const {b}=usePlanner()
  const piece={key:item.key,level:level??levelChoices(item,b.cls).at(-1)??0}
  return <EquipmentPreview item={item} piece={piece} build={b} slot={slot}/>
}
export function EquipmentPreview({item,piece,build:b,slot}:{item:Gear;piece:Piece;build:Build;slot?:Slot}){
  const {level}=piece
  const name=[pieceGrade(piece),equipmentName(item,b.cls)].filter(Boolean).join(' ')
  const grade=gearGrade(item,b.cls)
  const values=equipmentDetails(item,piece,b.cls,true)
  // The compact heading already shows the grade in its title. Only the
  // larger icon beside the main stats carries a second enhancement mark.
  const marked=Object.values(values.main).some(n=>n!==undefined)
  const equipped=slot?{...b.gear,[slot]:{key:item.key,level}}:b.gear
  return <span className="gp-life-preview gp-item-preview" data-grade={grade}>
    <Heading name={name} kind={kinds[item.type]??categoryNames[item.type]} values={values}
      art={<ArtTile id={gearIcon(item,b.cls)} piece={marked?{key:item.key,level}:undefined} grade={grade} name={name}/>}/>
    <Lines stats={values.rest} heading="Item Effect"/>
    {piece.custom&&<Lines stats={piece.custom} heading="Adjustments"/>}
    {item.sets?.map(family=>{
      const count=familyCount(equipped,family)
      return armorSets.filter(s=>s.family===family).map(s=>
        <SetEffect key={family+s.size} family={family} count={count} size={s.size} stats={s.stats}/>
      )
    })}
    <Sockets piece={piece}/>
  </span>
}

export function artifactDetails(item:Artifact) {
  const {dr,eva,hp,monsterDr,monster,ap,stamina,...rest}=item.stats
  const hidden=item.key.startsWith('dehkia-')
  const main=displayStats({dr,eva,hiddenDr:hidden?dr:undefined,hiddenEva:hidden?eva:undefined})
  const lines=socketLines({hp,monsterDr,monster,ap,stamina,...rest}).map(line=>
    line.key==='bSr'?{...line,label:'Black Spirit Rage'}:line)
  return {main,lines}
}
export function ArtifactPreview({item}:{item:Artifact}){
  const {main,lines}=artifactDetails(item)
  const grade=artifactGrade(item)
  return <span className="gp-life-preview gp-item-preview" data-grade={grade}>
    <Heading name={item.name} kind="Sovereign" values={main}
      art={<ArtTile id={item.icon??item.id} grade={grade} name={item.name}/>}/>
    {!!lines.length&&<small>– Item Effect</small>}
    {lines.map(line=><span key={line.key}>{line.label}<b>{line.amount}</b></span>)}
  </span>
}
export function LifeStonePreview({id,inactive}:{id:number;inactive?:boolean}){
  const stone=socketItem(id)
  if(!stone)return null
  const lines=socketLines(stone.stats,socketSpecial(id))
  return <span className="gp-life-preview gp-item-preview" data-grade={3}>
    <Heading name={stone.name} kind="UNLIMITED" art={<span className="gp-art"><img alt="" src={socketUrl(id)}/></span>}/>
    {!lines.length&&<small>No Stats</small>}
    {lines.map(line=><span key={line.key}>{line.label}<b>{line.amount.replace(/^\+/,'')}</b></span>)}
    {id>0&&<MarketPreview id={id}/>}
    {inactive&&<small>Equip this artifact to activate the socket.</small>}
  </span>
}
