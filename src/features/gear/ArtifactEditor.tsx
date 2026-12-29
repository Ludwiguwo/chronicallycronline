import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Plus, Star } from 'lucide-react'
import clsx from 'clsx'
import { Button, Empty, ItemIcon, Modal, Select, Switch, Tabs } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { partPaths, socketedStones, withArtifact } from './build'
import { emptySlotUrl } from './itemArtwork'
import { combinations, type Combination } from './combinations'
import { artifactByKey, artifactGrade, orderedArtifacts, stoneById, stoneIconId, stoneTier, type Artifact } from './lightstones'
import { builderRecipes, builderSockets, builderStoneEffects, findBuilderSet, socketItem, socketSpecial, socketUrl } from './builderLightstones'
import { socketLines } from './lifeBuilderPresentation'
import { describe, matches, type Stats } from './stats'
import { Hint, SearchBox, Tip, options, route, usePlanner } from './shared'
import { sorting, type SortBy } from './equipmentSelection'
import { ArtTile } from './GearWheel'
import { ItemSelector, type ItemChoice } from './ItemSelector'
import { Section } from './EquipmentStats'
import './loadouts/gear.css'
import './lifeBuilder.css'

type Side = 0 | 1
type Socket = 0 | 1 | 2 | 3
type SaveStones=(ids:number[],message?:string)=>boolean

export function ArtifactIcon({ a, size = 38 }: { a?: Artifact; size?: number }) {
  const id = a?.id ?? a?.icon
  return id ? (
    <ItemIcon
      id={id}
      size={size}
      name={a?.name}
      className={'gl-item gl-rarity-' + (a ? artifactGrade(a) : 4)}
    />
  ) : (
    <span className="gl-empty-artifact" style={{ width: size, height: size }}>
      <img src={emptySlotUrl('artifact1')} alt="" />
    </span>
  )
}
export function StoneIcon({ id, size = 34 }: { id: number; size?: number }) {
  const stone = stoneById[id]
  if (!stone)
    return (
      <span className="gl-empty-stone" style={{ width: size, height: size }}>
        <Plus size={16} />
      </span>
    )
  return (
    <span className={clsx('gear-stone', stone.amplified && 'gear-amplified')}>
      <ItemIcon id={stoneIconId(id)} size={size} name={stone.name} className={'gl-item gl-rarity-' + (stone.amplified ? 5 : 4)} />
    </span>
  )
}

const favoritesKey = 'gear.lightstone-favorites.v1'
export function useFavoriteSets(recipes: readonly Combination[] = builderRecipes) {
  const [values, set] = useSaved<unknown>(favoritesKey, [])
  const setNames = new Set([...combinations, ...builderRecipes, ...recipes].map((s) => s.name))
  const favorites = new Set<string>(
    Array.isArray(values) ? values.filter((v) => typeof v === 'string' && setNames.has(v)) : [],
  )
  const toggle = (name: string) =>
    set(favorites.has(name) ? [...favorites].filter((v) => v !== name) : [...favorites, name])
  return { favorites, toggle }
}

export function FavoriteSet({
  name,
  active,
  toggle,
  children,
}: {
  name: string
  active: boolean
  toggle: (name: string) => void
  children?: ReactNode
}) {
  return (
    <Button
      className="gl-star"
      size={children ? 'sm' : 'icon'}
      variant="ghost"
      aria-pressed={active}
      aria-label={'Favorite ' + name}
      onClick={() => toggle(name)}
    >
      <Star size={16} fill={active ? 'currentColor' : 'none'} />
      {children}
    </Button>
  )
}

export function setStones(combo: Combination, amp = false) {
  const ids = combo.ids.map((id) => stoneTier(id, amp))
  while (ids.length < 4) ids.push(0)
  return ids
}

export function LifeStonePreview({id}:{id:number}){
  const stone=socketItem(id)
  if(!stone)return null
  const lines=socketLines(stone.stats,socketSpecial(id))
  return <span className="gp-life-preview" data-grade={3}>
    <span className="gp-life-preview-name">
      <span className="gp-art"><img alt="" src={socketUrl(id)}/></span>
      <strong>{stone.name}</strong><small>Lightstone</small>
    </span>
    {lines.map(line=><span key={line.key}>{line.label}<b>{line.amount}</b></span>)}
  </span>
}
const crystalChoices:ItemChoice[]=[
  ...builderSockets.map(s=>({
    key:String(s.id),name:s.name,grade:3,image:socketUrl(s.id),
    keywords:socketLines(s.stats,socketSpecial(s.id)).map(line=>line.label).join(' ')+' '+s.family,
    tooltip:<LifeStonePreview id={s.id}/>,
  })),
  {key:'0',name:'None'},
]

