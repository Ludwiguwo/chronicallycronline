import { useMemo, useState } from 'react'
import { Collapsible } from 'radix-ui'
import { BarChart3, ChevronRight, RotateCcw, Search, ShieldCheck } from 'lucide-react'
import { Button, Empty, Input, Select } from '@/components/ui'
import { silver } from '@/lib/format'
import { AddSession, Field, Reference, SourceChoice, SourceNote, dateLabel, options, unique } from './common'
import { timeLabel } from './insights'
import type { Session } from './session'
import { useCustomSpots, useGrind, useSamples } from './state'
import { remaining, samplesBySpot, validBonus, validRate, type ExpPlan, type LevelInfo } from './experience'
import {
  defaultFilters,
  expOrder,
  expRow,
  expSources,
  expZones,
  zoneMatches,
  type ExpFilters,
  type ExpRow,
  type ZoneInput,
} from './experienceData'
import { AmountExp, CapText, ExpLink, pct } from './ExpReference'

const views = [
  { value: '', label: 'All spots' },
  { value: 'recorded', label: 'Recorded EXP' },
  { value: 'guide', label: 'Published monster EXP' },
  { value: 'manual', label: 'My overrides' },
  { value: 'favorites', label: 'Favorites' },
]
const types = [
  { value: '', label: 'All zone types' },
  { value: 'solo', label: 'Solo' },
  { value: 'party', label: 'Party' },
  { value: 'elvia', label: 'Elvia' },
  { value: 'dehkia', label: 'Dehkia’s Lantern' },
  { value: 'marni', label: 'Marni’s Realm' },
  { value: 'custom', label: 'Custom spots' },
]
const sorts = [
  { value: 'rate', label: 'Fastest progress' },
  { value: 'time', label: 'Most time recorded' },
  { value: 'ap', label: 'Lowest AP' },
  { value: 'speed', label: 'Most kills / hr' },
  { value: 'useful', label: 'Lowest bonus cap' },
  { value: 'name', label: 'Name A–Z' },
]

type Props = {
  info: LevelInfo
  progress: number
  target: number | null
  party: number
  load: (plan: ExpPlan) => void
  onSaved: (record: Session) => void
}
type RowProps = Props & {
  row: ExpRow
  league: boolean
  update: (next: ZoneInput) => void
}

function interval(a: number, b: number, format: (value: number) => string) {
  const start = format(a),
    end = format(b)
  return start === end ? start : start + '–' + end
}
const compact = (value: number) => silver(value, true)

