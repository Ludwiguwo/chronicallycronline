import { Fragment, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Collapsible } from 'radix-ui'
import { ArrowRight, ChevronDown, Plus } from 'lucide-react'
import { Button, Check, Empty, ItemIcon, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { type Build } from './build'
import { caphrasId } from './enhancing'
import type { QuoteBook } from './pricing'
import { valuationRequests } from './valuation'
import { compactSilver } from './railSilver'
import { usePrices } from './usePrices'
import { matches } from './stats'
import { BuffIcon } from './LoadoutIcons'
import { Hint, PriceNote, SearchBox, route, usePlanner } from './shared'
import { AnalysisIcon, ComparisonWorkspace, PairedStat, useComparison } from './ComparisonWorkspace'
import { compareSources } from './comparisonSources'
import { priceMark, silverOverview, type SilverRow } from './comparisonSilver'
import {
  buildCosts,
  changeValue,
  compareCosts,
  compareEquipment,
  priceGroups,
  statChanges,
  type ItemLine,
} from './comparisonRows'
export { ComparisonProvider, useComparison } from './ComparisonWorkspace'
export { compareStats } from './comparisonRows'

function Ingredient({ row }: { row: ItemLine }) {
  return (
    <span className={'ga-ingredient' + (row.inactive ? ' gear-inactive' : '')}>
      <AnalysisIcon item={row} size={29} />
      <span className={row.name === 'Empty' ? 'muted' : ''}>
        {row.name}
        {row.detail && <small>{row.detail}</small>}
        {row.inactive ? <small>Inactive</small> : null}
      </span>
    </span>
  )
}

type CompareRowsProps = { first: Build; second: Build; only: boolean; query: string; reset: () => void }
function NoResults({ reset }: { reset: () => void }) {
  return (
    <Empty title="No matching differences">
      <Button size="sm" onClick={reset}>
        Show all
      </Button>
    </Empty>
  )
}
function StatRows({ first, second, only, query, reset }: CompareRowsProps) {
  const rows = statChanges(first, second).filter(
    (row) =>
      matches(query, row.name, row.group) && (only ? row.left !== row.right : !!(query || row.left || row.right)),
  )
  return rows.length ? (
    <div className="ga-list">
      {rows.map(({ name, group, left, right, suffix, lower }, i) => (
        <Fragment key={group + name + suffix}>
          {rows[i - 1]?.group !== group && <h3 className="ga-divider">{group}</h3>}
          <PairedStat label={name} left={left} right={right} suffix={suffix} lower={lower} />
        </Fragment>
      ))}
    </div>
  ) : (
    <NoResults reset={reset} />
  )
}
export function SourceRows({
  first,
  second,
  only,
  query,
  reset,
  compact = false,
}: CompareRowsProps & { compact?: boolean }) {
  const comparison = useMemo(() => compareSources(first, second), [first, second])
  const rows = comparison.rows.filter(
    ({ group, name, delta, parts }) =>
      (!only || delta !== 0) && matches(query, group, name, ...parts.map((p) => p.item.name)),
  )
  return (
    <div className="ga-list">
      {!compact && (
        <small className="muted">Expand a stat to see which items and effects contribute to each total.</small>
      )}
      {rows.map(({ group, name, left, right, lower, suffix, parts, delta }, i) => (
        <Fragment key={group + name + suffix}>
          {rows[i - 1]?.group !== group && <h3 className="ga-divider">{group}</h3>}
          <Collapsible.Root className="ga-stat-detail">
            <PairedStat
              label={
                <Collapsible.Trigger asChild>
                  <Button size="sm" variant="ghost" aria-label={'Sources for ' + name}>
                    {name} {!compact && <ChevronDown size={13} />}
                  </Button>
                </Collapsible.Trigger>
              }
              left={left}
              right={right}
              lower={lower}
              delta={delta}
              suffix={suffix}
            />
            <Collapsible.Content className="ga-source-list">
              {parts.map(({ key, item, left, right }) => (
                <PairedStat
                  key={key}
                  label={
                    <>
                      <AnalysisIcon item={item} size={20} /> {item.name}
                    </>
                  }
                  left={left}
                  right={right}
                  lower={lower}
                  suffix={suffix}
                />
              ))}
            </Collapsible.Content>
          </Collapsible.Root>
        </Fragment>
      ))}
      {!rows.length && <NoResults reset={reset} />}
    </div>
  )
}
function EquipmentRows({ first, second, only, query, reset }: CompareRowsProps) {
  const rows = compareEquipment(first, second).filter(
    ({ left, right, group, label, changed }) =>
      (query || left.name !== 'Empty' || right.name !== 'Empty' || group === 'Equipment') &&
      matches(query, group, label, left.name, right.name, left.detail, right.detail) &&
      (!only || changed),
  )
  return rows.length ? (
    <div className="ga-list">
      {rows.map(({ key, left, right, group, label }, i) => (
        <Fragment key={key}>
          {rows[i - 1]?.group !== group && <h3 className="ga-divider">{group}</h3>}
          <div className="ga-pair ga-item-pair">
            <Ingredient row={left} />
            <span>{label}</span>
            <Ingredient row={right} />
          </div>
        </Fragment>
      ))}
    </div>
  ) : (
    <NoResults reset={reset} />
  )
}

function QuotedItem({ row, build }: { row?: SilverRow; build: Build }) {
  if (!row) return <span aria-label="Empty" />
  const value =
    row.price === undefined
      ? row.partial !== undefined
        ? '≥ ' + compactSilver(row.partial)
        : 'Unpriced'
      : compactSilver(row.price)
  const mark = priceMark(build, row.key, row.mark)
  const title = (row.parts ?? [row])
    .map(
      (part) =>
        part.name +
        ' · ' +
        (part.price !== undefined ? silver(part.price) + ' silver · ' : '') +
        (part.source ?? 'Unpriced'),
    )
    .join('\n')
  const item = (
    <>
      {row.art || row.image ? (
        <span className="gp-art ga-value-icon" data-grade={row.grade}>
          <AnalysisIcon item={{ id: row.art, art: row.image, name: row.name }} size={32} />
          {mark && <b>{mark}</b>}
        </span>
      ) : (
        <small>{row.name}</small>
      )}
      <b>{value}</b>
    </>
  )
  return row.marketUrl ? (
    <Link className="ga-quote gear-source" to={row.marketUrl} title={title}>
      {item}
    </Link>
  ) : (
    <span className="ga-quote" title={title}>
      {item}
    </span>
  )
}
function HourlyPrice({ row }: { row: ReturnType<typeof compareCosts>['hourly'][number]['left'] }) {
  if (!row) return <span className="muted">—</span>
  const { item, duration, price, hourly, source } = row
  const title = [item.name, source, price === undefined ? '' : silver(price) + ' per ' + duration + ' min']
    .filter(Boolean)
    .join(' · ')
  const contents = (
    <>
      <BuffIcon item={item} size={28} />
      <b>{hourly === undefined ? 'Unpriced' : silver(hourly, true)}</b>
    </>
  )
  return item.id > 0 ? (
    <Link className="ga-quote gear-source" to={'/market/item/' + item.id + '/0'} title={title}>
      {contents}
    </Link>
  ) : (
    <span className="ga-quote" title={title}>
      {contents}
    </span>
  )
}
function PriceChange({ delta }: { delta?: number }) {
  return delta === undefined ? (
    <small title="One or more prices are unavailable">—</small>
  ) : (
    <small title={silver(delta) + ' silver'} className={delta < 0 ? 'gear-negative' : 'gear-positive'}>
      {delta > 0 ? '+' : delta < 0 ? '−' : ''}
      {compactSilver(Math.abs(delta))}
    </small>
  )
}
type PurchaseTotal = ReturnType<typeof buildCosts>['total']
function CostPair({
  label,
  left,
  right,
  total = false,
}: {
  label: string
  left: PurchaseTotal
  right: PurchaseTotal
  total?: boolean
}) {
  const delta = changeValue(left, right)
  function value(c: PurchaseTotal, reverse = false) {
    const known = c.count - c.missing
    return (
      <span title={silver(c.value) + ' silver · ' + known + ' of ' + c.count + ' priced'}>
        <b>{c.count && !known && !c.value ? '—' : (c.missing ? '≥ ' : '') + compactSilver(c.value)}</b>
        <PriceChange delta={delta === undefined ? undefined : reverse ? delta : -delta} />
      </span>
    )
  }
  return (
    <div className={'ga-pair ga-numbers ga-value' + (total ? ' ga-total' : '')}>
      {value(left)}
      <span>{label}</span>
      {value(right, true)}
    </div>
  )
}
function CaphrasAmount({ left, right }: { left: number; right: number }) {
  const side = (value: number, delta: number) => {
    const n = Math.abs(delta)
    const difference = n >= 1000 ? (n / 1000).toFixed(1) + ' K' : String(n)
    return (
      <span>
        <ItemIcon id={caphrasId} name="Caphras Stone" size={24} />
        <b>{value.toLocaleString('en-US')}</b>
        <small title={delta.toLocaleString('en-US')} className={delta < 0 ? 'gear-negative' : 'gear-positive'}>
          {delta > 0 ? '+' : delta < 0 ? '−' : ''}
          {difference}
        </small>
      </span>
    )
  }
  return (
    <div className="ga-pair ga-numbers ga-caphras-amount">
      {side(left, left - right)}
      <span>Caphras amount</span>
      {side(right, right - left)}
    </div>
  )
}
function Costs({
  first,
  second,
  query,
  only,
  reset,
  estimates,
  itemized,
}: CompareRowsProps & { estimates: boolean; itemized: boolean }) {
  const prices = usePrices(valuationRequests([first, second], true))
  return (
    <>
      <CostRows
        first={first}
        second={second}
        query={query}
        only={only}
        reset={reset}
        book={prices.book}
        estimates={estimates}
        itemized={itemized}
      />
      <PriceNote prices={prices} />
      <Hint>
        {estimates ? 'Includes estimated exchange, enhancement and reform costs.' : 'Known purchase values only.'}
        {estimates && ' Edana’s and Dawn Black Stones are excluded unless priced manually.'} Missing prices are
        excluded. A ≥ marks a partial subtotal. Hover over a quote for its source.
        {[first, second].some((b) => b.kind !== 'life' && b.gear.chest?.key === 'dim' && b.gear.chest.caphras) &&
          (estimates
            ? ' Dim Tree uses the planner’s boss armor estimate. Turn estimates off to use the Pearl Abyss stone count.'
            : ' Dim Tree uses the Pearl Abyss stone count.')}
      </Hint>
      <Button asChild size="sm">
        <Link to={route('silver-efficiency')}>
          Silver per AP & DP <ArrowRight size={14} />
        </Link>
      </Button>
    </>
  )
}
export function CostRows({
  first,
  second,
  query,
  only,
  reset,
  book,
  estimates = true,
  itemized = false,
}: CompareRowsProps & { book: QuoteBook; estimates?: boolean; itemized?: boolean }) {
  const comparison = useMemo(
    () => compareCosts(first, second, book, estimates),
    [first, second, book.prices, book.variants, book.manual, book.variantSids, book.region, estimates],
  )
  const { left, right, rows, hourly: buffs } = comparison
  const grouped = useMemo(() => silverOverview(comparison), [comparison])
  const details = itemized || !!query.trim()
  const leftCosts = details ? left.costs : grouped.left
  const rightCosts = details ? right.costs : grouped.right
  const filtered = details
    ? priceGroups.flatMap((group) =>
        rows.filter(
          (r) =>
            r.group === group && matches(query, r.group, r.label, r.left?.name, r.right?.name) && (!only || r.changed),
        ),
      )
    : grouped.rows.filter((row) => !only || row.changed)
  const consumables = buffs.filter(
    (r) => matches(query, 'Consumables', r.group, r.left?.item.name, r.right?.item.name) && (!only || r.changed),
  )
  const hourly = ({ buffs }: typeof left) => ({ count: buffs.rows.length, missing: buffs.missing, value: buffs.hourly })
  return (
    <div className="ga-list ga-cost-list">
      <div className="ga-cost-sheet">
        {filtered.length > 0 && <h3 className="gp-sr">Purchase values</h3>}
        {filtered.map(({ key, label, left, right, delta }) => (
          <div className="ga-pair ga-cost-row" key={key}>
            <QuotedItem row={left} build={first} />
            <span title={label}>
              <span className="gp-sr">{label}</span>
              <PriceChange delta={delta === undefined ? undefined : -delta} />
            </span>
            <QuotedItem row={right} build={second} />
          </div>
        ))}
        {details && !filtered.length && !consumables.length && (rows.length > 0 || buffs.length > 0) && (
          <NoResults reset={reset} />
        )}
        <div className="ga-silver-totals">
          <h3 className="gp-sr">Silver by category</h3>
          {leftCosts.map((group, i) =>
            i > 4 && !group.count && !rightCosts[i].count ? null : (
              <CostPair key={group.group} label={group.group} left={group} right={rightCosts[i]} />
            ),
          )}
          <CostPair label="Total cost" left={left.total} right={right.total} total />
        </div>
      </div>
      <CaphrasAmount left={left.caphras} right={right.caphras} />
      {consumables.length > 0 && <h3 className="ga-divider">Consumables per hour</h3>}
      {consumables.map(({ group, left, right, delta }) => (
        <div className="ga-pair" key={group}>
          <HourlyPrice row={left} />
          <span>
            {group}
            <PriceChange delta={delta === undefined ? undefined : -delta} />
          </span>
          <HourlyPrice row={right} />
        </div>
      ))}
      {buffs.length > 0 ? (
        <CostPair label="Buffs / hour" left={hourly(left)} right={hourly(right)} />
      ) : (
        <span className="gp-sr">Buffs / hour</span>
      )}
      {(!first.buffsOn || !second.buffsOn) && (
        <small className="muted">Disabled consumables are excluded from hourly costs.</small>
      )}
    </div>
  )
}

export default function ComparisonPage({ silverMode }: { silverMode: boolean }) {
  const { b } = usePlanner()
  const { second, linked, setChosen } = useComparison()
  const [query, search] = useState('')
  const [only, filter] = useState(true)
  const [buffs, setBuffs] = useState(true)
  const [estimates, setEstimates] = useState(true)
  const [itemized, setItemized] = useState(false)
  const [mode, choose] = useState('stats')
  const showBuffs = silverMode || buffs
  const compare: CompareRowsProps = {
    first: showBuffs ? b : { ...b, buffsOn: false },
    second: showBuffs ? second : { ...second, buffsOn: false },
    query,
    only,
    reset: () => {
      search('')
      filter(false)
    },
  }
  return (
    <ComparisonWorkspace
      title={silverMode ? 'Compare Silver' : 'Compare Stats'}
      hideBuffs={!showBuffs}
      controls={
        <div className="ga-controls">
          <div className="gear-between">
            {silverMode ? (
              <Button asChild size="sm">
                <Link to={route('compare/stats')}>Stats & equipment</Link>
              </Button>
            ) : (
              <Tabs
                value={mode}
                onChange={(v) => {
                  choose(v)
                  search('')
                }}
                aria-label="Comparison type"
                options={[
                  { value: 'stats', label: 'Stats' },
                  { value: 'sources', label: 'Sources' },
                  { value: 'gear', label: 'Equipment' },
                  { value: 'details', label: 'Details' },
                ]}
              />
            )}
            {!silverMode && (
              <Button asChild size="sm" variant="ghost">
                <Link to={route('compare/silver')}>
                  Silver <ArrowRight size={14} />
                </Link>
              </Button>
            )}
          </div>
          <SearchBox
            placeholder={
              silverMode || mode === 'gear'
                ? 'Find a slot or item'
                : mode === 'sources'
                  ? 'Find a stat or source'
                  : 'Find a stat'
            }
            value={query}
            onChange={search}
          />
          <div className="ga-controls-row">
            <Switch label="Differences only" checked={only} onChange={filter} />
            {silverMode && <Check label="Include enhancement estimates" checked={estimates} onChange={setEstimates} />}
            {silverMode && <Check label="Itemize sockets and materials" checked={itemized} onChange={setItemized} />}
            {!silverMode && <Check label="Include enabled buffs" checked={buffs} onChange={setBuffs} />}
          </div>
          {linked && (
            <div className="ga-start">
              <span>Examples open as independent copies.</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setChosen(b.gear.main?.key === 'sov-main' ? '@blackstar' : '@sovereign')}
              >
                <Plus size={14} />
                Compare an example
              </Button>
            </div>
          )}
        </div>
      }
    >
      {silverMode ? (
        <Costs {...compare} estimates={estimates} itemized={itemized} />
      ) : mode === 'details' ? (
        <StatRows {...compare} />
      ) : mode === 'sources' || mode === 'stats' ? (
        <SourceRows {...compare} compact={mode === 'stats'} />
      ) : (
        <EquipmentRows {...compare} />
      )}
    </ComparisonWorkspace>
  )
}
