import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Select as RadixSelect, Tabs, ToggleGroup, Tooltip } from 'radix-ui'
import { Check as CheckIcon, ChevronDown, Copy } from 'lucide-react'
import clsx from 'clsx'
import { toast } from 'sonner'
import { Button, Check, Modal, Select } from '@/components/ui'
import { useSaved } from '@/lib/state'
import {useBuilderViewport} from './plannerViewport'
import { BuildHeader } from './BuildHeader'
import { BuilderTabs } from './BuilderTabs'
import { CrystalPanel } from './CrystalPage'
import { ConsumablePanel } from './ConsumablesPage'
import { Effects, Section } from './EquipmentStats'
import { ItemSelector, type ItemChoice } from './ItemSelector'
import { LifeArtifactSlots, LifeStonePreview } from './LifeArtifacts'
import { type SortBy, sorting } from './equipmentSelection'
import { emptySlotUrl } from './itemArtwork'
import { emptyLifeGear, lifeSkill, lifeSkillUrl, type LifeGear } from './lifeGear'
import {
  isSharedSlot, khanVariants, lifeItemByKey, lifeItemUrl, lifeOptions, lifeSkills, lifeSlots, lifeTools,
  type LifeItem, type LifeSkill, type LifeSlot,
} from './lifeBuilderItems'
import {
  copyLifeSlot, equipLife, isArtifactSlot, lifeMark, lifePiece, lifeSets, lifeStones, lifeTitle,
  setLifeSockets, skillSlots, socketItem, socketUrl, type LifePiece,
} from './lifeBuilderModel'
import { lifeDeltas, lifeDetails, lifeEmptyUrl, lifeType } from './lifeBuilderPresentation'
import { Tip, options, usePlanner } from './shared'
import './builder.css'
import './equipment-editor.css'
import './wheel.css'
import './lifeBuilder.css'

const tabs = ['Equipment','Crystals','Consumables'] as const
type Panel = typeof tabs[number]

function LifeSkillSelect({value,choose}:{value:LifeSkill;choose:(skill:LifeSkill)=>void}){
  return <RadixSelect.Root value={value} onValueChange={v=>choose(v as LifeSkill)}>
    <RadixSelect.Trigger className="gp-life-skill" aria-label="Life skill">
      <img src={lifeSkillUrl(value)} alt=""/>
      <RadixSelect.Value/>
      <RadixSelect.Icon asChild><ChevronDown size={16}/></RadixSelect.Icon>
    </RadixSelect.Trigger>
    <RadixSelect.Portal>
      <RadixSelect.Content className="gp-life-skills" position="popper" sideOffset={0} collisionPadding={8}
        onCloseAutoFocus={event=>{
          // A new discipline can open the armor picker on the same render.
          // Restoring focus to the wheel would immediately dismiss that list.
          const search=document.querySelector<HTMLInputElement>('.gp-select-content[aria-label="Armor choices"] input')
          if(search){
            event.preventDefault()
            search.focus({preventScroll:true})
          }
        }}>
        <RadixSelect.Viewport>
          {lifeSkills.map(skill=>
            <RadixSelect.Item key={skill} value={skill} textValue={skill} className="gp-life-skill-item">
              <img src={lifeSkillUrl(skill)} alt=""/>
              <RadixSelect.ItemText>{skill}</RadixSelect.ItemText>
              <RadixSelect.ItemIndicator><CheckIcon size={13}/></RadixSelect.ItemIndicator>
            </RadixSelect.Item>
          )}
        </RadixSelect.Viewport>
      </RadixSelect.Content>
    </RadixSelect.Portal>
  </RadixSelect.Root>
}

type Point=[x:number,y:number,size?:number]
// Slots are positioned in the same 386 × 399 coordinate system as GearWheel.
// The tool strip below it reserves the same space for every skill.
const wheelSlots:Partial<Record<LifeSlot,Point>>={
  armor:[228,12],artifact1:[3,167],artifact2:[334,167],back:[337,341],book:[0,341],
  outfit_armor:[205,93,44],ring1:[287,49],ring2:[324,108],necklace:[287,285],belt:[51,285],
  earring1:[51,49],earring2:[14,108],alchemy_stone:[169,154],orb:[109,322],knot:[228,322],
}
const mirrorSlots:Record<string,Point>={
  helmet:[109,12],gloves:[324,227],shoes:[14,227],
  outfit_helmet:[136,93,44],outfit_gloves:[251,144,44],outfit_shoes:[90,144,44],
}
const position=([x,y,size=48]:Point):CSSProperties=>({
  left:x/386*100+'%',top:y/399*100+'%',width:size/386*100+'%',
})

