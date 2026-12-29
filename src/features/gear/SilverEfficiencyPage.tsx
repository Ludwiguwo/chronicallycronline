import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Copy } from 'lucide-react'
import { Button, Empty, ItemIcon, Select, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { maxBuilds, uniqueId, withPiece } from './build'
import { pieceIcon, pieceLabel, slotNames } from './equipment'
import { costOptions, equipmentQuotes, rankOptions, swapEffects, type Metric } from './silverEfficiency'
import { matches } from './stats'
import {
  ChangeNumber,
  Hint,
  Numeric,
  PriceNote,
  ScoreStrip,
  SearchBox,
  TitleRow,
  choices,
  route,
  usePlanner,
} from './shared'
import { usePrices } from './usePrices'

const metrics = { ap: 'AP', aap: 'AAP', dp: 'DP' }
const rowId = (row: ReturnType<typeof rankOptions>[number]) =>
  [row.slot, row.next.key, row.next.level, row.next.caphras].join('.')
export default function SilverEfficiencyPage() {
  const { b, summary, change, insert, library } = usePlanner()
  const [metric, select] = useState<Metric>(b.spec === 'Awakening' ? 'aap' : 'ap')
  const [guard, setGuard] = useState(true)
  const [shared, setShared] = useState(false)
  const [kind, filter] = useState('')
  const [query, search] = useState('')
  const [slot, chooseSlot] = useState('')
  const [budget, setBudget] = useState(0)
  const [selection, choose] = useState('')
  const request = useMemo(() => equipmentQuotes({ cls: b.cls }), [b.cls])
  const prices = usePrices(request)
  const { rows, missing } = useMemo(
    () => costOptions(b, prices.book, shared),
    [b, prices.book.prices, prices.book.variants, prices.book.manual, shared],
  )
  const shown = rankOptions(rows, metric, guard, budget).filter(
    (row) =>
      (!kind || kind === row.kind) && (!slot || row.slot === slot) && matches(query, row.name, slotNames[row.slot]),
  )
  const selected = shown.find((row) => rowId(row) === selection) ?? shown[0]
  const current = selected ? b.gear[selected.slot] : undefined
  const proposed = selected ? withPiece(b, selected.slot, selected.next) : undefined
  const effects = proposed ? swapEffects(b, proposed) : undefined
  const unit = metrics[metric]
  const reset = () => {
    setGuard(false)
    chooseSlot('')
    search('')
    filter('')
    setBudget(0)
  }
  return (
    <div className="gear-layout">
      <aside className="stack">
        <section className="panel gear-block">
          <TitleRow>Current loadout</TitleRow>
          <ScoreStrip compact s={summary} />
          <Numeric label="Budget in silver · 0 for no limit" max={1e14} value={budget} onChange={setBudget} />
          <Select
            label="Equipment slot"
            value={slot}
            onChange={chooseSlot}
            options={[{ value: '', label: 'All slots' }, ...choices(slotNames)]}
          />
          <Select
            label="Upgrade type"
            value={kind}
            onChange={filter}
            options={[
              { value: '', label: 'Purchases and Caphras' },
              { value: 'Purchase', label: 'Buy equipment' },
              { value: 'Caphras', label: 'Infuse Caphras Stones' },
            ]}
          />
          <Switch label="Keep all sheet stats" checked={guard} onChange={setGuard} />
          <Switch label="Use shared material prices" checked={shared} onChange={setShared} />
          <Hint>
            Ranks one change at a time by gross silver per gained sheet point. Current gear is kept in inventory for
            this estimate. No resale, taxes or extraction costs.
          </Hint>
          <Button size="sm" asChild>
            <Link to={route('compare/silver')}>
              Compare whole builds <ArrowRight size={14} />
            </Link>
          </Button>
        </section>
        {selected && proposed && (
          <section className="panel gear-block">
            <TitleRow>{slotNames[selected.slot]}</TitleRow>
            <small className="muted">{pieceLabel(current, b.cls)}</small>
            <div className="gear-item-line">
              <ItemIcon id={pieceIcon(selected.next, b.cls) ?? 0} name={selected.name} size={40} />
              <div>
                <h3>{selected.name}</h3>
                <small className="muted">
                  {selected.stones
                    ? selected.stones.toLocaleString('en-US') +
                      ' stones × ' +
                      silver(selected.price / selected.stones) +
                      ' silver'
                    : 'Replace equipped item'}
                </small>
              </div>
            </div>
            <ScoreStrip compact s={selected.summary} />
            <div className="gear-stat-rows">
              <div>
                <span>Sheet {unit}</span>
                <ChangeNumber value={selected.gain} />
              </div>
              <div>
                <span>Gross silver</span>
                <strong>{silver(selected.price)}</strong>
              </div>
              <div>
                <span>Silver per {unit}</span>
                <strong>{silver(Math.round(selected.ratio))}</strong>
              </div>
              <div>
                <span>PvE AP</span>
                <ChangeNumber value={selected.summary.pve - summary.pve} />
              </div>
              <div>
                <span>PvP AP</span>
                <ChangeNumber value={selected.summary.pvp - summary.pvp} />
              </div>
              <div>
                <span>Max HP</span>
                <ChangeNumber value={selected.summary.stats.hp - summary.stats.hp} />
              </div>
            </div>
            {!!effects?.lost.length && (
              <small className="gear-negative">Becomes inactive · {effects.lost.join(', ')}</small>
            )}
            {!!effects?.gained.length && (
              <small className="gear-positive">Becomes active · {effects.gained.join(', ')}</small>
            )}
            <small className="muted">
              {selected.source} · {prices.region}{' '}
              {selected.marketUrl && (
                <Link className="gear-source" to={selected.marketUrl}>
                  Market details
                </Link>
              )}
            </small>
            {selected.kind === 'Purchase' && !!current && (
              <Hint>
                Changing this piece removes its adjustments, reforms, Caphras and private price. Set effects and Dawn
                sockets are recalculated.
              </Hint>
            )}
            <div className="row">
              <Button size="sm" variant="primary" onClick={() => change(proposed, selected.name + ' applied')}>
                Apply change
              </Button>
              <Button
                size="sm"
                disabled={library.builds.length >= maxBuilds}
                onClick={() =>
                  insert({ ...proposed, id: uniqueId(), name: b.name.slice(0, 51) + ' · ' + unit + ' gain' })
                }
              >
                <Copy size={14} />
                Save copy
              </Button>
            </div>
          </section>
        )}
      </aside>
      <section className="panel gear-block">
        <TitleRow right={<small className="muted">{shown.length} changes</small>}>Lowest silver per point</TitleRow>
        <Tabs
          value={metric}
          onChange={(value) => {
            select(value as Metric)
            choose('')
          }}
          aria-label="Sheet stat to improve"
          options={choices(metrics)}
        />
        <SearchBox placeholder="Find an item or slot" value={query} onChange={search} />
        <PriceNote prices={prices} />
        <small className="muted">
          Uses the regional price for each matching enhancement. Availability is not guaranteed.{' '}
          {missing > 0 && !prices.loading
            ? missing + ' potentially useful options across all stats have no quote.'
            : ''}
        </small>
        {shown.length > 0 ? (
          <div className="table-scroll gear-price-ranking">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Change</th>
                  <th>AP</th>
                  <th>AAP</th>
                  <th>DP</th>
                  <th>Silver</th>
                  <th>Per {unit}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr key={rowId(row)} className={row === selected ? 'gear-zone-selected' : ''}>
                    <td>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-pressed={row === selected}
                        onClick={() => choose(rowId(row))}
                      >
                        {row.name}
                      </Button>
                      <small>
                        {slotNames[row.slot]} · {row.source}
                      </small>
                    </td>
                    <td>
                      <ChangeNumber value={row.ap} />
                    </td>
                    <td>
                      <ChangeNumber value={row.aap} />
                    </td>
                    <td>
                      <ChangeNumber value={row.dp} />
                    </td>
                    <td title={silver(row.price)}>{silver(row.price, true)}</td>
                    <td title={silver(Math.round(row.ratio))}>
                      <b>{silver(row.ratio, true)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : prices.loading ? (
          <div role="status" className="muted">
            Matching regional quotes to enhancement levels…
          </div>
        ) : (
          <Empty
            title={'No priced ' + unit + ' improvements'}
            description="Try a different stat or broaden the filters. Non-tradeable gear and missing variants are excluded."
          >
            <Button size="sm" onClick={reset}>
              Clear filters
            </Button>
          </Empty>
        )}
      </section>
    </div>
  )
}