function Details({ row, league, party, info, target, load, update, onSaved }: RowProps) {
  const { edit } = useGrind()
  const { zone, guide, input, readings, measured } = row
  const [shown, show] = useState(4)
  const observation = league ? 'League report' : 'Session'
  return (
    <div className="gr-exp-details stack">
      <div className="gr-between">
        <h3>{zone.name}</h3>
        <div className="row">
          {(!!input.killsHourly || !!input.base) && (
            <Button variant="ghost" size="sm" onClick={() => update({})}>
              <RotateCcw size={14} />
              Clear overrides
            </Button>
          )}
          <AddSession onClick={() => edit({ mode: 'pve', spot: zone.name, onSaved })} />
        </div>
      </div>
      <div className="gr-exp-setup">
        <div className="stack">
          <div className="gr-fields gr-two">
            <Field
              label="Base EXP / kill"
              aria={'Base EXP per kill at ' + zone.name}
              placeholder="Monster Zone Info"
              step="any"
              max={Number.MAX_SAFE_INTEGER}
              value={input.base ?? 0}
              onChange={(base) => update({ ...input, base })}
            />
            <Field
              label="Kills / hr"
              aria={'Override kills per hour at ' + zone.name}
              placeholder={row.observedSpeed ? silver(row.observedSpeed) : 'Enter speed'}
              max={Number.MAX_SAFE_INTEGER}
              step="any"
              value={input.killsHourly ?? 0}
              onChange={(killsHourly) => update({ ...input, killsHourly })}
            />
          </div>
          {guide && (
            <p className="gr-caption">
              <ExpLink href={guide.url}>Pearl Abyss · {guide.date}</ExpLink> · The range assumes all kills are the
              lowest or highest listed monster. Pick one below to compare.
            </p>
          )}
        </div>
        <div className="stack">
          <dl className="gr-stat-grid">
            <div>
              <dt>Limit / kill</dt>
              <dd>
                <CapText info={info} />
              </dd>
            </div>
            <div>
              <dt>EXP bonus cap</dt>
              <dd>{pct(row.useful, 2)}</dd>
            </div>
            <div>
              <dt>Recorded speed</dt>
              <dd>{row.observedSpeed ? silver(row.observedSpeed) + ' / hr' : '—'}</dd>
            </div>
          </dl>
          <p className="gr-caption">
            {input.base ? (
              <>
                Monster EXP · {party === 1 ? 'solo' : 'party of ' + party} · {pct(target ?? 0)} bonus.{' '}
                {row.raw?.capped ? 'The per-kill limit applies. ' : ''}
                {!info.total ? 'Enter the full level requirement above for progress and time. ' : ''}
                {!row.speed && 'Add a kill speed. '}
              </>
            ) : (
              'Enter the solo monster value to project a different route. Clear it to return to the recorded EXP rate. '
            )}
            {!input.base &&
              measured.atLimit &&
              'Recorded gains reach the limit, so an unbuffed base cannot be inferred. '}
            {!input.base && measured.uncertain && 'Runs without counted kills scale linearly. '}
            {!input.base && measured.inconsistent && 'Check the reported kill counts and level. '}
            {!input.base &&
              !!readings.length &&
              !!input.killsHourly &&
              !measured.count &&
              'A speed override needs runs with counted kills.'}
          </p>
          <div className="gr-caption row">
            {zone.party && <span>Party of {zone.party} recommended</span>}
            {zone.source && <Reference citation={zone.source} />}
            {zone.adjusted && <ExpLink href={expSources.gear}>AP update · Dec 2026</ExpLink>}
            {zone.custom && <span>Your custom spot</span>}
          </div>
        </div>
      </div>
      {guide && (
        <div className="table-scroll">
          <table className="data-table gr-table gr-exp-monsters">
            <thead>
              <tr>
                <th>Monster</th>
                <th>Solo base</th>
                <th>Your EXP / kill</th>
                <th>EXP bonus cap</th>
                <th>Progress / hr</th>
                <th>
                  <span className="sr-only">Select</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {row.examples.map(({ name, base, rate }) => {
                const selected = base === input.base
                return (
                  <tr key={base} className={selected ? 'gr-exp-selected' : undefined}>
                    <td>{name}</td>
                    <td>{silver(base)}</td>
                    <td>
                      <AmountExp value={rate?.perKill ?? null} compact />
                      {rate?.capped && <small>At cap</small>}
                    </td>
                    <td>
                      {rate?.useful != null && !info.exact && '≈'}
                      {pct(rate?.useful ?? null, 2)}
                    </td>
                    <td>{pct(rate?.percent ?? null)}</td>
                    <td>
                      <Button
                        size="sm"
                        aria-pressed={selected}
                        aria-label={(selected ? 'Clear ' : 'Use ') + name}
                        onClick={() => update({ ...input, base: selected ? 0 : base })}
                      >
                        {selected ? 'Clear' : 'Use'}
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {!!readings.length && (
        <div className="gr-exp-history">
          <div className="gr-between">
            <h3>
              {league ? 'Reported gains' : 'Recorded gains'} <span className="gr-count">{readings.length}</span>
            </h3>
            {readings.length > 1 && (
              <Button
                size="sm"
                onClick={() => load({ label: (league ? 'League · ' : 'My sessions · ') + zone.name, readings })}
              >
                Use recorded average
              </Button>
            )}
          </div>
          {readings.slice(0, shown).map((s, i) => (
            <div className="gr-exp-run" key={s.key + '-' + i}>
              <div>
                {dateLabel(s.at, true)}{' '}
                <small>{[s.className, s.spec].filter(Boolean).join(' · ') || observation}</small>
              </div>
              <div>
                {timeLabel(s.seconds)}
                <small>{s.kills ? silver(s.kills) + ' kills' : 'Kills unrecorded'}</small>
              </div>
              <div>
                +{pct(s.exp)}
                <small>{pct(s.expBonus)} bonus</small>
              </div>
              <div className="gr-gold">{pct((s.exp * 3600) / s.seconds)} / hr</div>
              <Button
                size="sm"
                onClick={() =>
                  load({ label: observation + ' · ' + s.spot + ' · ' + dateLabel(s.at, true), readings: [s] })
                }
              >
                Use run
              </Button>
            </div>
          ))}
          {readings.length > shown && (
            <Button size="sm" variant="ghost" onClick={() => show(shown + 10)}>
              More runs
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function SpotLine(props: RowProps) {
  const { row, info, progress, league, update, load } = props
  const { zone, measured, input, guide, range } = row
  const eta = remaining(info, progress, row.percent ?? 0)?.seconds
  const rateEdited = !!input.killsHourly
  const badInput = (rateEdited && !validRate(input.killsHourly!)) || (!!input.base && !row.raw)
  const manual = !!input.base
  const low = range?.low.rate
  const high = range?.high.rate
  const fastest = high?.percent ? remaining(info, progress, high.percent)?.seconds : null
  const slowest = low?.percent ? remaining(info, progress, low.percent)?.seconds : null
  const source = manual
    ? guide?.monsters.some((m) => m.base === input.base)
      ? 'Publisher'
      : 'Manual'
    : row.readings.length
      ? (league ? 'League' : 'Recorded') +
        ' · ' +
        measured.count +
        (measured.count === 1 ? ' run' : ' runs') +
        ' · ' +
        timeLabel(measured.seconds)
      : range
        ? 'Monster guide'
        : zone.custom
          ? 'Custom spot'
          : zone.region || 'Logged spot'
  function usePace() {
    load(
      manual
        ? { label: zone.name, base: input.base!, killsHourly: row.speed }
        : {
            label: (league ? 'League · ' : 'My sessions · ') + zone.name,
            readings: row.readings,
            killsHourly: input.killsHourly,
          },
    )
  }
  return (
    <Collapsible.Root asChild>
      <tbody className="gr-exp-row">
        <tr>
          <td>
            <Collapsible.Trigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="gr-text-button gr-exp-name"
                aria-label={'EXP details for ' + zone.name}
              >
                <ChevronRight size={16} />
                <span>
                  {zone.name}
                  <small>{source}</small>
                </span>
              </Button>
            </Collapsible.Trigger>
          </td>
          <td>
            {zone.ap ?? '—'} <span className="muted">/</span> {zone.dp ?? '—'}
          </td>
          <td>
            <Field
              aria={'Kills per hour at ' + zone.name}
              placeholder={row.observedSpeed ? silver(row.observedSpeed) : '—'}
              value={input.killsHourly || 0}
              max={Number.MAX_SAFE_INTEGER}
              step="any"
              onChange={(killsHourly) => update({ ...input, killsHourly })}
            />
            {rateEdited && <small>Override</small>}
          </td>
          <td>
            {range ? (
              low?.perKill != null && high?.perKill != null ? (
                interval(low.perKill, high.perKill, compact)
              ) : (
                interval(range.low.base, range.high.base, compact) + ' base'
              )
            ) : row.perKill !== null ? (
              <AmountExp value={row.perKill} compact />
            ) : manual ? (
              <>{validRate(input.base!) ? silver(input.base!, true) + ' base' : '—'}</>
            ) : (
              pct(measured.percentPerKill, 7)
            )}
            <small>
              Cap <CapText info={info} />
            </small>
          </td>
          <td>
            {low?.useful != null && high?.useful != null ? (
              <>
                {!info.exact && '≈'}
                {interval(high.useful, low.useful, (value) => pct(value, 1))}
              </>
            ) : (
              <>
                {row.useful !== null && (!manual || !info.exact) && '≈'}
                {!manual &&
                  measured.firstLimit !== null &&
                  measured.firstLimit !== row.useful &&
                  pct(measured.firstLimit, 2) + '–'}
                {pct(row.useful, 2)}
              </>
            )}
            {(manual && row.raw?.capped) || (!manual && measured.atLimit && !measured.inconsistent) ? (
              <small>At cap</small>
            ) : !manual && measured.atLimit ? (
              <small>Check sample</small>
            ) : (
              !manual && measured.clipped && <small>Limited</small>
            )}
          </td>
          <td>
            <span className="gr-gold">
              {low?.percent != null && high?.percent != null
                ? interval(low.percent, high.percent, pct)
                : pct(row.percent)}
            </span>
            {low?.hourly != null && high?.hourly != null && (
              <small>{interval(low.hourly, high.hourly, compact)} EXP</small>
            )}
            {row.hourly !== null && (
              <small>
                <AmountExp value={row.hourly} compact /> EXP
              </small>
            )}
            {!manual && measured.count > 1 && measured.low !== measured.high && (
              <small>
                {pct(measured.low, 3)}–{pct(measured.high, 3)}
              </small>
            )}
            {badInput && <small className="gr-loss">Check values</small>}
            {!manual && rateEdited && !!row.readings.length && !measured.count && <small>Needs counted kills</small>}
          </td>
          <td>
            {fastest != null && slowest != null
              ? interval(fastest, slowest, timeLabel)
              : eta != null && row.percent !== null
                ? timeLabel(eta)
                : '—'}
          </td>
          <td>
            {!badInput && (row.percent !== null || manual) ? (
              <Button size="sm" onClick={usePace}>
                <BarChart3 size={14} />
                {row.percent !== null ? 'Use pace' : 'Calculate'}
              </Button>
            ) : (
              <Collapsible.Trigger asChild>
                <Button size="sm" variant="ghost">
                  {range ? 'Monsters' : 'Set values'}
                </Button>
              </Collapsible.Trigger>
            )}
          </td>
        </tr>
        <Collapsible.Content asChild>
          <tr>
            <td colSpan={8}>
              <Details {...props} />
            </td>
          </tr>
        </Collapsible.Content>
      </tbody>
    </Collapsible.Root>
  )
}

const pageSize = 20
export function ExpSpots(props: Props) {
  const { info, target, party } = props
  const data = useSamples()
  const { favorites, regional, edit } = useGrind()
  const custom = useCustomSpots()
  const [filters, setFilters] = useState(defaultFilters)
  const [sort, setSort] = useState('rate')
  const [shown, setShown] = useState(pageSize)
  const [overrides, setOverrides] = useState(new Map<string, ZoneInput>())
  // While a player is entering a number, a changing rank must not unmount the focused row.
  const [editingOrder, keepOrder] = useState<Map<string, number> | null>(null)
  const league = data.dataSource === 'league'
  const change = (patch: Partial<ExpFilters>) => {
    keepOrder(null)
    setFilters((current) => ({ ...current, ...patch }))
    setShown(pageSize)
  }
  const clearFilters = () => {
    change(defaultFilters)
    setSort('rate')
  }
  const gear = regional.find((s) => s.mode === 'pve' && (s.ap || s.dp))
  const classes = useMemo(
    () => unique(data.samples.filter((s) => s.mode === 'pve' && (s.exp || s.kills)).map((s) => s.className)),
    [data.samples],
  )
  const groups = useMemo(
    () => samplesBySpot(data.samples, info.level, filters.className),
    [data.samples, info.level, filters.className],
  )
  const zones = useMemo(() => expZones(league ? [] : custom.spots, groups.keys()), [custom.spots, groups, league])
  const territories = unique(zones.map((z) => z.region))
  const key = (name: string) => JSON.stringify([data.dataSource, info.level, filters.className, name])
  const rows = zones
    .flatMap((zone) => {
      const runs = groups.get(zone.name) ?? []
      const value = overrides.get(key(zone.name))
      return zoneMatches(zone, filters, runs, favorites, !!value)
        ? [expRow(zone, runs, value ?? {}, info, target, party)]
        : []
    })
    .sort((a, b) =>
      editingOrder
        ? (editingOrder.get(a.zone.name) ?? Infinity) - (editingOrder.get(b.zone.name) ?? Infinity)
        : expOrder(a, b, sort),
    )
  const update = (name: string, value: ZoneInput) =>
    setOverrides((prev) => {
      const next = new Map(prev)
      if (value.base || value.killsHourly) next.set(key(name), value)
      else next.delete(key(name))
      return next
    })
  return (
    <section className="panel gr-exp-spots">
      <div className="gr-panel-head gr-between">
        <h2>
          EXP by spot{' '}
          <span className="gr-count">
            {rows.length} {rows.length === 1 ? 'spot' : 'spots'}
          </span>
        </h2>
        <SourceChoice
          query={{
            ...data,
            setDataSource: (value) => {
              data.setDataSource(value)
              change({ className: '', region: '', view: '', type: '' })
            },
          }}
        />
      </div>
      <div className="gr-exp-filter">
        <div className="gr-search">
          <Search size={16} />
          <Input
            aria-label="Search EXP spots"
            type="search"
            value={filters.search}
            placeholder="Find a zone or territory"
            onChange={(e) => change({ search: e.target.value })}
          />
        </div>
        <Select
          aria-label="EXP spot coverage"
          value={filters.view}
          options={views}
          onChange={(view) => change({ view })}
        />
        <Select
          aria-label="EXP territory"
          value={filters.region}
          options={options(territories, 'All territories')}
          onChange={(region) => change({ region })}
        />
        <Select aria-label="EXP zone type" value={filters.type} options={types} onChange={(type) => change({ type })} />
        <Select
          aria-label="Filter EXP by class"
          value={filters.className}
          options={options(classes, 'All classes')}
          onChange={(className) => change({ className })}
        />
        <Select aria-label="Sort EXP spots" value={sort} options={sorts} onChange={setSort} />
        <Field
          aria="Maximum recommended AP"
          placeholder="Max AP"
          value={filters.ap}
          max={9999}
          onChange={(ap) => change({ ap })}
        />
        <Field
          aria="Maximum recommended DP"
          placeholder="Max DP"
          value={filters.dp}
          max={9999}
          onChange={(dp) => change({ dp })}
        />
        {gear && (
          <Button
            size="sm"
            title={gear.spot + ' · ' + dateLabel(gear.date)}
            onClick={() => change({ ap: gear.ap, dp: gear.dp })}
          >
            <ShieldCheck size={15} />
            My last gear · {gear.ap || '—'} / {gear.dp || '—'}
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={clearFilters}>
          <RotateCcw size={14} />
          Clear filters
        </Button>
        <SourceNote query={data} />
      </div>
      <div className="gr-exp-context gr-caption">
        <span>
          {league ? 'Community estimates' : 'My sessions'} · Lv. {info.level} ·{' '}
          {target === null ? 'Recorded bonuses' : pct(target) + ' target bonus'}
        </span>
        <span>
          Monster values · {party === 1 ? 'Solo' : 'Party of ' + party} · {pct(target ?? 0)} bonus
        </span>
      </div>
      {target !== null && !validBonus(target) ? (
        <Empty title="Check target bonus" description="Enter a bonus from 0 to 10,000% to compare spots." />
      ) : !info.valid ? (
        <Empty
          title={info.level === 75 ? 'Level cap reached' : 'Check level values'}
          description="Use a level from 1 to 74 and valid EXP values to compare spots."
        />
      ) : rows.length ? (
        <>
          {!groups.size && !data.board.loading && (
            <p className="gr-exp-hint gr-caption">
              No recorded pace for this selection. Expand a spot to enter its monster EXP and kill speed.
            </p>
          )}
          <div className="table-scroll">
            <table
              className="data-table gr-table gr-exp-comparison"
              onFocusCapture={(e) => {
                if (!editingOrder && e.target.tagName === 'INPUT')
                  keepOrder(new Map(rows.map((row, i) => [row.zone.name, i])))
              }}
              onBlurCapture={(e) => {
                if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) keepOrder(null)
              }}
            >
              <thead>
                <tr>
                  <th>Zone · Lv. {info.level}</th>
                  <th>AP / DP</th>
                  <th>Kills / hr</th>
                  <th>EXP / kill</th>
                  <th>EXP bonus cap</th>
                  <th>Progress / hr</th>
                  <th>Time left</th>
                  <th>
                    <span className="sr-only">Use</span>
                  </th>
                </tr>
              </thead>
              {rows.slice(0, shown).map((row) => (
                <SpotLine
                  {...props}
                  key={key(row.zone.name)}
                  row={row}
                  league={league}
                  update={(value) => update(row.zone.name, value)}
                />
              ))}
            </table>
          </div>
          {rows.length > shown && (
            <div className="gr-exp-more">
              <Button size="sm" onClick={() => setShown((n) => n + pageSize)}>
                Show {Math.min(pageSize, rows.length - shown)} more spots
              </Button>
              <span className="gr-caption">
                {shown} of {rows.length}
              </span>
            </div>
          )}
        </>
      ) : (
        !data.board.loading && (
          <Empty
            title="No matching EXP samples"
            description="Change the filters or record a run at this level. Unknown gear recommendations are excluded when a limit is set."
          >
            <Button onClick={clearFilters}>Clear filters</Button>
            {!league && <AddSession onClick={() => edit({ mode: 'pve', onSaved: props.onSaved })} />}
          </Empty>
        )
      )}
      <div className="gr-exp-notes gr-caption">
        Expand a spot for individual runs and monster values. Enter kills per hour to override recorded speed. A dash
        means there is no usable value. Overrides stay with the selected source, level and class until you reset or
        leave. Sheet AP and DP come from dated guides. Gear filters exclude unknown recommendations.{' '}
        <ExpLink href={expSources.gear}>December 2026 AP changes</ExpLink>
      </div>
    </section>
  )
}
