import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Copy } from 'lucide-react'
import { Button, Select, Switch } from '@/components/ui'
import { combinations } from './combinations'
import { findSet, stoneEffects, stones } from './lightstones'
import {
  activeLifeStones,
  allowedArtifacts,
  categoryEffects,
  copyLifePair,
  emptyLifeGear,
  emptyLifePair,
  lifePairEffects,
  lifeStone,
  type LifePair,
  type Skill,
} from './lifeGear'
import { describe } from './stats'
import { Hint, Planner, Source, StatRows, TitleRow, usePlanner } from './shared'
import { SetPicker } from './ArtifactEditor'
import { ItemSelector, type ItemChoice } from './ItemSelector'
import { Section } from './EquipmentStats'
import { activeBuilderStones, builderRecipes, builderStoneEffects, findBuilderSet, hasBuilderPair, lifeSkill, lifeSockets, lifeStones, setLifeSockets, socketItem, socketSource, socketSpecial, socketUrl } from './lifeBuilderModel'
import { socketLines } from './lifeBuilderPresentation'
const familyStones = stones.filter((s) => lifeStone(s.id))
const recipes = combinations.filter((c) => c.life && c.ids.every(lifeStone))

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
  ...lifeSockets.map(s=>({
    key:String(s.id),name:s.name,grade:3,image:socketUrl(s.id),
    keywords:socketLines(s.stats,socketSpecial(s.id)).map(line=>line.label).join(' ')+' '+s.family,
    tooltip:<LifeStonePreview id={s.id}/>,
  })),
  {key:'0',name:'None'},
]

// Share the project's recipe chooser and favorites. A skill has its own
// four planned sockets, independent of the combat planner's artifact pair.
export function LifeArtifactSlots({side,socket,children}:{side:0|1;socket?:number;children:ReactNode}){
  const planner=usePlanner()
  const {b,change}=planner
  const skill=lifeSkill(b)
  const g=b.lifeGear??emptyLifeGear
  const [dialog,show]=useState(false)
  const ids=lifeStones(g,skill)
  const active=activeBuilderStones(g,skill)
  const row=[side*2,side*2+1]
  const set=findBuilderSet(ids)
  const inactive=ids.some((id,i)=>id&&!active[i])
  const save=(values:number[],message?:string)=>change({lifeGear:setLifeSockets(g,skill,values)},message)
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
        const source=socketSource(ids[i],i,skill)
        if(!source)return null
        return <div key={i} className="gp-life-crystal">
          <strong>Crystal Slot {i%2+1}</strong>
          {socketLines(source.stats,source.effects).map(line=>
            <div key={line.key}><span>{line.label}</span><b>{line.amount}</b></div>)}
        </div>
      })}</div>
    </Section>
    {children}
    {set&&<Section title="Lightstone Set" className="gp-life-set-bonus"
      right="Including Lightstone Effects">
      <div className="gp-effects">
        <div className="gp-set-title"><strong>{set.name}</strong></div>
        {socketLines(builderStoneEffects(ids)).map(line=>
          <div key={line.key}><span>{line.label}</span><b>{line.amount}</b></div>)}
      </div>
      {inactive&&<small className="muted">Equip both artifacts to activate all four sockets.</small>}
    </Section>}
    {dialog&&<Planner.Provider value={{
      ...planner,b:{...b,stones:ids},change:(patch,message)=>!!patch.stones&&save(patch.stones,message),
    }}>
      <SetPicker life={false} recipes={builderRecipes} effects={builderStoneEffects} selectedSet={findBuilderSet} close={()=>show(false)}/>
    </Planner.Provider>}
  </>
}