function LifeArt({item,level=0,empty}:{item?:LifeItem;level?:number;empty?:string}){
  const art=item?lifeItemUrl(item):empty
  return <span className={clsx('gp-art',!item&&'gp-unfilled')} data-grade={item?.grade}>
    {art&&<img className={!item?'gp-empty-art':undefined} src={art} alt="" draggable={false}/>}
    {item&&level>0&&<b>{lifeMark(item,level)}</b>}
  </span>
}

function LifePreview({item,slot=item.slot,level=item.max,remove=false}:{item:LifeItem;slot?:LifeSlot;level?:number;remove?:boolean}){
  const {b}=usePlanner()
  const {main,lines}=lifeDetails(item,level)
  const g=b.lifeGear??emptyLifeGear
  const sets=item.sets.length?lifeSets(equipLife(g,lifeSkill(b),slot,item,level)).filter(s=>item.sets.includes(s.family)):[]
  return <span className="gp-life-preview" data-grade={item.grade}>
    <span className={clsx('gp-life-preview-name',main.length>0&&'gp-life-preview-stats')}>
      {!main.length&&<LifeArt item={item}/>}
      <strong>{lifeTitle(item,level)}</strong>
      <small>{lifeType(item).split(' · ')[0]}</small>
      {!!main.length&&<span className="gp-life-preview-numbers">
        <LifeArt item={item} level={level}/>
        <span>{main.map(line=><span key={line.key}>{line.label} <b>{line.value}</b>
          {line.hidden>0&&<em> (+{line.hidden})</em>}</span>)}</span>
      </span>}
    </span>
    {!!lines.length&&<small>– Item Effect</small>}
    {lines.map(line=><span key={line.key}>{line.label}<b>{line.amount}</b></span>)}
    {sets.map(({family,count,rate})=>[2,4,6].map(size=>
      <span key={family+size} className="gp-life-preview-set" data-active={count>=size}>
        <small>{count>=size&&<CheckIcon size={12}/>} – {family} · {size}-Set Effect
          {count<size&&<span>{count} / {size}</span>}
        </small>
        <span>Life EXP<b>+{rate}%</b></span>
      </span>
    ))}
    {remove&&<small>Right-click to remove</small>}
  </span>
}
const slotItem=(piece?:LifePiece)=>piece?lifeItemByKey.get(piece.key):undefined

type WheelProps={
  compact?:boolean
  selected?:LifeSlot
  open:(slot:LifeSlot,socket?:number)=>void
  choose:(skill:LifeSkill)=>void
}
export function LifeWheel({selected,open,choose,compact}:WheelProps){
  const {b,change}=usePlanner()
  const g=b.lifeGear??emptyLifeGear, skill=lifeSkill(b)
  const tools=lifeTools[skill]
  function slotButton(slot:LifeSlot){
    const piece=lifePiece(g,skill,slot), item=slotItem(piece)
    const name=lifeSlots[slot], label=item?lifeTitle(item,piece!.level):'Unequipped'
    const remove=()=>change({lifeGear:equipLife(g,skill,slot)})
    const point=wheelSlots[slot]
    return <Tip key={slot} text={item?<LifePreview slot={slot} item={item} level={piece?.level} remove/>:name}>
      <Button variant="ghost" className="gp-slot" style={point&&position(point)} data-slot={slot}
        aria-pressed={selected===slot} aria-label={name+' · '+label}
        onClick={()=>open(slot)} onContextMenu={e=>{if(item){e.preventDefault();remove()}}}
        onKeyDown={e=>{if(item&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();remove()}}}>
        <LifeArt item={item} level={piece?.level} empty={lifeEmptyUrl(slot)}/>
      </Button>
    </Tip>
  }
  return <section className={clsx("gp-life-card gear-loadout",!compact&&"gp-combat-card")}>
    {!compact&&<BuildHeader/>}
    <div className="gp-wheel gp-life-wheel" role="group" aria-label="Life equipment">
      <div className="gp-orbit"/>
      <img className="gp-emblem" alt="" src={lifeSkillUrl(skill)} draggable={false}/>
      {(Object.keys(wheelSlots) as LifeSlot[]).filter(s=>s!=='knot'||skillSlots(skill).includes('knot')).map(slotButton)}
      {Object.entries(mirrorSlots).map(([name,point])=>{
        const piece=lifePiece(g,skill,name.startsWith('outfit')?'outfit_armor':'armor')
        return <span key={name} style={position(point)} className="gp-slot gp-life-mirror" aria-hidden>
          <LifeArt item={slotItem(piece)} level={piece?.level} empty={emptySlotUrl(name)}/>
        </span>
      })}
      {lifeStones(g,skill).map((id,index)=>{
        const stone=socketItem(id)
        if(!stone)return null
        const slot=index<2?'artifact1':'artifact2'
        return <Tip key={index} text={<LifeStonePreview id={id}/>}>
          <Button className="gp-stone" style={position([index<2?54:309,167+index%2*25,22])} variant="ghost"
            aria-label={'Lightstone '+(index+1)+' · '+stone.name} onClick={()=>open(slot,index)}
            onContextMenu={e=>{e.preventDefault();change({lifeGear:setLifeSockets(g,skill,lifeStones(g,skill).toSpliced(index,1,0))})}}>
            <img src={socketUrl(id)} alt=""/>
          </Button>
        </Tip>
      })}
      <LifeSkillSelect value={skill} choose={choose}/>
    </div>
    <div className="gp-wheel gp-life-tools" role="group" aria-label={skill+' tools'}>{tools.map(slotButton)}</div>
  </section>
}