function setEffectLines(ids:number[]) {
 const evasion=ids.reduce((sum,id)=>sum+(socketSpecial(id)?.['Special Attack Evasion Rate']??0),0)
 return socketLines(builderStoneEffects(ids),evasion?{'Special Attack Evasion Rate':evasion}:undefined)
}

function SetPicker({close,ids,save}:{close:()=>void;ids:number[];save:SaveStones}) {
  const [view,setView]=useState('combat')
  const [query,search]=useState('')
  const [sum,setSum]=useState(false)
  const [favoritesOnly,setFavoritesOnly]=useState(false)
  const {favorites,toggle}=useFavoriteSets()
  const selected=findBuilderSet(ids)
  const visible=builderRecipes.filter(c=>c.life===(view==='life') && (!favoritesOnly||favorites.has(c.name)) &&
    (!query.trim()||matches(query,c.name,describe(c.stats),...c.ids.map(id=>stoneById[id].name),
      ...socketLines(builderStoneEffects(c.ids)).map(r=>r.label))))
    .sort((a,b)=>Number(favorites.has(b.name))-Number(favorites.has(a.name)))
  const apply=(c:Combination,amp:boolean)=>{
    if(save(setStones(c,amp),c.name+' loaded'))close()
  }
  return <Modal open onOpenChange={v=>!v&&close()} className="gl-set-modal" title="Pick Lightstone Set">
    <div className="gl-set-filter">
      <SearchBox placeholder="Search" label="Search sets, effects or lightstones" value={query} onChange={search}/>
      <Tip text="Favorites only"><Button variant="ghost" size="icon" className="gl-star"
        aria-label="Favorites only" aria-pressed={favoritesOnly} onClick={()=>setFavoritesOnly(!favoritesOnly)}>
        <Star size={17} fill={favoritesOnly?'currentColor':'none'}/>
      </Button></Tip>
      <Tip text="Include lightstone effects"><span><Switch aria-label="Including Lightstone Effects" checked={sum} onChange={setSum}/></span></Tip>
    </div>
    <Tabs value={view} onChange={setView} aria-label="Set category" options={[
      {value:'combat',label:'Combat'},{value:'life',label:'Lifeskill'}]}/>
    <div className="gl-set-list" key={query+view+String(favoritesOnly)}>
      {visible.map(c=>{
        const canAmp=c.ids.some(id=>id!==stoneTier(id,true))
        const original=setStones(c),amp=setStones(c,true)
        return <section className={clsx('gl-set-row',selected?.name===c.name&&'is-selected')} key={c.name}>
          <div className="gl-set-name">
            <div><FavoriteSet name={c.name} active={favorites.has(c.name)} toggle={toggle}><strong>{c.name}</strong></FavoriteSet></div>
            <span className="gl-row">
              {c.ids.map((id,i)=><Tip key={i} text={<LifeStonePreview id={id}/>}>
                <span tabIndex={0} aria-label={stoneById[id].name}><img alt="" src={socketUrl(id)} width={24} height={24}/></span>
              </Tip>)}
            </span>
          </div>
          <div className="gl-set-effects">
            {socketLines(sum?builderStoneEffects(original):c.stats).map(row=>
              <span key={row.key}>{row.label} <b>{row.amount.replace(/^\+/,'')}</b></span>)}
            {sum&&canAmp&&<small>Amplified · {describe(builderStoneEffects(amp))}</small>}
          </div>
          <div className="gl-set-actions">
            <Button size="sm" onClick={()=>apply(c,false)} aria-label={'Apply original '+c.name}
              aria-pressed={original.every((id,i)=>ids[i]===id)}>Original</Button>
            <Button size="sm" disabled={!canAmp} onClick={()=>apply(c,true)} aria-label={'Apply amplified '+c.name}
              aria-pressed={canAmp&&amp.every((id,i)=>ids[i]===id)}>Amplified</Button>
          </div>
        </section>
      })}
      {!visible.length&&<Empty title={favoritesOnly?'No matching favorites':'No matching sets'}>
        <Button size="sm" onClick={()=>{search('');setFavoritesOnly(false)}}>Reset filters</Button>
      </Empty>}
    </div>
  </Modal>
}

