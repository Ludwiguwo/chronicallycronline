import {CloneEquipment} from './CloneEquipment'
import {useMemo,useState, type ReactNode} from 'react'
import {Link} from 'react-router-dom'
import {ToggleGroup} from 'radix-ui'
import {ArrowUpRight, Pencil,Plus} from 'lucide-react'
import {Button,ItemIcon,Select,Switch} from '@/components/ui'
import {useSaved} from '@/lib/state'
import {withPiece} from './build'
import {canReforge,categoryNames,cupVariant,equipmentName,extraListings,gearGrade,gearIcon,isHunting,levelChoices,
  marketId, pieceByKey,pieceIcon,pieceLabel,roman,slots,slotNames,slotType,stageLabel,type Gear,type Category,
  type Piece,type Slot} from './equipment'
import {ArtTile,extraNames,type ExtraSlot} from './GearWheel'
import {EquipmentSockets} from './EquipmentSockets'
import {EquipmentPreview,PickerPreview} from './ItemPreview'
import {ItemDetails,Section} from './EquipmentStats'
import {Customize,HuntingSummary} from './EquipmentAdjustments'
import {ItemSelector, type ItemChoice} from './ItemSelector'
import {orderedEquipment,selectedPiece,sorting,variantsFor,type SortBy} from './equipmentSelection'
import {caphrasDetails,caphrasId,simulationLink} from './enhancing'
import {enhancePiece} from './optimizer'
import {StatRows,Tip,options,usePlanner} from './shared'

type EditorSlot=Slot|ExtraSlot
interface EditorProps {slot:EditorSlot;close?:()=>void;autoOpen?:boolean}
function LevelSelector({title,levels,value,pick,preview,format,tooltip,right}:{title:string;levels:number[];value:number;
  pick:(n:number)=>void;preview:(n?:number)=>void;format:(n:number)=>string;tooltip:(n:number)=>string;right?:ReactNode}){
  return <Section title={title} right={right}>
    <ToggleGroup.Root className="gp-levels" type="single" aria-label={title} value={String(value)}
      onValueChange={n=>{if(n!==''){preview();pick(+n)}}} onMouseLeave={()=>preview()} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))preview()}}>
      {levels.map(n=><ToggleGroup.Item key={n} value={String(n)} aria-label={tooltip(n)} title={tooltip(n)}
        onMouseEnter={()=>preview(n)} onFocus={()=>preview(n)}>{format(n)}</ToggleGroup.Item>)}
    </ToggleGroup.Root>
  </Section>
}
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
  const [preview,setPreview]=useState<Piece>()
  const sortBy=sorting.includes(sort)?sort:'Rarity'
  const equipment=useMemo(()=>orderedEquipment(type,b.cls,sortBy).map(g=>({
    ...toChoice(g,b.cls),tooltip:<PickerPreview item={g} slot={mainSlot}/>,
  })),[type,b.cls,sortBy,mainSlot])
  const extras=useMemo(()=>mainSlot?extraListings(mainSlot,b.cls).map(([id,name])=>({key:'listing-'+id,icon:id,name,keywords:'Market '+id})):[],[mainSlot,b.cls])
  const rows:ItemChoice[]=[...equipment,{key:'none',name:'None'},...extras,...(mainSlot?[{key:'custom',name:'Custom item'}]:[])]
  const levels=base?levelChoices(base,b.cls):[]
  const variants=item?variantsFor(item,b.cls):[]
  const detail=piece&&base?caphrasDetails(base,piece):undefined
  const sim=piece&&base?simulationLink(base,piece):undefined
  const save=(value?:Piece)=>{
    setPreview(undefined)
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
  const atLevel=(level:number)=>{
    const replacement=enhancePiece(piece!,level)
    if(piece?.caphras&&caphrasDetails(base,replacement))replacement.caphras=piece.caphras
    return replacement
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
        pick={n=>save(atLevel(n))} preview={v=>setPreview(v===undefined||v===piece.level?undefined:atLevel(v))}
        format={n=>n<0?String(16+n):roman[n]||'0'} tooltip={n=>stageLabel(base,n)} right={<span className="gp-hover-hint">Hover a level to compare</span>}/>}
      {detail&&<LevelSelector title="Caphras Level" levels={Array.from({length:detail.costs.length+1},(_,i)=>i)} value={piece.caphras??0}
        pick={n=>save(atCap(n))} preview={v=>setPreview(v===undefined||v===(piece.caphras??0)?undefined:atCap(v))}
        format={String} tooltip={n=>'Caphras '+n}
        right={detail.stones?<span className="gp-caph"><ItemIcon id={caphrasId} name="Caphras Stone" size={18}/>{detail.stones.toLocaleString('en-US')}</span>:null}/>}
      {item.sockets&&(canReforge(item)||item.name.startsWith('[AoS]'))&&<EquipmentSockets piece={piece} item={item} save={save}/>}
      {slot==='alchemy'&&item.active&&<div className="gp-alchemy"><Switch checked={b.stoneOn} onChange={stoneOn=>change({stoneOn})} label="Activate alchemy stone"/></div>}
      <ItemDetails item={item} piece={piece} preview={preview?.key===piece.key?preview:undefined}/>
    </>}
    {piece&&!item&&piece.custom&&<Section title="Item Effect"><StatRows stats={piece.custom}/></Section>}
    {isHunting(piece?.listing)&&<HuntingSummary/>}
    {piece&&mainSlot&&<div className="gp-edit-actions">
      <Button size="sm" variant="ghost" onClick={()=>setAdjust({newItem:false})}><Pencil size={14}/>Edit stats & price</Button>
      <Button size="sm" variant="ghost" onClick={()=>setAdjust({newItem:true})}><Plus size={14}/>Custom item</Button>
      {sim&&<Link className="gear-source" to={sim}>Enhance<ArrowUpRight size={14}/></Link>}
    </div>}
    {adjust&&mainSlot&&<Customize slot={mainSlot} existing={piece} {...adjust} close={()=>setAdjust(undefined)}/>}
  </div>
}