function LifeLevels({item,level,onChange}:{item:LifeItem;level:number;onChange:(level:number)=>void}){
  return <Section title="Enhancement Level" right={<span className="gp-hover-hint">Hover a level to compare</span>}>
    <ToggleGroup.Root type="single" className="gp-levels" value={String(level)} aria-label="Enhancement Level"
      onValueChange={v=>{if(v!=='')onChange(+v)}}>
      {Array.from({length:item.max+1},(_,n)=>{
        const deltas=lifeDeltas(item,level,n)
        return <Tooltip.Root key={n} delayDuration={100}>
          <Tooltip.Trigger asChild>
            <ToggleGroup.Item value={String(n)} aria-label={'Enhancement level '+lifeMark(item,n,true)}>
              {lifeMark(item,n,true)}
            </ToggleGroup.Item>
          </Tooltip.Trigger>
          {!!deltas.length&&<Tooltip.Portal><Tooltip.Content className="gear-tooltip gp-life-deltas" sideOffset={7}>
            {deltas.map(row=><div key={row.key}>
              <span>{row.label}</span><b className={row.beneficial?'gp-rise':'gp-drop'}>{row.amount}</b>
            </div>)}
          </Tooltip.Content></Tooltip.Portal>}
        </Tooltip.Root>
      })}
    </ToggleGroup.Root>
  </Section>
}