export function ArtifactSockets({side,socket,children,ids,active,save}:{
  side:Side;socket?:number;children:ReactNode;ids:number[];active:number[];save:SaveStones
}){
  const [dialog,show]=useState(false)
  const [sum,setSum]=useState(true)
  const row=[side*2,side*2+1]
  const set=findBuilderSet(ids)
  const inactive=ids.some((id,i)=>id&&!active[i])
  return <>
    <Section title="Crystal Slot" right={<span className="gp-life-count">{row.filter(i=>ids[i]).length} / 2</span>}>
      <div className="gp-life-stones">
        <div className="gp-sockets">
          {row.map(i=>{
            const stone=socketItem(ids[i])
            const pick=(key:string)=>save(ids.toSpliced(i,1,+key))
            return <ItemSelector key={i} small autoOpen={i===socket}
              label={'Lightstone '+(i+1)} options={crystalChoices}
              current={stone?crystalChoices.find(c=>c.key===String(stone.id)):undefined}
              onChange={pick} onRemove={()=>pick('0')}
              artwork={<span className={'gp-art'+(stone?'':' gp-unfilled')} data-grade={stone?3:undefined}>
                {stone&&<img src={socketUrl(stone.id)} alt=""/>}
              </span>}/>
          })}
        </div>
        <Button className="gp-life-pick-set" onClick={()=>show(true)} aria-haspopup="dialog">Pick Set</Button>
      </div>
      <div className="gp-life-crystal-list">{row.map(i=>{
        const source=socketItem(ids[i])
        if(!source)return null
        return <div key={i} className="gp-life-crystal">
          <strong>Crystal Slot {i%2+1}</strong>
          {socketLines(source.stats,socketSpecial(source.id)).map(line=>
            <div key={line.key}><span>{line.label}</span><b>{line.amount}</b></div>)}
        </div>
      })}</div>
    </Section>
    {children}
    {set&&<Section title="Lightstone Set" className="gp-life-set-bonus"
      right={<Switch label="Including Lightstone Effects" checked={sum} onChange={setSum}/> }>
      <div className="gp-effects">
        <div className="gp-set-title"><strong>{set.name}</strong></div>
        {(sum?setEffectLines(ids):socketLines(set.stats)).map(line=>
          <div key={line.key}><span>{line.label}</span><b>{line.amount}</b></div>)}
      </div>
      {inactive&&<small className="muted">Equip both artifacts to activate all four sockets.</small>}
    </Section>}
    {dialog&&<SetPicker ids={ids} save={save} close={()=>show(false)}/>}
  </>
}

type ArtifactProps = { slot?: Side; socket?: Socket }
export function ArtifactPanel({ slot, socket }: ArtifactProps = {}) {
  const [selected, select] = useState<Side>(0)
  const side = slot ?? (socket !== undefined ? (socket < 2 ? 0 : 1) : selected)
  return (
    <section className="gp-equipment gp-artifact-editor">
      {slot === undefined && socket === undefined && (
        <Tabs
          value={String(side)}
          onChange={(v) => select(+v as Side)}
          aria-label="Artifact slot"
          options={[
            { value: '0', label: 'Left artifact' },
            { value: '1', label: 'Right artifact' },
          ]}
        />
      )}
      <ArtifactControls key={side + '-' + socket} slot={side} socket={socket} />
    </section>
  )
}

function artifactChoice(item:Artifact):ItemChoice{
  const {name,key,stats}=item
  const grade=artifactGrade(item)
  return {key,name,icon:item.icon??item.id,grade,subtitle:'Artifact',keywords:describe(stats)+' '+item.source,
    tooltip:<span className="gp-life-preview" data-grade={grade}>
      <span className="gp-life-preview-name">
        <ArtTile id={item.icon??item.id} name={name} grade={grade}/><strong>{name}</strong><small>Artifact</small>
      </span>
      {socketLines(stats).map(row=><span key={row.key}>{row.label}<b>{row.amount}</b></span>)}
    </span>}
}
function ArtifactEffects({item}:{item:Artifact}){
  const {dr,eva,hp,monsterDr,monster,ap,stamina,...rest}=item.stats
  const main=dr??eva
  const hidden=item.key.startsWith('dehkia-')
  const effects:Stats={hp,monsterDr,monster,ap,stamina,...rest}
  const lines=socketLines(effects)
  return <>
    {main!==undefined&&<Section title="Main Stats"><div className="gp-main-stats"><div>
      <span>{dr?'Dmg. Reduc.':'Evasion'}</span>
      <div><b>{hidden?0:main}</b>{hidden&&<small>+{main} hidden</small>}</div>
    </div></div></Section>}
    {!!lines.length&&<Section title="Item Effect"><div className="gp-effects">
      {lines.map(row=><div key={row.key}><span>{row.key==='bSr'?'Black Spirit Rage':row.label}</span><b>{row.amount}</b></div>)}
    </div></Section>}
  </>
}

