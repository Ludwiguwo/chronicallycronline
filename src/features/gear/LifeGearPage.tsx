import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Button, Check, ItemIcon, Select, Switch } from '@/components/ui'
import { silver } from '@/lib/format'
import { partPaths } from './build'
import { LifeArtifacts } from './LifeArtifacts'
import { StatEditor } from './EquipmentPage'
import { trades } from './character'
import { describe, type Stat } from './stats'
import {
  emptyLifeGear,
  evergreenOrb,
  evergreenShard,
  knotSkills,
  knots,
  lifeBonuses,
  lifeKeys,
  lifeMastery,
  lifeSkill,
  lifeSkills,
  orbExp,
  orbPlan,
  activeLifeStones,
  skillExtras,
  skills,
  toolLabel,
  type Skill,
  type LifeSkill,
  type Tool,
} from './lifeGear'
import { hasBuilderPair, sharedEquipment, skillEquipment, slotForUtility } from './lifeBuilderModel'
import { Hint, Numeric, PriceNote, Source, StatRows, TitleRow, options, route, usePlanner } from './shared'
import { usePrices, type Prices } from './usePrices'
import { UtilityLinks as EnhancementLinks } from './LabLinks'
import { UtilityLinks, UtilityPicker, utilityPrice, utilityQuotes } from './UtilityControls'

const stages = orbExp.map((exp, n) => ({
  value: String(n),
  label: (n ? '+' + n : 'Base') + ' · +' + exp + '% Life EXP',
}))
const cost = (n?: number) => (n === undefined ? 'No quote' : silver(n))
function Orb({ prices }: { prices: Prices }) {
  const { b, change } = usePlanner()
  const g = b.lifeGear ?? emptyLifeGear
  const [goal, choose] = useState(15)
  const [owned, setOwned] = useState(0)
  const target = Math.max(goal, g.orb ?? 0)
  const direct = utilityPrice({ id: evergreenOrb, level: target }, prices.book)
  const unit = prices.book.prices[evergreenShard]
  const { shards, needed, cost: total, gap } = orbPlan(g.orb, target, owned, unit, direct.price)
  const equip = (orb?: number) => change({ lifeGear: { ...g, orb } })
  return (
    <section className="panel gear-block">
      <div className="gear-item-line">
        <ItemIcon id={evergreenOrb} name="Evergreen Orb" size={44} />
        <div>
          <h2>Evergreen Orb</h2>
          <EnhancementLinks source={{ id: evergreenOrb, name: 'Evergreen Orb', level: g.orb ?? 0 }} />
          <small className="muted">Shared across all life skills</small>
        </div>
      </div>
      <Select
        label="Equipped orb"
        value={g.orb === undefined ? '' : String(g.orb)}
        options={[{ value: '', label: 'Unequipped' }, ...stages]}
        onChange={(v) => equip(v === '' ? undefined : Number(v))}
      />
      {g.orb !== 15 ? (
        <>
          <Select
            label="Upgrade target"
            value={String(target)}
            options={stages.slice(g.orb ?? 0)}
            onChange={(v) => choose(Number(v))}
          />
          <Numeric label="Shards on hand" value={owned} max={100000} onChange={setOwned} />
          <div className="gear-stat-rows">
            <div>
              <span>Shards required</span>
              <strong>{shards}</strong>
            </div>
            <div>
              <Link className="gear-source" to={'/market/item/' + evergreenShard + '/0'}>
                Shards to buy
              </Link>
              <strong>{needed}</strong>
            </div>
            <div>
              <span>Shard cost</span>
              <strong>{prices.loading && total === undefined ? 'Fetching…' : cost(total)}</strong>
            </div>
            <div>
              {direct.marketUrl ? (
                <Link className="gear-source" to={direct.marketUrl}>
                  Buy target orb
                </Link>
              ) : (
                <span>Buy target orb</span>
              )}
              <strong>{prices.loading ? 'Fetching…' : cost(direct.price)}</strong>
            </div>
          </div>
          {gap !== undefined && shards > 0 && (
            <small className="gear-positive">
              {!gap
                ? 'Both routes cost the same.'
                : (gap > 0 ? 'Upgrading' : 'Buying the orb') + ' saves ' + silver(Math.abs(gap)) + ' silver.'}
            </small>
          )}
          <Button variant="primary" size="sm" disabled={!shards} onClick={() => equip(target)}>
            Equip {target ? '+' + target : 'base'} orb
          </Button>
        </>
      ) : (
        <b className="gear-positive">Maximum stage · +90% Life EXP</b>
      )}
      <small className="muted">
        Use one shard in Simple Alchemy to make a base orb. Upgrades are guaranteed. Costs exclude resale and assume
        owned shards are free. The quantity on hand stays in this view.
      </small>
      <PriceNote prices={prices} />
      <Source id={10550}>Life gear update · September 3, 2026</Source>
    </section>
  )
}