function LifeEffects({g,item,level}:{g:LifeGear;item:LifeItem;level:number}){
  const {main,lines}=lifeDetails(item,level)
  const sets=lifeSets(g).filter(s=>item.sets.includes(s.family))
  return <>
    {main.length>0&&<Section title="Main Stats">
      <div className="gp-main-stats">
        {main.map(line=><div key={line.key}>
          <span>{line.label}</span>
          <div><b>{line.value}</b>{line.hidden>0&&<small>+{line.hidden} hidden</small>}</div>
        </div>)}
      </div>
    </Section>}
    {lines.length>0&&<Section title="Item Effect">
      <div className="gp-effects">
        {lines.map(line=><div key={line.key}><span>{line.label}</span><b>{line.amount}</b></div>)}
      </div>
    </Section>}
    {sets.length>0&&<Section title="Set Effects">
      {sets.map(({family,count,rate})=><section className="gp-set" key={family}>
        <div className="gp-set-title"><b>{family}</b> {count} / 6
          <span>{Array.from({length:6},(_,i)=><i key={i} data-active={i<count}/>)}</span>
        </div>
        {[2,4,6].map(size=><div key={size} className="gp-threshold" data-active={count>=size}>
          <small>{size}-Set Effect</small><Effects stats={{lifeExp:rate}}/>
        </div>)}
      </section>)}
    </Section>}
  </>
}
function CloneSlot({item,slot,level,close}:{item:LifeItem;slot:LifeSlot;level:number;close:()=>void}){
  const {b,library,updateOthers}=usePlanner()
  const [picked,setPicked]=useState<string[]>([])
  const candidates=library.builds.filter(other=>other.id!==b.id&&other.kind==='life')
  const skill=lifeSkill(b)
  const all=picked.length===candidates.length
  const confirm=()=>{
    if(!picked.length||!b.lifeGear||!updateOthers)return
    const source=b.lifeGear
    const saved=updateOthers(other=>{
      if(other.kind!=='life'||!picked.includes(other.id))return other
      return {...other,lifeGear:copyLifeSlot(source,other.lifeGear??emptyLifeGear,skill,slot)}
    })
    if(saved){
      toast.success(item.name+' copied to '+picked.length+(picked.length===1?' build':' builds'))
      close()
    }
  }
  return <Modal open onOpenChange={v=>!v&&close()} className="gp-life-clone-dialog" title={'Clone '+lifeType(item).split(' · ')[0]}>
    <div className="gp-life-clone-item" data-grade={item.grade}>
      <LifeArt item={item} level={level}/>
      <div><strong>{item.name}</strong><small>{isSharedSlot(slot)?'Shared':skill} · {lifeSlots[slot]}</small></div>
    </div>
    <div className="gp-life-clone-targets">
      <b>Apply to</b><span>{picked.length} / {candidates.length}</span>
      <Button variant="ghost" size="sm" disabled={!candidates.length} onClick={()=>setPicked(all?[]:candidates.map(other=>other.id))}>
        {all?'Clear':'Select all'}
      </Button>
    </div>
    <div className="gp-life-copy-list">
      {candidates.map(other=>{
        const current=lifePiece(other.lifeGear??emptyLifeGear,skill,slot)
        const existing=slotItem(current)
        return <Check key={other.id} checked={picked.includes(other.id)} aria-label={other.name}
          label={<span><strong>{other.name}</strong>
            <small>{existing?lifeTitle(existing,current!.level):'Unequipped'}</small>
          </span>}
          onChange={on=>setPicked(on?[...picked,other.id]:picked.filter(id=>id!==other.id))}/>
      })}
      {!candidates.length&&<small className="muted">Create another Lifeskill build to copy this item.</small>}
    </div>
    <div className="gear-actions">
      <Button onClick={close}>Cancel</Button>
      <Button variant="primary" disabled={!picked.length||!updateOthers} onClick={confirm}>Clone ({picked.length})</Button>
    </div>
  </Modal>
}

function asChoice(item:LifeItem,slot:LifeSlot):ItemChoice{
  const {lines}=lifeDetails(item,item.max)
  return {
    key:item.key,name:item.name,grade:item.grade,image:lifeItemUrl(item),subtitle:lifeType(item),
    keywords:[item.id,...lines.map(line=>line.label)].filter(Boolean).join(' '),
    tooltip:<LifePreview item={item} slot={slot}/>,
  }
}