function ArtifactControls({slot,socket}:{slot:Side;socket?:Socket}){
  const {b,change}=usePlanner()
  const [sort,setSort]=useSaved<SortBy>('gear.equipment.sort','Rarity')
  const sortBy=sorting.includes(sort)?sort:'Rarity'
  const item=artifactByKey.get(b.artifacts[slot])
  const base=item?.key.replace(/-h$/,'')
  const variants=base?[artifactByKey.get(base),artifactByKey.get(base+'-h')].filter((v):v is Artifact=>!!v):[]
  const pick=(key:string)=>{
    const remove=key==='none'
    const next=withArtifact(b,slot,remove?'':key)
    // An explicit clear removes only this pair. Switching items, including
    // normal/Heralding variants, keeps both lightstones in their slots.
    if(remove&&item)next.stones=b.stones.toSpliced(slot*2,2,0,0)
    change(next)
  }
  const active=socketedStones(b)
  const inactive=b.stones.filter((n,i)=>n&&!active[i]).length
  const rows:ItemChoice[]=[...orderedArtifacts(sortBy).map(artifactChoice),{key:'none',name:'None'}]
  return <>
    <Section className="gp-pick-section" title="Item" right={<div className="gp-sort">
      <span>Sort</span>
      <Select aria-label="Sort artifacts" value={sortBy} options={options(sorting)} onChange={v=>setSort(v as SortBy)}/>
    </div>}>
      <ItemSelector label={'Artifact '+(slot+1)} options={rows} current={item&&artifactChoice(item)}
        onChange={pick} onRemove={()=>pick('none')} autoOpen={!item}
        artwork={<ArtTile slot={'artifact'+(slot+1)} id={item?.icon??item?.id}
          name={item?.name??'Artifact'} grade={item&&artifactGrade(item)}/>}/>
      {!item&&<div className="gp-pick-space" aria-hidden/>}
    </Section>
    {variants.length>1&&<Section title="Variants">
      <div className="gp-variants" role="group" aria-label="Variants">
        {variants.map(v=><Tip text={v.name+' · '+describe(v.stats)} key={v.key}>
          <Button className="gp-variant" variant="ghost" aria-pressed={item===v}
            aria-label={v.name} onClick={()=>pick(v.key)}>
            <ArtTile id={v.icon??v.id} name={v.name} grade={artifactGrade(v)}/>
          </Button>
        </Tip>)}
      </div>
    </Section>}
    {item&&<ArtifactSockets side={slot} socket={socket} ids={b.stones} active={active}
      save={(stones,message)=>change({stones},message)}>
      <ArtifactEffects item={item}/>
    </ArtifactSockets>}
    {!!inactive&&(!item||!findBuilderSet(b.stones))&&<Hint>
      {inactive} planned lightstone{inactive!==1?'s are':' is'} inactive. Both artifacts are needed for a four-stone set.
    </Hint>}
    {b.lifeGear?.separate&&<Hint>Separate life artifacts are active. Manage life artifacts and Flora in{' '}
      <Link className="gear-source" to={route('life-gear')}>Life gear</Link>.
    </Hint>}
    {(item||inactive>0)&&<div className="gp-artifact-tools">
      <Button size="sm" variant="ghost" disabled={!b.stones.some(Boolean)}
        onClick={()=>change({stones:[0,0,0,0]})}>Clear stones</Button>
      <Button asChild size="sm" variant="ghost">
        <Link to={item?.life?'/artifacts/lifeskill/lightstone/sets':partPaths.artifacts}>
          Full planner<ExternalLink size={14}/>
        </Link>
      </Button>
    </div>}
  </>
}