export function LifeArtifacts({ skill }: { skill: Skill }) {
  const { b, change } = usePlanner()
  const g = b.lifeGear ?? emptyLifeGear
  const inBuilder = b.kind==='life' && hasBuilderPair(g,skill==='Barter'?'Bartering':skill)
  const pair = g.pairs?.[skill] ?? emptyLifePair
  const allowed = allowedArtifacts(skill)
  const copy = copyLifePair(b, skill)
  const active = activeLifeStones(pair)
  const dormant = pair.stones.filter((n, i) => n && !active[i]).length
  const set = findSet(active)
  const stoneOptions = [
    { value: '0', label: 'Empty socket' },
    ...familyStones.map((stone) => ({
      value: String(stone.id),
      label: stone.short + ' · ' + (describe(categoryEffects(skill, stone.stats)) || 'Set ingredient'),
    })),
  ]
  const available = recipes.filter((r) => Object.keys(categoryEffects(skill, r.stats)).length > 0)
  const pick = (edit: Partial<LifePair>) =>
    change({ lifeGear: { ...g, pairs: { ...g.pairs, [skill]: { ...pair, ...edit } } } })
  const enable = (separate: boolean) => {
    const hasShared = copy.artifacts.some(Boolean)
    const pairs = !g.pairs && separate && hasShared ? { [skill]: copy } : g.pairs
    change(
      { lifeGear: { ...g, separate, pairs } },
      separate ? 'Life artifacts separated by skill' : 'Shared artifacts restored',
    )
  }
  return (
    <section className="panel gear-block">
      <TitleRow right={<Source id={10550}>Category rules</Source>}>{skill} artifacts</TitleRow>
      {inBuilder&&<Hint>
        The <Link className="gear-source" to="/character/default">{skill} artifacts in Gear Builder</Link> take precedence.
        This saved pair stays inactive until both builder slots are empty.
      </Hint>}
      <Switch label="Equip separate artifacts for each life skill" checked={!!g.separate} onChange={enable} />
      <small className="muted">
        This replaces the shared pair’s life artifacts and Flora effects for all skills. Combat artifacts stay active.
        Turn it off to restore the shared setup. Your saved pairs are kept.
      </small>
      {g.separate ? (
        <>
          <div className="gear-fields">
            {pair.artifacts.map((value, i) => (
              <div className="gear-tight" key={i}>
                <Select
                  label={'Artifact ' + (i + 1)}
                  value={value}
                  options={[
                    { value: '', label: 'Unequipped' },
                    ...allowed.map((a) => ({
                      value: a.key,
                      label: 'Sethra · ' + describe(a.stats),
                    })),
                  ]}
                  onChange={(key) => {
                    const artifacts: LifePair['artifacts'] = [...pair.artifacts]
                    artifacts[i] = key
                    pick({ artifacts })
                  }}
                />
                {[i * 2, i * 2 + 1].map((n) => (
                  <Select
                    key={n}
                    aria-label={skill + ' lightstone ' + (n + 1)}
                    value={String(pair.stones[n])}
                    options={stoneOptions}
                    onChange={(v) => pick({ stones: pair.stones.toSpliced(n, 1, Number(v)) })}
                  />
                ))}
              </div>
            ))}
          </div>
          <Select
            label={'Apply a ' + skill + ' combination'}
            value=""
            placeholder="Choose a recipe"
            options={available.map((r) => ({
              value: r.name,
              label: r.name + ' · ' + describe(categoryEffects(skill, stoneEffects(r.ids))),
            }))}
            onChange={(name) => {
              const recipe = available.find((r) => r.name === name)
              if (recipe) pick({ stones: [...recipe.ids, 0].slice(0, 4) })
            }}
          />
          <div className="gear-zone-brief">
            <h3>{set?.name ?? 'No active set'}{inBuilder&&' · Inactive'}</h3>
            {set && !available.includes(set) && (
              <small className="muted">This set has no matching bonus for {skill}.</small>
            )}
            <StatRows stats={lifePairEffects(skill, pair)} empty="No applicable effects for this skill" />
            {dormant > 0 && <small className="muted">{dormant} inactive lightstones need an artifact.</small>}
          </div>
          <small className="muted">
            Only matching effects count. Common Life EXP and mastery apply to {skill} alone. Recipes replace all four
            sockets. Copies are plans and do not check inventory.
          </small>
          <div className="row">
            <Button
              size="sm"
              disabled={!copy.artifacts.some(Boolean) && !copy.stones.some(Boolean)}
              onClick={() => pick(copy)}
            >
              <Copy size={14} />
              Copy compatible items
            </Button>
            <Button
              size="sm"
              disabled={!pair.artifacts.some(Boolean) && !pair.stones.some(Boolean)}
              onClick={() => pick(emptyLifePair)}
            >
              Clear {skill} pair
            </Button>
          </div>
        </>
      ) : (
        <Hint>
          The shared pair can affect every skill. On first use, matching shared artifacts are copied into {skill}. Other
          skills start empty.
        </Hint>
      )}
      <div className="row">
        <Button size="sm" asChild>
          <Link to="/artifacts/lifeskill/lightstone/sets">
            Shared artifact catalog <ArrowRight size={14} />
          </Link>
        </Button>
        <Source id={246}>Combination effects</Source>
      </div>
    </section>
  )
}