export function LifeEditor({slot,socket,autoOpen=true}:{slot:LifeSlot;socket?:number;autoOpen?:boolean}){
  const {b,change}=usePlanner()
  const [clone,showClone]=useState(false)
  const [sort,setSort]=useSaved<SortBy>('gear.equipment.sort','Rarity')
  const sortBy=sorting.includes(sort)?sort:'Rarity'
  const skill=lifeSkill(b)
  const choices=useMemo(()=>lifeOptions(slot,skill,sortBy==='Popularity'?'sorting':sortBy==='Evasion'?'ev':'rarity').map(item=>asChoice(item,slot)),
    [slot,skill,sortBy])
  const g=b.lifeGear??emptyLifeGear
  const piece=lifePiece(g,skill,slot), item=slotItem(piece)
  const current=item?{...asChoice(item,slot),tooltip:<LifePreview item={item} slot={slot} level={piece?.level}/>} : undefined
  const save=(value?:LifeItem,level?:number)=>{
    const next=equipLife(g,skill,slot,value,level)
    if(!value&&item&&isArtifactSlot(slot)){
      const stones=lifeStones(g,skill).toSpliced(slot==='artifact1'?0:2,2,0,0)
      return change({lifeGear:setLifeSockets(next,skill,stones)})
    }
    return change({lifeGear:next})
  }
  const name=lifeSlots[slot]
  return <div className="gp-equipment gp-life-equipment" aria-label={name+' editor'}>
    <Section className="gp-pick-section" title="Item" right={<div className="gp-sort">
      <span>Sort</span>
      <Select aria-label="Sort equipment" value={sortBy} options={options(sorting)} onChange={v=>setSort(v as SortBy)}/>
    </div>}>
      <div className="gp-life-picker">
        <ItemSelector label={name} current={current} options={choices}
          onChange={key=>save(lifeItemByKey.get(key))} onRemove={()=>save()} autoOpen={autoOpen&&!piece}
          artwork={<LifeArt item={item} level={piece?.level} empty={lifeEmptyUrl(slot)}/>}/>
        <Tip text={'Clone '+name.toLowerCase()}>
          <Button className="gp-life-clone" variant="ghost" size="icon" aria-label="Clone" disabled={!item}
            aria-haspopup="dialog" onClick={()=>showClone(true)}><Copy size={17}/></Button>
        </Tip>
      </div>
      {!piece&&<div className="gp-pick-space" aria-hidden/>}
    </Section>
    {item&&piece&&<>
      {khanVariants.includes(item)&&<Section title="Variants">
        <div className="gp-variants" role="group" aria-label="Variants">
          {khanVariants.map(variant=><Tip text={<LifePreview item={variant}/>} key={variant.key}>
            <Button className="gp-variant" variant="ghost" aria-pressed={variant===item}
              aria-label={variant.name} onClick={()=>save(variant)}>
              <LifeArt item={variant}/>
            </Button>
          </Tip>)}
        </div>
      </Section>}
      {item.max>0&&<LifeLevels item={item} level={piece.level} onChange={n=>save(item,n)}/>}
      {isArtifactSlot(slot)?
        <LifeArtifactSlots side={slot==='artifact1'?0:1} socket={socket}>
          <LifeEffects g={g} item={item} level={piece.level}/>
        </LifeArtifactSlots>:
        <LifeEffects g={g} item={item} level={piece.level}/>}
      {clone&&<CloneSlot item={item} level={piece.level} slot={slot} close={()=>showClone(false)}/>}
    </>}
  </div>
}

type ColumnProps={builds:ReactNode;panel:Panel;setPanel:(v:Panel)=>void}
function LifeColumns({builds,panel,setPanel}:ColumnProps){
  const {b,change}=usePlanner()
  const [opened,markOpen]=useState<string|undefined>(b.id)
  if(opened&&opened!==b.id)markOpen(undefined)
  const {view,edit}=useBuilderViewport()
  const [selection,select]=useState<{slot:LifeSlot;socket?:number;revision:number}>({slot:'armor',revision:0})
  const skill=lifeSkill(b)
  // Switching away and back through undo or a restored build must not leave
  // a fishing editor attached to a gathering loadout.
  const slot=isSharedSlot(selection.slot)||skillSlots(skill).includes(selection.slot)?selection.slot:'armor'
  const open=(slot:LifeSlot,socket?:number)=>{
    edit?.()
    markOpen(b.id)
    select(prev=>({slot,socket,revision:prev.revision+1}))
    setPanel('Equipment')
  }
  const choose=(skill:LifeSkill)=>{
    markOpen(b.id)
    if(change({lifeGear:{...(b.lifeGear??emptyLifeGear),skill}}))
      select(prev=>({slot:'armor',revision:prev.revision+1}))
  }
  const missing:Partial<Record<Panel,boolean>>={Crystals:!b.crystals.some(Boolean),Consumables:!b.session.ids.length}
  return <>
    <div className="gp-builder-left">
      <LifeWheel selected={slot} open={open} choose={choose}/>
      {builds}
    </div>
    {(!view||view==='Edit')&&<Tabs.Root value={panel} onValueChange={v=>setPanel(v as Panel)} className="gp-center gp-life-center">
      <BuilderTabs names={tabs} missing={missing}/>
      <Tabs.Content value="Equipment" className="gp-center-panel">
        <LifeEditor key={b.id+'-'+skill+'-'+selection.revision} slot={slot} autoOpen={!!opened} socket={opened?selection.socket:undefined}/>
      </Tabs.Content>
      <Tabs.Content value="Crystals" className="gp-center-panel"><CrystalPanel/></Tabs.Content>
      <Tabs.Content value="Consumables" className="gp-center-panel"><ConsumablePanel/></Tabs.Content>
    </Tabs.Root>}
  </>
}

export default function LifeBuilder(props:ColumnProps){
  return <Tooltip.Provider delayDuration={180}>
    <LifeColumns {...props}/>
  </Tooltip.Provider>
}
