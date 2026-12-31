import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown, RotateCcw, SlidersHorizontal, Swords } from 'lucide-react'
import { Collapsible } from 'radix-ui'
import { Button, Empty, Select, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { useLab } from '@/features/enhance/lab/useLab'
import { PricesButton } from '@/features/enhance/lab/Controls'
import '@/features/enhance/enhance.css'
import { type Build } from './build'
import {
  areaTarget,
  optimizerMinCap,
  optimizerAreas,
  speciesNames,
  speciesPower,
  spotPower,
  type GrindArea,
  type Target,
} from './combat'
import { AreaArt, SpeciesIcon } from './ComparisonAreas'
import { AnalysisLoadout, formatValue } from './ComparisonWorkspace'
import { standardSearch } from './optimizeLoadout'
import { PresetOptimizer } from './PresetOptimizer'
import { matches } from './stats'
import { Hint, Meter, Numeric, PriceNote, SearchBox, route, usePlanner } from './shared'
import { usePrices } from './usePrices'
import { upgradeForecast, upgradeResources } from './upgradeForecast'
import {
  filterPower,
  powerDefaults,
  pricePower,
  rankPower,
  scanPower,
  spotLeaders,
  type PowerFilter,
  type PowerScan,
  type PowerSort,
} from './powerRanking'
import { costLabel, PowerList, powerNumber } from './PowerList'
import { useSingleColumn } from './plannerViewport'
import './powerOptimizer.css'

type SpotProps = { area: GrindArea; select: (area: GrindArea) => void }
type Inputs = SpotProps & { t: Target; spots: boolean }
const types = [
  ['permanent', 'Permanent upgrades'],
  ['all', 'All changes'],
  ['Enhancement', 'Enhancement'],
  ['Equipment', 'Buy equipment'],
  ['Caphras', 'Caphras'],
  ['Exchange', 'Exchange'],
  ['Reform', 'Weapon reform'],
  ['Crystal', 'Crystal'],
  ['Crystal set', 'Crystal set'],
  ['Lightstone', 'Lightstone'],
  ['Lightstone set', 'Lightstone set'],
  ['Reforge', 'Reforge stone'],
  ['Artifact', 'Artifact'],
  ['Cup', 'Cup'],
  ['Consumable', 'Consumables · 1 hour'],
].map(([value, label]) => ({ value, label }))

function usePowerScan(b: Build, t: Target, amp: boolean, han: boolean) {
  const request = useMemo(() => ({ b, t, amp, han }), [b, t, amp, han])
  const [result, set] = useState<{ request: typeof request; scan: PowerScan }>()
  useEffect(() => {
    const scans = scanPower(b, t, amp, han)
    let id: number
    const advance = () => {
      const until = performance.now() + 10
      do {
        const batch = scans.next()
        if (batch.done) {
          set({ request, scan: batch.value })
          return
        }
      } while (performance.now() < until)
      id = requestAnimationFrame(advance)
    }
    id = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(id)
  }, [request, b, t, amp, han])
  return result?.request === request ? result.scan : undefined
}

function SpotList({
  area,
  select,
  leaders,
  busy,
}: { leaders: ReturnType<typeof spotLeaders>; busy: boolean } & SpotProps) {
  const [query, search] = useState('')
  const [readyOnly, ready] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const rows = leaders.filter(
    (row) =>
      (!readyOnly || row.ap >= row.area.band.initial) &&
      matches(query, row.area.name, row.area.label, row.area.region, speciesNames[row.area.species]),
  )
  // Focus the linked zone within the list without scrolling the planner page.
  useLayoutEffect(() => {
    const panel = list.current
    const active = panel?.querySelector('[aria-pressed=true]')
    if (!active || !panel) return
    const item = active.getBoundingClientRect()
    const bounds = panel.getBoundingClientRect()
    if (item.top < bounds.top || item.bottom > bounds.bottom)
      panel.scrollTop += item.top - bounds.top - (bounds.height - item.height) / 2
  }, [area, rows.length])
  return (
    <section className="panel ga-panel go-spots" aria-label="Grind spot recommendations">
      <div className="gear-between">
        <h3>Grind spots · {rows.length}</h3>
        <span className="muted">Softcap ≥ {formatValue(optimizerMinCap)}</span>
      </div>
      <SearchBox placeholder="Find a grind spot" value={query} onChange={search} />
      <Switch label="Meet initial AP" checked={readyOnly} onChange={ready} />
      <div className="go-spots-list" ref={list}>
        {rows.map((row) => (
          <Button
            variant="ghost"
            key={row.area.name}
            className="go-spot"
            aria-label={row.area.name + ' · ' + row.area.cap + ' softcap'}
            aria-pressed={area === row.area}
            onClick={() => select(row.area)}
          >
            <AreaArt area={row.area} />
            <span>
              <b>{row.area.name}</b>
              <small>{busy ? 'Checking prices…' : row.best ? row.best.option.title : 'No priced change'}</small>
            </span>
            <span>
              <b>{formatValue(row.area.cap)}</b>
              <small>{!busy && row.best ? costLabel(row.best.ratio) + '/AP' : '—'}</small>
            </span>
          </Button>
        ))}
        {!rows.length && busy && <small role="status">Checking upgrades…</small>}
        {!rows.length && !busy && (
          <Empty title="No matching spots">
            <Button
              size="sm"
              onClick={() => {
                search('')
                ready(false)
              }}
            >
              Clear filters
            </Button>
          </Empty>
        )}
      </div>
      <small className="muted">Best silver per effective AP using the current filters.</small>
    </section>
  )
}

function SpotSummary({ area, ap }: { area: GrindArea; ap: number }) {
  const gap = area.cap - ap
  const { initial } = area.band
  return (
    <section className="go-spot-summary panel ga-panel">
      <div className="gear-between">
        <div className="ga-item-label">
          <AreaArt area={area} />
          <h3>{area.name}</h3>
          <SpeciesIcon species={area.species} />
        </div>
        <Link to={route('pve/caps') + '?' + new URLSearchParams({ zone: area.name })} className="gear-source">
          AP caps <ArrowUpRight size={13} />
        </Link>
      </div>
      <div className="gear-between">
        <span>
          <b>{powerNumber(ap)}</b> / {formatValue(area.cap)} AP
        </span>
        <span className={gap > 0 ? 'muted' : 'gear-positive'}>
          {gap > 0 ? powerNumber(gap) + ' to softcap' : gap < 0 ? powerNumber(-gap) + ' above softcap' : 'At softcap'}
        </span>
      </div>
      <Meter label={'AP at ' + area.name} max={area.cap} value={ap} />
      <small className="muted">
        {speciesNames[area.species]} · {powerNumber(spotPower(ap, area))} effective AP. 2% through{' '}
        {formatValue(initial)}, 100% to {formatValue(area.cap)}, then {area.carry}%.
      </small>
    </section>
  )
}

function UpgradeFilters({
  filter,
  edit,
  reset,
  amp,
  han,
  amplified,
  reforges,
}: {
  filter: PowerFilter
  edit: (patch: Partial<PowerFilter>) => void
  reset: () => void
  amp: boolean
  han: boolean
  amplified: (v: boolean) => void
  reforges: (v: boolean) => void
}) {
  const extra = !!(filter.query || filter.budget || amp || han || !filter.guard)
  return (
    <Collapsible.Root className="gear-tight">
      <div className="go-filters">
        <Select
          aria-label="Upgrade type"
          value={filter.type}
          options={types}
          onChange={(v) => edit({ type: v as PowerFilter['type'] })}
        />
        <Select
          aria-label="Sort upgrades"
          value={filter.sort}
          options={[
            { value: 'ratio', label: 'Silver per AP' },
            { value: 'cost', label: 'Lowest cost' },
            { value: 'gain', label: 'Highest AP' },
          ]}
          onChange={(v) => edit({ sort: v as PowerSort })}
        />
        <Collapsible.Trigger asChild>
          <Button size="sm" aria-label="Upgrade filters" data-modified={extra}>
            <SlidersHorizontal size={15} />
            <span>Filters</span>
          </Button>
        </Collapsible.Trigger>
      </div>
      <Collapsible.Content className="go-extra gear-tight">
        <div className="gear-fields">
          <SearchBox placeholder="Find an upgrade" value={filter.query} onChange={(query) => edit({ query })} />
          <Numeric
            label="Budget in silver · 0 for no limit"
            max={1e14}
            value={filter.budget}
            onChange={(budget) => edit({ budget })}
          />
        </div>
        <div className="row">
          <Switch label="Keep sheet AP, total AP and DP" checked={filter.guard} onChange={(guard) => edit({ guard })} />
          <Switch label="Amplified lightstones" checked={amp} onChange={amplified} />
          <Switch label="HAN reforges" checked={han} onChange={reforges} />
          <Button variant="ghost" size="sm" onClick={reset}>
            <RotateCcw size={14} />
            Reset
          </Button>
        </div>
      </Collapsible.Content>
      {filter.budget > 0 && (
        <small className="muted">Up to {silver(filter.budget)} silver · priced upgrades only</small>
      )}
    </Collapsible.Root>
  )
}

function SpotPreset({ t, area }: Pick<Inputs, 't' | 'area'>) {
  const [amp, setAmp] = useState(false)
  const [han, setHan] = useState(false)
  const [safe, setSafe] = useState(true)
  const [ap, setAp] = useState(true)
  const target = useMemo(() => areaTarget(t, area), [t, area])
  return (
    <section className="panel ga-panel ga-optimizer">
      <div className="gear-between">
        <h3>Optimize for {area.name}</h3>
        <Select
          aria-label="Preset objective"
          value={ap ? 'ap' : 'output'}
          onChange={(v) => setAp(v === 'ap')}
          options={[
            { value: 'ap', label: 'Effective AP' },
            { value: 'output', label: 'Attack index' },
          ]}
        />
      </div>
      <div className="row">
        <Switch label="Keep sheet AP, total AP and DP" checked={safe} onChange={setSafe} />
        <Switch label="Amplified lightstones" checked={amp} onChange={setAmp} />
        <Switch label="HAN reforges" checked={han} onChange={setHan} />
      </div>
      <PresetOptimizer
        t={target}
        options={{
          ...standardSearch,
          objective: ap ? 'power' : 'output',
          amplified: amp,
          han,
          keepDefense: safe,
          useSpotBands: true,
        }}
      />
    </section>
  )
}

const noRequest = { basic: '', variants: '' }
export function PowerOptimizer({ t, spots, area, select }: Inputs) {
  const { b, summary } = usePlanner()
  const compact = useSingleColumn()
  const [amp, amplified] = useState(false)
  const [han, reforges] = useState(false)
  const [filter, set] = useState(powerDefaults)
  const [metric, choose] = useState<'monster' | 'total'>('monster')
  const [preset, showPreset] = useState(false)
  const [expanded, expand] = useState(false)
  const scan = usePowerScan(b, t, amp, han)
  const prices = usePrices(scan?.request ?? noRequest)
  const resources = useMemo(() => upgradeResources(b.cls, Object.values(b.gear)), [b])
  const lab = useLab(resources.keys, resources.variants)
  const engine = useMemo(() => upgradeForecast(b.cls, lab.ctx), [b.cls, lab.ctx])
  const { region, prices: basic, variants, variantSids, manual } = prices.book
  const calculated = useMemo(
    () => (scan ? pricePower(b, scan.changes, { region, prices: basic, variants, variantSids, manual }, engine) : []),
    [scan, b, region, basic, variants, variantSids, manual, engine],
  )
  const results = useMemo(() => filterPower(calculated, filter), [calculated, filter])
  const ranked = useMemo(
    () => (scan ? rankPower(scan.before, results, spots ? 'spot' : metric, filter.sort, area) : []),
    [scan, results, spots, area, metric, filter.sort],
  )
  const leaders = useMemo(() => (scan && spots ? spotLeaders(scan.before, results) : []), [scan, spots, results])
  const busy = !scan || prices.loading || lab.loading
  const reset = () => {
    set(powerDefaults)
    amplified(false)
    reforges(false)
  }
  const isPreset = preset && spots
  const list = (
    <SpotList
      {...{ area, leaders, busy }}
      select={(a) => {
        expand(false)
        select(a)
      }}
    />
  )
  const wheel = <AnalysisLoadout compact label="Optimizer build" />
  const normal = metric === 'monster'
  const controls = (
    <div className="gear-tight">
      <Select
        aria-label="Grind spot"
        value={area.name}
        options={optimizerAreas.map((a) => ({ value: a.name, label: a.name + ' · ' + a.cap }))}
        onChange={(v) => select(optimizerAreas.find((a) => a.name === v)!)}
      />
      <SpotSummary area={area} ap={(scan?.before.zones ?? speciesPower(b, t, summary))[area.species]} />
      <Tabs
        value={preset ? 'preset' : 'prices'}
        onChange={(v) => showPreset(v === 'preset')}
        aria-label="Spot optimization"
        options={[
          { value: 'prices', label: 'AP upgrades' },
          {
            value: 'preset',
            label: (
              <>
                <Swords size={14} />
                Optimize loadout
              </>
            ),
          },
        ]}
      />
    </div>
  )
  return (
    <div className="ga-planner go-layout">
      {!compact && <aside className="ga-stack go-sidebar">{spots ? list : wheel}</aside>}
      <div className="ga-stack go-results">
        {compact && (
          <Collapsible.Root open={expanded} onOpenChange={expand}>
            <Collapsible.Trigger asChild>
              <Button size="sm" className="go-expand">
                {spots ? 'Compare all grind spots' : 'Current build · ' + b.name}
                <ChevronDown size={14} />
              </Button>
            </Collapsible.Trigger>
            <Collapsible.Content>{spots ? list : wheel}</Collapsible.Content>
          </Collapsible.Root>
        )}
        {spots ? (
          controls
        ) : (
          <div className="panel ga-panel go-target">
            <Tabs
              className="go-metric"
              aria-label="AP to optimize"
              value={metric}
              onChange={(v) => choose(v as typeof metric)}
              options={[
                {
                  value: 'monster',
                  label: (
                    <>
                      <span>AP against monsters</span>
                      <strong>{formatValue(summary.pve)}</strong>
                    </>
                  ),
                },
                {
                  value: 'total',
                  label: (
                    <>
                      <span>Total AP</span>
                      <strong>{formatValue(summary.common)}</strong>
                    </>
                  ),
                },
              ]}
            />
            <small className="muted">
              {normal
                ? 'Total AP plus monster bonuses and the monster AP bracket.'
                : 'Active sheet AP plus bracket and All AP bonuses.'}{' '}
              {b.cls} · {b.spec}
            </small>
          </div>
        )}
        {isPreset ? (
          <SpotPreset t={t} area={area} />
        ) : (
          <section className="panel ga-panel go-ranked" aria-label="Suggested changes">
            <div className="gear-between">
              <h3>Suggested changes</h3>
              <div className="row">
                {!busy && <small className="muted">{ranked.filter((r) => r.ratio != null).length} priced</small>}
                {!!resources.keys.length && <PricesButton lab={lab} label="Enhancement prices" compact />}
              </div>
            </div>
            <UpgradeFilters
              {...{ filter, reset, amp, han, amplified, reforges }}
              edit={(patch) => set((prev) => ({ ...prev, ...patch }))}
            />
            {filter.type === 'Consumable' && !b.buffsOn && (
              <Hint>Enable consumables on the build to compare one-hour buff costs.</Hint>
            )}
            {lab.mode !== 'region' && !!resources.keys.length && (
              <Hint>
                Enhancements use {lab.mode === 'example' ? 'EU example' : lab.active + ' manual'} prices. Purchases use{' '}
                {prices.region}.
              </Hint>
            )}
            {busy ? (
              <div className="go-busy" role="status">
                {!scan ? 'Checking upgrades…' : 'Checking ' + prices.region + ' prices…'}
              </div>
            ) : (
              <PowerList
                key={JSON.stringify([b.id, spots ? area.name : metric, filter])}
                ranked={ranked}
                before={scan.before}
                area={spots ? area : undefined}
                reset={reset}
              />
            )}
            <small className="muted">
              Each row changes your current build independently. Prices exclude resale and extraction.
              {filter.type === 'all' || filter.type === 'Consumable'
                ? ' Consumables cover one hour after inventory.'
                : ''}
            </small>
            {!!scan && (
              <PriceNote
                prices={{
                  ...prices,
                  refresh: () => {
                    prices.refresh()
                    lab.refresh()
                  },
                }}
              />
            )}
            {lab.error && <small className="muted">Some enhancement prices are unavailable.</small>}
          </section>
        )}
      </div>
    </div>
  )
}