function Knots() {
  const { b, change } = usePlanner()
  const g = b.lifeGear ?? emptyLifeGear
  return (
    <section className="panel gear-block">
      <TitleRow
        right={
          <small className="muted">
            {g.claw ? g.knots.length : 0} / {knotSkills.length} active
          </small>
        }
      >
        Outfit knots
      </TitleRow>
      <Switch
        label="Pearl outfit socketed with Black Spirit’s Claw"
        checked={g.claw}
        onChange={(claw) => change({ lifeGear: { ...g, claw } })}
      />
      <small className="muted">
        {g.claw
          ? 'Knot effects apply to the matching skill.'
          : 'Select the knots to keep in your plan. Their effects stay inactive until you enable the socket.'}
      </small>
      <div className="gear-knot-list">
        {knotSkills.map((key) => {
          const item = knots[key]
          return (
            <div key={key} className="gear-tight">
              <Check
                checked={g.knots.includes(key)}
                label={<b>{item.name}</b>}
                onChange={(on) =>
                  change({ lifeGear: { ...g, knots: on ? [...g.knots, key] : g.knots.filter((v) => v !== key) } })
                }
              />
              <div className={g.claw && g.knots.includes(key) ? 'gear-positive' : 'muted'}>
                {key} · {describe(item.effects)}
              </div>
              <small className="muted">{item.note}</small>
            </div>
          )
        })}
      </div>
      <Hint>
        Use Manufacture with the matching costume pieces and Merv’s Silver Needle. An Old Moon Manager sells the needle
        for 10,000,000 silver.
      </Hint>
      <Source id={10550}>Costume requirements and knot effects</Source>
    </section>
  )
}

