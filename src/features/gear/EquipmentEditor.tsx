import { GearLinks } from './LabLinks'
import {CloneEquipment} from './CloneEquipment'
import {useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {LevelSelector} from './EquipmentLevels'
import {ArrowUpRight, Pencil,Plus} from 'lucide-react'
import {Button,ItemIcon,Select,Switch} from '@/components/ui'
import {useSaved} from '@/lib/state'
import {caphrasGuide} from '@/features/enhance/shared'
import {withPiece} from './build'
import {returnGrade} from './weaponTransfer'
import {canReforge,categoryNames,cupVariant,equipmentName,extraListings,gearGrade,gearIcon,isHunting,isTrinaAxe,levelChoices,
  marketId, pieceByKey,pieceIcon,pieceLabel,roman,slots,slotNames,slotType,stageLabel,type Gear,type Category,
  type Piece,type Slot} from './equipment'
import {ArtTile,extraNames,type ExtraSlot} from './GearWheel'
import {EquipmentSockets} from './EquipmentSockets'
import {EquipmentPreview,PickerPreview} from './ItemPreview'
import {ItemDetails,Section} from './EquipmentStats'
import {Customize,HuntingSummary} from './EquipmentAdjustments'
import {ItemSelector, type ItemChoice} from './ItemSelector'
import {orderedEquipment,selectedPiece,selectedGrade,sorting,variantsFor,type SortBy} from './equipmentSelection'
import {caphrasDetails,caphrasId,simulationLink} from './enhancing'
import {caphrasChanges,gradeChanges} from './levelChanges'
import {StatRows,Tip,options,usePlanner} from './shared'

type EditorSlot=Slot|ExtraSlot
interface EditorProps {slot:EditorSlot;close?:()=>void;autoOpen?:boolean}
const toChoice=(g:Gear,cls:string):ItemChoice=>({
  key:g.key,name:equipmentName(g,cls),icon:gearIcon(g,cls),grade:gearGrade(g,cls),
  subtitle:[({main:'Main Weapon',sub:'Sub Weapon',awake:'Awakening weapon',alchemy:'Alchemy Stone'} as Partial<Record<Category,string>>)[g.type]??categoryNames[g.type],...(g.sets??[])].join(' · '),
  keywords:[g.family,marketId(g,cls)].filter(Boolean).join(' '),
})
export function EquipmentEditor({slot,close,autoOpen=true}:EditorProps){
  const {b,change}=usePlanner()
  const mainSlot=slots.includes(slot as Slot)?slot as Slot:undefined
  const type:Category=mainSlot?slotType[mainSlot]:slot==='book'||slot==='outfit_armor'?slot:'back'
  const name=mainSlot?slotNames[mainSlot]:extraNames[slot as ExtraSlot]
  const piece=mainSlot?b.gear[mainSlot]:b.extras?.[slot]
  const base=pieceByKey.get(piece?.key??'')
  const item=base&&piece?.cup?cupVariant.get(base.key)??base:base
  const article=item&&piece?{...toChoice(item,b.cls),tooltip:<EquipmentPreview item={item} piece={piece} build={b} slot={mainSlot}/>} :piece?{key:piece.listing?'listing-'+piece.listing:'custom',name:pieceLabel(piece,b.cls),
    icon:pieceIcon(piece,b.cls),subtitle:piece.listing?'Market item':'Custom item'}:undefined
  const [sort,setSort]=useSaved<SortBy>('gear.equipment.sort','Rarity')
  const [adjust,setAdjust]=useState<{newItem:boolean;listing?:number}>()
  const sortBy=sorting.includes(sort)?sort:'Rarity'
  const equipment=useMemo(()=>orderedEquipment(type,b.cls,sortBy).map(g=>({
    ...toChoice(g,b.cls),tooltip:<PickerPreview item={g} slot={mainSlot}/>,
  })),[type,b.cls,sortBy,mainSlot])
  const extras=useMemo(()=>mainSlot?extraListings(mainSlot,b.cls).map(([id,name])=>({key:'listing-'+id,icon:id,name,keywords:'Market '+id})):[],[mainSlot,b.cls])
  const rows:ItemChoice[]=[...equipment,{key:'none',name:'None'},...extras,...(mainSlot?[{key:'custom',name:'Custom item'}]:[])]
  const levels=base?levelChoices(base,b.cls):[]
  const variants=item?variantsFor(item,b.cls):[]
  const detail=piece&&base?caphrasDetails(base,piece,'planner'):undefined
  const sim=piece&&base?simulationLink(base,piece):undefined
  const save=(value?:Piece)=>{
    if(mainSlot)return change(withPiece(b,mainSlot,value))
    const extras={...b.extras}
    if(value)extras[slot]=value
    else delete extras[slot]
    return change({extras})
  }
  const choose=(key:string)=>{
    if(key==='none')return save()
    if(key==='custom'||key.startsWith('listing-'))return setAdjust({newItem:true,listing:key==='custom'?undefined:Number(key.slice(8))})
    const target=pieceByKey.get(key)
    if(!target)return
    return save(selectedPiece(target,b.cls,piece))
  }
  const atCap=(n:number)=>{
    const {caphras,...rest}=piece!
    return n?{...rest,caphras:n}:rest
  }
  return <div className="gp-equipment" aria-label={name+' editor'}>
    <Section className="gp-pick-section" title="Item" right={<div className="gp-sort">
      <span>Sort</span>
      <Select aria-label="Sort equipment" value={sortBy} options={options(sorting)} onChange={v=>setSort(v as SortBy)}/>
    </div>}>
      <CloneEquipment slot={slot}>
      <ItemSelector key={slot} label={name} current={article} options={rows} onChange={choose} onRemove={()=>save()} autoOpen={autoOpen&&!piece}
        artwork={<ArtTile piece={piece} slot={slot} id={article?.icon} grade={gearGrade(item,b.cls)} name={article?.name??name}/>}/>
      </CloneEquipment>
      {!piece&&<div className="gp-pick-space" aria-hidden/>}
      {slot==='sub'&&isTrinaAxe(b.gear.main)&&<small className="muted">Equipping a sub-weapon removes the Trina Demolition Axe.</small>}
    </Section>
    {item&&base&&piece&&<>
      {variants.length>1&&<Section title="Variants">
        <div className="gp-variants" role="group" aria-label="Variants">
          {variants.map(g=><Tip item text={<PickerPreview item={g} slot={mainSlot} level={selectedPiece(g,b.cls,piece).level}/>} key={g.key}>
            <Button className="gp-variant" variant="ghost" aria-pressed={g.key===item.key}
              aria-label={equipmentName(g,b.cls)} onClick={()=>choose(g.key)}>
              <ArtTile id={gearIcon(g,b.cls)} name={equipmentName(g,b.cls)} grade={gearGrade(g,b.cls)}/>
            </Button>
          </Tip>)}
        </div>
      </Section>}
      {levels.length>1&&<LevelSelector title="Enhancement Level" levels={levels} value={piece.level}
        pick={n=>save(selectedGrade(piece,n))}
        changes={n=>gradeChanges(item,b.cls,piece.level,n)}
        format={n=>n<0?String(16+n):roman[n]||'0'} tooltip={n=>stageLabel(base,n)} right={<span className="gp-hover-hint">Hover a level to compare</span>}/>}
      {detail&&<LevelSelector title="Caphras Level" levels={Array.from({length:detail.costs.length+1},(_,i)=>i)} value={piece.caphras??0}
        pick={n=>save(atCap(n))}
        format={String} tooltip={n=>'Caphras '+n} changes={n=>caphrasChanges(base,piece,n)}
        right={detail.stones?<span className="gp-caph"><ItemIcon id={caphrasId} name="Caphras Stone" size={18}/>{detail.stones.toLocaleString('en-US')}</span>:null}/>}
      {!!detail?.guideStones&&<div className="gp-caphras-guide">
        Planner {detail.stones.toLocaleString('en-US')} · <a href={caphrasGuide} target="_blank" rel="noreferrer">Pearl Abyss guide <ArrowUpRight size={12}/></a> {detail.guideStones.toLocaleString('en-US')} stones for Dim Tree at C{piece.caphras}.
      </div>}
      {!!piece.caphras&&!detail&&<small className="muted">C{piece.caphras} is saved for your Dandelion weapon. It adds no stats or cost to this Sol.</small>}
      {!!piece.returnEnhancement&&<small className="muted">{returnGrade(piece,b.cls)} is saved for a class that supports that grade. Changing this weapon or its level clears the saved grade.</small>}
      {item.sockets&&(canReforge(item)||item.name.startsWith('[AoS]'))&&<EquipmentSockets piece={piece} item={item} save={save}/>}
      {slot==='alchemy'&&item.active&&<div className="gp-alchemy"><Switch checked={b.stoneOn} onChange={stoneOn=>change({stoneOn})} label="Activate alchemy stone"/></div>}
      <ItemDetails item={item} piece={piece}/>
    </>}
    {piece&&!item&&piece.custom&&<Section title="Item Effect"><StatRows stats={piece.custom}/></Section>}
    {isHunting(piece?.listing)&&<HuntingSummary/>}
    {piece&&mainSlot&&<div className="gp-edit-actions">
      <Button size="sm" variant="ghost" onClick={()=>setAdjust({newItem:false})}><Pencil size={14}/>Edit stats & price</Button>
      <Button size="sm" variant="ghost" onClick={()=>setAdjust({newItem:true})}><Plus size={14}/>Custom item</Button>
      <GearLinks from={piece} cls={b.cls} slot={slot} />
      {sim&&<Link className="gear-source" to={sim}>Enhance<ArrowUpRight size={14}/></Link>}
    </div>}
    {adjust&&mainSlot&&<Customize slot={mainSlot} existing={piece} {...adjust} close={()=>setAdjust(undefined)}/>}
  </div>
}
