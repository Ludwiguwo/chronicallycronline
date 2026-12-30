import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check as Tick, ChevronRight, Clock3, FlaskConical, Gem, Leaf, Shield, Swords } from 'lucide-react'
import { Button, Check, Input, ItemIcon, Modal, Select, Tabs } from '@/components/ui'
import { Workbench } from '../Workbench'
import { silver } from '@/lib/format'
import { Metric } from '../shared'
import {
  essenceQuote,
  growth,
  growthKey,
  isStone,
  materialComparison,
  stoneForecast,
  stoneId,
  stoneName,
  stoneUrl,
  types,
  type Growth,
  type StoneType,
} from './alchemy'
import { polishing } from './polishing'
import { LabStatus, MarketLink, MaterialPrice, Missing, PricesButton, Silver, fmt, pct, qty } from './Controls'
import { stoneKeys } from './resources'
import { useLab, type Lab } from './useLab'

const icons = { destruction: Swords, protection: Shield, life: Leaf }
export function GrowthDetails({ r, lab }: { r: Growth; lab: Lab }) {
  const price = lab.ctx.book['polish' + r.entry[0]],
    essence = essenceQuote(lab.ctx.book).essence
  return (
    <div className="stack">
      <p className="enh-hint">
        {pct(r.chance, 4)} fixed chance · {r.mean.toFixed(2)} average attempts · guaranteed after {r.pity} failures. The
        estimate uses {r.byPity ? 'the guaranteed attempt' : 'the average'}.
      </p>
      <dl className="enh-list">
        <div>
          <dt>
            Initial polish · {r.entry[1]} × {qty(r.polish)}
          </dt>
          <dd>{price != null ? silver(r.charge) : 'No quote'}</dd>
        </div>
        <div>
          <dt>
            Refills · {silver(r.refill)} × {fmt(price)}
          </dt>
          <dd>{price != null ? silver(r.refill * price) : 'No quote'}</dd>
        </div>
        <div>
          <dt>
            Brimming Essence · {silver(r.essences)} × {silver(essence.total)}
          </dt>
          <dd>{silver(essence.total * r.essences)}</dd>
        </div>
        <div>
          <dt>Total silver</dt>
          <dd>
            <Silver cost={r.cost} />
          </dd>
        </div>
      </dl>
      <Missing ids={r.cost.missing} lab={lab} />
      <p className="enh-hint">
        {r.perCycle} attempts per five-day Dark Rift cycle · {r.days.toFixed(2)} days at this budget. Brimming Essence
        consumption and refill quantities round to whole items.
      </p>
    </div>
  )
}
export function PityCheck({ lab, type, r }: { lab: Lab; type: StoneType; r: Growth }) {
  return (
    <Check
      checked={r.byPity}
      label={String(r.pity)}
      aria-label={'Price ' + r.name + ' to pity'}
      onChange={(v) => lab.setGrowth((prev) => ({ ...prev, pity: { ...prev.pity, [growthKey(type, r.i)]: v } }))}
    />
  )
}
export function Stones({ kind, material }: { kind?: string; material?: string }) {
  const [detail, setDetail] = useState<number>()
  const [compare, setCompare] = useState(0),
    [filter, setFilter] = useState(''),
    [sort, setSort] = useState('value')
  const navigate = useNavigate()
  const t = isStone(kind) ? kind : (types[Number(kind) - 1] ?? 'destruction')
  const requested = polishing[t].find((p) => String(p[0]) === material)?.[0]
  const lab = useLab([
    ...stoneKeys,
    ...polishing[t].map((p) => 'polish' + p[0]),
    ...growth.map((g) => 'stone' + stoneId(t, g.i)),
  ])
  const book = lab.ctx.book
  const rows = stoneForecast(t, book, lab.growth, requested ?? lab.growth.materials?.[t])
  const { entry } = rows[0]
  const { shards, pieces, essence, useShards } = essenceQuote(book)
  const materials = materialComparison(t, compare, book)
  const best = materials.find((m) => m.best)
  const list = materials.filter((m) => m.name.toLowerCase().includes(filter.toLowerCase().trim()))
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
  if (sort === 'value')
    list.sort((a, b) => Number(a.unlisted) - Number(b.unlisted) || (a.total ?? Infinity) - (b.total ?? Infinity))
  const choose = (id: number) => {
    lab.setGrowth((prev) => ({ ...prev, materials: { ...prev.materials, [t]: id } }))
    navigate(stoneUrl(t, id), { replace: true, preventScrollReset: true })
  }
  const total = rows.at(-1)!.total
  const linked = requested && requested !== lab.growth.materials?.[t]
  return (
    <>
      <Workbench tab="alchemy-stones">
        <PricesButton lab={lab} />
      </Workbench>
      <section className="panel enh-section">
        <div className="enh-section-head">
          <Tabs
            aria-label="Stone type"
            value={t}
            options={types.map((value) => {
              const Icon = icons[value]
              return {
                value,
                label: (
                  <>
                    <Icon size={16} />
                    {stoneName(value)}
                  </>
                ),
              }
            })}
            onChange={(v) => {
              setFilter('')
              setDetail(undefined)
              navigate(stoneUrl(v as StoneType))
            }}
          />
          <LabStatus lab={lab} />
        </div>
        <div className="lab-summary">
          <div className="lab-title-row">
            <ItemIcon id={rows[4].item} name={stoneName(t)} size={46} />
            <div>
              <h2>{stoneName(t)}</h2>
              <small>Polished → Shining</small>
            </div>
          </div>
          <Metric name="Total silver" accent detail={silver(total.total) + ' silver'}>
            <Silver cost={total} short />
          </Metric>
          <Metric name="Days to grow" detail="At 120 Essence every 5 days">
            {qty(rows.reduce((n, r) => n + r.days, 0))}
          </Metric>
          <div className="lab-title-row">
            <ItemIcon id={entry[0]} name={entry[1]} size={35} />
            <div>
              <b>{entry[1]}</b>
              <small>
                {linked ? 'Linked selection' : best?.id === entry[0] ? 'Lowest listed cost' : 'Polishing material'}
              </small>
            </div>
          </div>
        </div>
        {!!linked && (
          <div className="lab-context">
            Previewing a linked polishing material.
            <Button size="sm" onClick={() => choose(requested)}>
              Keep for {stoneName(t)}
            </Button>
          </div>
        )}
        <Missing lab={lab} ids={total.missing} />
        <div className="lab-scroll lab-growth" tabIndex={0} role="region" aria-label="Growth costs">
          <table className="data-table enh-table lab-table">
            <thead>
              <tr>
                <th>Growth</th>
                <th>Chance</th>
                <th>Mean tries</th>
                <th>Price to pity</th>
                <th>Pity odds</th>
                <th>Over mean</th>
                <th>Essence / try</th>
                <th>Tries / cycle</th>
                <th>Days</th>
                <th>Per try</th>
                <th>Level cost</th>
                <th>Cumulative</th>
                <th>Market</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.i}>
                  <th scope="row">
                    <Button size="sm" variant="ghost" onClick={() => setDetail(r.i)}>
                      <ItemIcon id={r.item} size={26} />
                      {r.name}
                      <ChevronRight size={13} />
                    </Button>
                    <span className="lab-mobile-spend" aria-hidden="true">
                      <Silver cost={r.cost} short />
                    </span>
                  </th>
                  <td>{pct(r.chance, 4)}</td>
                  <td>{r.mean.toFixed(2)}</td>
                  <td>
                    <PityCheck lab={lab} type={t} r={r} />
                  </td>
                  <td>{pct(r.pities)}</td>
                  <td>{pct(r.over)}</td>
                  <td>{r.essence}</td>
                  <td>{r.perCycle}</td>
                  <td>{r.days.toFixed(2)}</td>
                  <td>{silver(r.unit)}</td>
                  <td>
                    <Button size="sm" variant="ghost" onClick={() => setDetail(r.i)}>
                      <Silver cost={r.cost} />
                    </Button>
                  </td>
                  <td>
                    <Silver cost={r.total} />
                  </td>
                  <td>
                    <MarketLink id={lab.mode === 'region' ? r.item : undefined}>
                      {fmt(book['stone' + r.item])}
                    </MarketLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="enh-section-head">
          <small className="enh-hint">
            Choose a level for the breakdown. Pity prices include one guaranteed attempt and are shared with Workshop.
          </small>
          <Button size="sm" asChild>
            <Link to={'/enhancing-simulator/workshop?item=stone-' + t}>Track this stone</Link>
          </Button>
        </div>
      </section>
      <div className="lab-stone-layout">
        <section className="panel enh-section">
          <h2>
            <Gem size={18} />
            Polishing to 150%
          </h2>
          <div className="lab-form">
            <Select
              label="Compare at"
              value={String(compare)}
              options={growth.map((g) => ({ label: g.name, value: String(g.i) }))}
              onChange={(v) => setCompare(+v)}
            />
            <Input
              type="search"
              label="Find a material"
              placeholder={'Search ' + materials.length + ' options'}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <Select
              label="Sort by"
              value={sort}
              options={[
                { value: 'value', label: 'Lowest listed cost' },
                { value: 'name', label: 'Material name' },
                { value: 'catalog', label: 'Catalog order' },
              ]}
              onChange={setSort}
            />
          </div>
          {best && (
            <div className="lab-context">
              <span>
                Cheapest available · <b>{best.name}</b> for {fmt(best.total)}
              </span>
              {best.id !== entry[0] && (
                <Button size="sm" onClick={() => choose(best.id)}>
                  Use cheapest
                </Button>
              )}
            </div>
          )}
          <div className="lab-scroll lab-polishing" tabIndex={0} role="region" aria-label="Polishing material costs">
            <table className="data-table enh-table lab-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Unit price</th>
                  <th>Quantity</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {list.map((m) => (
                  <tr key={m.id} className={entry[0] === m.id ? 'enh-current' : ''}>
                    <th scope="row">
                      <Button size="sm" variant="ghost" aria-pressed={entry[0] === m.id} onClick={() => choose(m.id)}>
                        <ItemIcon id={m.id} size={25} />
                        <span>
                          {m.name}
                          {m.unlisted && <small>None listed</small>}
                          {m.best && <small className="lab-good">Cheapest</small>}
                        </span>
                        {entry[0] === m.id && <Tick size={14} />}
                      </Button>
                    </th>
                    <td className="lab-polish-unit">{fmt(m.unit)}</td>
                    <td className="lab-polish-quantity">{silver(m.quantity)}</td>
                    <td className="lab-polish-total">{fmt(m.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.length && <p>No materials match that search.</p>}
          </div>
        </section>
        <div className="stack">
          <section className="panel enh-section">
            <h2>
              <FlaskConical size={18} />
              Brimming Essence
            </h2>
            <Metric
              name="Cost per Essence"
              accent
              detail={useShards ? 'Using 20 Sharp Black Crystal Shards' : 'Using two Oquilla Pieces'}
            >
              <Silver cost={essence} />
            </Metric>
            <dl className="enh-list">
              <div>
                <dt>1 × Faint Essence of Aether</dt>
                <dd>{fmt(book.ether)}</dd>
              </div>
              <div className={useShards ? 'lab-good' : ''}>
                <dt>20 × Sharp Shard</dt>
                <dd>
                  <Silver cost={shards} />
                </dd>
              </div>
              <div className={!useShards ? 'lab-good' : ''}>
                <dt>2 × Oquilla Piece</dt>
                <dd>
                  <Silver cost={pieces} />
                </dd>
              </div>
            </dl>
            <MaterialPrice lab={lab} id="sharp" />
            <p className="enh-hint">
              The lower priced ingredient is combined with Faint Essence. Enter a price to compare your own supply.
            </p>
          </section>
          <section className="panel enh-section">
            <h2>
              <Clock3 size={18} />
              Selected polish
            </h2>
            <MaterialPrice lab={lab} id={'polish' + entry[0]} />
            <p className="enh-hint">
              Selecting a material updates all five growth levels. Changing the comparison grade keeps your selection.
            </p>
          </section>
        </div>
      </div>
      <Modal
        title={(detail != null ? rows[detail].name : '') + ' · ' + stoneName(t)}
        open={detail != null}
        onOpenChange={(v) => {
          if (!v) setDetail(undefined)
        }}
      >
        {detail != null && <GrowthDetails lab={lab} r={rows[detail]} />}
      </Modal>
    </>
  )
}