export default function LifeGearPage() {
  const { b, summary, change } = usePlanner()
  const g = b.lifeGear ?? emptyLifeGear
  const [manualSkill, choose] = useState<Skill>('Gathering')
  const builder=b.kind==='life'
  const selected=lifeSkill(b)
  const skill=builder?(selected==='Bartering'?'Barter':selected):manualSkill
  const pickSkill=(v:string)=>{
    if(builder) change({lifeGear:{...g,skill:v as LifeSkill}})
    else choose(v as Skill)
  }
  const automatic=builder?skillEquipment(g,selected):[]
  const shared=builder?sharedEquipment(g).filter(row=>row.slot!=='orb'):[]
  const inBuilder=(key:string,p?:Tool)=>p&&automatic.find(row=>row.slot===slotForUtility(key,p.id))
  const priced=automatic.flatMap(row=>row.id?[{id:row.id,level:row.level??0}]:[])
  const baseline = trades.indexOf(skill)
  const total = summary.stats
  const mastery = lifeMastery(b,summary,skill==='Barter'?'Bartering':skill)
  const exp = total.lifeExp + total[(skill.toLowerCase() + 'Exp') as Stat]
  const keys = lifeKeys.filter((k) => k.startsWith(skill + '.'))
  const extras = skill==='Trading'?[]:skillExtras[skill] ?? []
  const activeExtras = Object.fromEntries(extras.filter((k) => total[k]).map((k) => [k, total[k]]))
  const automaticPair=builder&&hasBuilderPair(g,selected)
  const pair = g.separate&&!automaticPair&&skill!=='Trading' ? g.pairs?.[skill] : undefined
  const stones = pair ? activeLifeStones(pair).filter(Boolean) : []
  const prices = usePrices(
    utilityQuotes([{ id: evergreenOrb, level: 0 }, ...keys.map((k) => g.tools[k]),...priced], [evergreenShard, ...stones]),
  )
  const costs = [
    ...keys.flatMap((k) => {
      const p = g.tools[k]
      return p&&!inBuilder(k,p) ? [utilityPrice(p, prices.book).price] : []
    }),
    ...priced.map(p=>utilityPrice(p,prices.book).price),
    ...stones.map((id) => prices.book.prices[id]),
    ...(g.orb === undefined ? [] : [utilityPrice({ id: evergreenOrb, level: g.orb }, prices.book).price]),
  ]
  const known = costs.flatMap((n) => (n === undefined ? [] : [n]))
  const setTool = (key: string, p?: Tool) => {
    const tools = { ...g.tools }
    if (p) tools[key] = p
    else delete tools[key]
    change({ lifeGear: { ...g, tools } })
  }
  return (
    <div className="stack">
      <UtilityLinks active="life" />
      <div className="gear-layout">
        <aside className="stack">
          {builder&&<section className="panel gear-block">
            <TitleRow right={<Link to={partPaths.build} className="gear-source">Edit equipment <ArrowRight size={14}/></Link>}>
              {selected} loadout
            </TitleRow>
            {(!!shared.length||!!automatic.length)?
              [...automatic,...shared].map(row=><div key={row.slot} className="gear-item-line">
                {row.image&&<img src={row.image} width={32} height={32} alt=""/>}
                <div>
                  <strong>{row.mark&&row.mark+' '}{row.name}</strong>
                  <small className="muted">{row.group}</small>
                </div>
              </div>):
              <span className="muted">Choose items in Gear Builder to calculate their bonuses automatically.</span>}
          </section>}
          <Orb prices={prices} />
          <section className="panel gear-block">
            <TitleRow>Life gear bonuses</TitleRow>
            <StatRows stats={lifeBonuses(b)} empty="Equip an orb or knot, or record a tool bonus." />
            <small className="muted">
              {builder
                ? 'Includes shared equipment and the selected skill’s active gear. Matching manual entries are saved until you remove the equipped item.'
                : g.separate
                ? 'Includes only the active artifact bonuses assigned to each skill.'
                : 'Shared artifact effects are included in the mastery and EXP totals.'}
            </small>
          </section>
        </aside>
        <div className="stack">
          <section className="panel gear-block">
            <TitleRow
              right={
                <small className="muted">
                  {builder?Object.keys(g.tools).length+' manual entries':Object.keys(g.tools).length+' equipped across '+skills.length+' skills'}
                </small>
              }
            >
              Tools & clothing
            </TitleRow>
            <div className="gear-fields">
              <Select label="Life skill" value={builder?selected:skill} onChange={pickSkill} options={options(builder?lifeSkills:skills)} />
              <Numeric
                key={skill}
                label="Base mastery"
                value={b.life[baseline]}
                max={5000}
                onChange={(v) => change({ life: b.life.toSpliced(baseline, 1, v),lifeRanks:b.lifeRanks?.toSpliced(baseline,1,0) })}
              />
            </div>
            <div className="gear-utility-totals">
              <div>
                <small>{skill} mastery</small>
                <strong>{mastery.toLocaleString('en-US')}</strong>
              </div>
              <div>
                <small>{skill} EXP bonus</small>
                <strong>
                  {exp > 0 ? '+' : ''}
                  {Number(exp.toFixed(2))}%
                </strong>
              </div>
            </div>
            {!!Object.keys(activeExtras).length && <StatRows inline stats={activeExtras} />}
            {!!costs.length && (
              <div className="gear-between">
                <small className="muted">
                  Orb, {skill.toLowerCase()} items and active skill stones · {known.length}/{costs.length} priced
                </small>
                <b>
                  {prices.loading
                    ? 'Fetching…'
                    : known.length
                      ? silver(
                          known.reduce((sum, n) => sum + n, 0),
                          true,
                        ) + ' silver'
                      : 'No quote'}
                </b>
              </div>
            )}
            {!!keys.length&&<small className="muted">
              Totals include your active build. Enter each item’s tooltip bonuses. Use negative values for time
              reductions. Changing the item or stage clears its entries. Stages come from regional listings.
            </small>}
            {keys.map((key) => {
              const p = g.tools[key]
              const automaticItem=inBuilder(key,p)
              const slot = key.split('.')[1]
              const label =
                slot === 'clothes'
                  ? skill + ' clothes'
                  : slot === 'rod'
                    ? 'Rod or harpoon'
                    : slot === 'float'
                      ? 'Float'
                      : toolLabel[skill]
              return (
                <div className="gear-utility-row" key={key}>
                  <UtilityPicker
                    manualStage
                    title={label}
                    group={key}
                    part={p}
                    book={prices.book}
                    loading={prices.loading}
                    onPick={(next) => setTool(key, next)}
                  />
                  {p &&
                    (automaticItem ? (
                      <Hint>{automaticItem.name} is equipped in Gear Builder. This manual entry is inactive.</Hint>
                    ) : p.id === b.gear.chest?.listing ? (
                      <Hint>This item is already in your armor slot. Only its Equipment bonuses count.</Hint>
                    ) : (
                      <div className="gear-tight gear-tool-manual">
                        <div className="gear-fields">
                          <Numeric
                            label={label + ' mastery'}
                            value={p.mastery ?? 0}
                            max={5000}
                            onChange={(mastery) => setTool(key, { ...p, mastery })}
                          />
                          <Numeric
                            label={label + ' EXP (%)'}
                            value={p.exp ?? 0}
                            step={0.1}
                            max={1000}
                            onChange={(exp) => setTool(key, { ...p, exp })}
                          />
                        </div>
                        {!!extras.length && (
                          <StatEditor
                            scope={label + ' · '}
                            allowed={extras}
                            value={p.extra ?? {}}
                            onChange={(extra) => setTool(key, { ...p, extra })}
                          />
                        )}
                      </div>
                    ))}
                </div>
              )
            })}
            <div className="row">
              <Button size="sm" asChild>
                <Link to={route('character-info')}>
                  All mastery totals <ArrowRight size={14} />
                </Link>
              </Button>
              <Button size="sm" asChild>
                <Link to={partPaths.build}>
                  {skill === 'Hunting' ? 'Edit hunting weapon' : 'Accessories & alchemy stone'} <ArrowRight size={14} />
                </Link>
              </Button>
            </div>
          </section>
          {skill!=='Trading'&&<LifeArtifacts skill={skill} />}
          <Knots />
        </div>
      </div>
    </div>
  )
}
