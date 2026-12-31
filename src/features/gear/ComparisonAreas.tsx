import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { Collapsible } from 'radix-ui'
import { ArrowDownNarrowWide, ArrowRight, ArrowUpWideNarrow, ChevronDown, SlidersHorizontal, Star } from 'lucide-react'
import { Button, Empty, Select, Switch, Tabs } from '@/components/ui'
import { calculate } from './build'
import { specOptions } from './character'
import {
  areaByName,
  areaTarget,
  areas,
  capRows,
  initialTarget,
  optimizerAreaByName,
  optimizerAreas,
  spotLink,
  project,
  readinessLabels,
  speciesNames,
  speciesPower,
  zoneGaps,
  type Area,
  type AreaFilters,
  type Readiness,
  type Species,
  type Target,
} from './combat'
import { bandSource } from './comparisonZones'
import { AnalysisLoadout, formatValue } from './ComparisonWorkspace'
import { useSessionField } from './plannerSession'
import { Help, Meter, Numeric, SearchBox, Source, choices, options, route, usePlanner } from './shared'

export type TargetProps = { t: Target; update: (patch: Partial<Target>) => void }
const powerKeys = ['monster', 'human', 'kama', 'normal', 'demi', 'edania'] as const
export function SpeciesIcon({ species }: { species: Species }) {
  return (
    <img
      className="ga-species"
      alt={speciesNames[species]}
      title={speciesNames[species]}
      width={18}
      height={18}
      src={'/gear/zones/' + species + '.png'}
    />
  )
}
export function AreaArt({ area }: { area: Area }) {
  return area.band?.art ? (
    <img alt="" className="ga-zone-art" width={26} height={26} src={area.band.art} loading="lazy" />
  ) : null
}
export function Favorite({ area: z, t, update }: { area: Area } & TargetProps) {
  const favorites = t.favorites ?? []
  const starred = favorites.includes(z.name)
  return (
    <Button
      variant="ghost"
      size="icon"
      className="ga-star"
      aria-label={'Favorite ' + z.label}
      aria-pressed={starred}
      onClick={() => update({ favorites: starred ? favorites.filter((n) => n !== z.name) : [...favorites, z.name] })}
    >
      <Star size={15} fill={starred ? 'currentColor' : 'none'} />
    </Button>
  )
}
const areaOptions = [
  { value: '', label: 'Custom target' },
  ...areas.map((a) => ({ value: a.name, label: a.name })).sort((a, b) => a.label.localeCompare(b.label, 'en')),
]
const optimizerOptions = [areaOptions[0],...optimizerAreas.map(a=>({value:a.name,label:a.name}))]
export function AreaPicker({ t, update, highEnd }: TargetProps & {highEnd?:boolean}) {
  const area = areaByName.get(t.zone)
  return (
    <div className="ga-area-select">
      {area && <AreaArt area={area} />}
      <Select
        aria-label="Monster zone"
        value={area?.name ?? ''}
        options={highEnd?optimizerOptions:areaOptions}
        onChange={(name) => update(areaTarget(t, areaByName.get(name)))}
      />
    </div>
  )
}
function GuideDetails({ area, summary }: { area: Area; summary: ReturnType<typeof calculate> }) {
  const { b } = usePlanner()
  const z = area.zone
  const gap = z && zoneGaps(summary, b.level, z)
  return (
    <div className="ga-guide">
      {z && gap ? (
        <>
          <div className="gear-between">
            <Source id={z.guide}>{z.region}</Source>
            {z.level && <small>Lv. {z.level}+</small>}
          </div>
          <div>
            <b>
              {z.ap} AP{z.dp ? ' · ' + z.dp + ' DP' : ''}
            </b>{' '}
            recommended
          </div>
          {z.total && (
            <span>
              Recommended totals · {formatValue(z.total[0])} AP / {formatValue(z.total[1])} DP
            </span>
          )}
          {z.adjusted && (
            <span>
              <Source id={10989}>Dec 2026 AP</Source>
              {z.dp
                ? ' · DP from regional guide'
                : z.previousDp
                  ? ' · Earlier ' + z.previousDp + ' DP predates the rebalance'
                  : ''}
            </span>
          )}
          <span className={gap.ap || gap.dp || gap.level ? 'gear-negative' : 'gear-positive'}>
            {gap.ap || gap.dp || gap.level
              ? 'Short by ' +
                [gap.level && gap.level + ' levels', gap.ap && gap.ap + ' AP', gap.dp && gap.dp + ' DP']
                  .filter(Boolean)
                  .join(' · ')
              : z.dp
                ? 'You meet the listed recommendations.'
                : 'You meet the listed AP. Check DP in Monster Zone Info.'}
          </span>
          {z.capRef && (
            <span>
              <Source id={z.capRef}>Cap · {z.capDate}</Source> · 5% excess{' '}
              {z.capRef === 8883 ? 'from patch' : 'assumed'}
            </span>
          )}
        </>
      ) : (
        <span>Sheet AP and DP recommendations unavailable.</span>
      )}
      {!z?.cap && (
        <span>
          No verified AP limit here.{area.band ? ' The community estimate is shown.' : ' Set a custom cap below.'}
        </span>
      )}
      {area.band && (
        <span>
          <a className="gear-source" href={bandSource} target="_blank" rel="noopener noreferrer">
            Community AP bands
          </a>{' '}
          · {formatValue(area.band.initial)} initial · {formatValue(area.band.cap)} cap
        </span>
      )}
    </div>
  )
}

export function MonsterTarget({
  t,
  update,
  compare,
  extraAP = 0,
  spec,
  compact = false,
  highEnd = false,
}: { highEnd?:boolean;compare?: string; extraAP?: number; spec?: 'Succession' | 'Awakening'; compact?: boolean } & TargetProps) {
  const { b } = usePlanner()
  const area = areaByName.get(t.zone)
  const build = { ...b, spec: spec ?? b.spec }
  const summary = calculate(build)
  const { raw, effective } = project(build, t, summary, extraAP, spec ? 'zoneAP' : undefined)
  return (
    <div className="ga-stack">
      <div className="gear-between">
        <h3>Monster target</h3>
        <Button size="sm" variant="ghost" onClick={() => update(initialTarget())}>
          Reset target
        </Button>
      </div>
      <AreaPicker t={t} update={update} highEnd={highEnd}/>
      {compare && optimizerAreaByName.has(t.zone) && (
        <Button asChild size="sm" variant="primary">
          <Link to={spotLink(optimizerAreaByName.get(t.zone)!)}>
            Optimize for this spot <ArrowRight size={14} />
          </Link>
        </Button>
      )}
      {compare && (
        <Button asChild size="sm">
          <Link to={compare}>
            Compare with this target <ArrowRight size={14} />
          </Link>
        </Button>
      )}
      {!compact && area && <GuideDetails area={area} summary={summary} />}
      <div className="ga-target-value">
        <span>{formatValue(raw)} AP</span>
        <span>{t.cap ? formatValue(effective) + ' after softcap' : 'Uncapped'}</span>
      </div>
      <Collapsible.Root defaultOpen={!compact} className="ga-options">
        <Collapsible.Trigger asChild>
          <Button variant="ghost" size="sm">
            Species & AP limit <ChevronDown size={14} />
          </Button>
        </Collapsible.Trigger>
        <Collapsible.Content className="ga-stack">
          <Select
            label="Monster species"
            value={t.species}
            onChange={(species) => update({ species: species as Species })}
            options={choices(speciesNames)}
          />
          <div className="gear-fields">
            <Numeric label="Total AP cap" value={t.cap} max={20000} onChange={(cap) => update({ cap, zone: '' })} />
            <Numeric
              label="Excess applied %"
              value={t.carry}
              disabled={!t.cap}
              max={100}
              onChange={(carry) => update({ carry, zone: '' })}
            />
          </div>
          <small className="muted">Set the cap to 0 to model uncapped AP.</small>
          {compact && area && <GuideDetails area={area} summary={summary} />}
        </Collapsible.Content>
      </Collapsible.Root>
    </div>
  )
}

export function Assumptions({ t, update, open = false }: { open?: boolean } & TargetProps) {
  return (
    <Collapsible.Root defaultOpen={open} className="ga-options">
      <Collapsible.Trigger asChild>
        <Button size="sm" variant="ghost">
          Assumptions <ChevronDown size={14} />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content className="ga-stack">
        <div className="gear-fields">
          <Numeric label="Flat target DR" max={20000} value={t.dr} onChange={(dr) => update({ dr })} />
          <Numeric label="Reduction %" max={100} value={t.reduction} onChange={(reduction) => update({ reduction })} />
          <Numeric label="Base hit %" max={100} value={t.hit} onChange={(hit) => update({ hit })} />
          <Numeric label="Base critical %" max={100} value={t.critical} onChange={(critical) => update({ critical })} />
          <Numeric label="Back attacks %" max={100} value={t.back} onChange={(back) => update({ back })} />
          <Numeric
            label="Other weapon %"
            max={100}
            value={t.otherWeapon}
            onChange={(otherWeapon) => update({ otherWeapon })}
          />
        </div>
        <small className="muted">
          Enter hit and critical rates before tracked bonuses. Flat accuracy and evasion are shown separately.
        </small>
        <small className="muted">
          Other weapon blends displayed AP. Brackets still follow the active weapon. Use 30% for the{' '}
          <Source id={10989}>Agent split</Source> or 0% for the active weapon alone.
        </small>
      </Collapsible.Content>
    </Collapsible.Root>
  )
}

const regionChoices = [{ value: '', label: 'All regions' }, ...options([...new Set(areas.map((z) => z.region))].sort())]
const orders = {
  region: 'Region',
  cap: 'Softcap',
  gap: 'AP left',
  name: 'Name',
  initial: 'Initial AP',
  ap: 'Recommended AP',
}
const capStatuses: Readiness[] = ['achieved', 'doable', 'low']
const regionName = (region: string) => (region === 'Morning Light' ? 'Land of the Morning light' : region)
export const capLabels = {
  monster: 'Monster AP',
  human: 'Human AP',
  kama: 'Kamasylvian AP',
  normal: 'Normal AP',
  demi: 'Demihuman AP',
  edania: 'Edania AP',
}

const exactZoneAP = (value: number) => Number(value.toFixed(5)) + ' AP before rounding'

export function ZoneCaps({ t, update, preview }: { preview: boolean } & TargetProps) {
  const { b } = usePlanner()
  const [selection, setWeapon] = useState<typeof b.spec>()
  const weapon = selection ?? b.spec
  const [extra, setExtra] = useSessionField('zoneExtraAP')
  const [filter, setFilter] = useState<AreaFilters>({ order: 'cap', descending: true, bandsOnly: !preview })
  const query = filter.query ?? (preview ? t.zone : '')
  const edit = (patch: AreaFilters) => setFilter((old) => ({ ...old, ...patch }))
  const active = { ...b, spec: weapon }
  const s = calculate(active)
  const power = speciesPower(active, t, s, extra)
  const allStatuses = filter.bandsOnly ? capStatuses : [...capStatuses, 'unknown' as const]
  const statuses = filter.statuses ?? allStatuses
  const isFiltered = statuses.length > 0 && statuses.length < allStatuses.length
  const rows = capRows(active, t, s, extra, { ...filter, query, statuses: isFiltered ? statuses : undefined })
  const compare = route('compare/pve-damage') + (preview ? '?zone=' + encodeURIComponent(t.zone) : '')
  const [showDetails, show] = useState(preview)
  const group = (row: (typeof rows)[number]) =>
    row.starred && filter.order !== 'cap' ? 'Favorites' : filter.order === 'region' && !isFiltered && !query.trim() ? regionName(row.area.region) : ''
  const reset = () => setFilter({ order: 'cap', descending: true, bandsOnly: true, query: '' })
  return (
    <div className="ga-analysis">
      <div className="ga-planner ga-zones">
        <aside className="ga-stack ga-zones-side">
          <div className="ga-zone-weapon">
            <Tabs
              aria-label="AP weapon"
              value={weapon}
              onChange={(v) => setWeapon(v as typeof b.spec)}
              options={specOptions(b.cls)}
            />
            <div className="ga-ap-input">
              <Numeric label="Additional AP" value={extra} min={-999} max={999} step={0.001} onChange={setExtra} />
              <span aria-hidden>AP</span>
            </div>
          </div>
          <AnalysisLoadout compact />
        </aside>
        <section className="ga-stack ga-caps-list" aria-label="Monster zones">
          <div className="ga-power">
            {powerKeys.map((k) => (
              <div key={k}>
                <b title={exactZoneAP(power[k])}>{Math.floor(power[k])}</b>
                <span>{capLabels[k]}</span>
              </div>
            ))}
          </div>
          <Collapsible.Root open={showDetails} onOpenChange={show}>
            <div className="ga-zone-filters">
              <SearchBox placeholder="Search for spot" value={query} onChange={(query) => edit({ query })} />
              <Select
                aria-label="Sort zones"
                value={filter.order ?? 'cap'}
                onChange={(v) => edit({ order: v as AreaFilters['order'], descending: v === 'cap' })}
                options={choices(orders)}
              />
              <Button
                size="icon"
                title="Sort"
                aria-label={filter.descending ? 'Sort ascending' : 'Sort descending'}
                onClick={() => edit({ descending: !filter.descending })}
              >
                {filter.descending ? <ArrowUpWideNarrow size={17} /> : <ArrowDownNarrowWide size={17} />}
              </Button>
              <div className="ga-status-legend">
                {allStatuses.map((key) => (
                  <Button
                    variant="ghost"
                    size="sm"
                    key={key}
                    data-readiness={key}
                    aria-pressed={statuses.includes(key)}
                    onClick={() =>
                      edit({
                        statuses: statuses.includes(key) ? statuses.filter((s) => s !== key) : [...statuses, key],
                      })
                    }
                  >
                    <i />
                    {readinessLabels[key]}
                  </Button>
                ))}
              </div>
              <Collapsible.Trigger asChild>
                <Button
                  size="icon"
                  aria-label="Zone filters and target details"
                  title="Zone filters and target details"
                >
                  <SlidersHorizontal size={16} />
                </Button>
              </Collapsible.Trigger>
            </div>
            <Collapsible.Content className="ga-zone-details panel ga-panel" forceMount>
              <div className="gear-between">
                <div className="ga-controls-row">
                  <h2>Monster zones</h2>
                  <Help
                    label="About AP bands"
                    text="The first band contributes 2% of AP. The next band contributes 100%. AP above the softcap uses the displayed overflow rate. A dash means no threshold was published."
                  />
                </div>
                <small className="muted">
                  {rows.length} zones · {s.sheet} active AP · {s.dp} DP
                </small>
              </div>
              {!Object.values(b.gear).some(Boolean) && (
                <small className="muted">You can enter extra AP to test zone limits without changing your build.</small>
              )}
              <div className="ga-controls-row">
                <Select
                  aria-label="Region"
                  value={filter.region ?? ''}
                  onChange={(region) => edit({ region })}
                  options={regionChoices}
                />
                <Switch
                  label={'Favorites (' + (t.favorites?.length ?? 0) + ')'}
                  checked={!!filter.onlyFavorites}
                  onChange={(onlyFavorites) => edit({ onlyFavorites })}
                />
                <Switch
                  label="Include guide-only zones"
                  checked={!filter.bandsOnly}
                  onChange={(include) => edit({ bandsOnly: !include, statuses: undefined })}
                />
                <Switch label="Known caps" checked={!!filter.known} onChange={(known) => edit({ known })} />
                <Switch label="Meet recommendations" checked={!!filter.ready} onChange={(ready) => edit({ ready })} />
                <Button size="sm" onClick={reset}>
                  Clear filters
                </Button>
              </div>
              <MonsterTarget t={t} update={update} compare={compare} spec={weapon} extraAP={extra} />
              <Assumptions t={t} update={update} />
              <small className="muted">
                Thresholds from{' '}
                <a className="gear-source" href={bandSource} target="_blank" rel="noopener noreferrer">
                  Garmoth AP caps
                </a>
                . Sheet recommendations use <Source id={10989}>December AP changes</Source> and{' '}
                <Source id={11022}>map levels</Source>. The readiness filter checks both AP and DP.
              </small>
            </Collapsible.Content>
          </Collapsible.Root>
          <div className="table-scroll ga-zone-scroll">
            <table className="ga-zone-table">
              <thead>
                <tr>
                  <th aria-label="Zone"></th>
                  <th>Initial 2%</th>
                  <th>100%</th>
                  <th>AP</th>
                  <th aria-label="AP softcap">Softcap</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ area: z, raw, status, effective, species, starred }, i) => {
                  const heading = group(rows[i])
                  const showRegion = !heading || starred
                  const whole = Math.floor(raw)
                  const difference = z.cap === undefined ? undefined : whole - z.cap
                  return (
                    <Fragment key={z.name}>
                      {heading && (!i || group(rows[i - 1]) !== heading) && (
                        <tr className="ga-region">
                          <th colSpan={5} scope="rowgroup">
                            {heading}
                          </th>
                        </tr>
                      )}
                      <tr className={showDetails && z.name === t.zone ? 'ga-selected' : ''} data-readiness={status}>
                        <td>
                          <div className="ga-zone-line">
                            <Favorite area={z} t={t} update={update} />
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-pressed={showDetails && z.name === t.zone}
                              onClick={() => {
                                update(areaTarget(t, z))
                                show(true)
                              }}
                              title={z.label}
                            >
                              <AreaArt area={z} />
                              <SpeciesIcon species={species} />
                              <span>
                                {z.label}
                                {showRegion && <small>{regionName(z.region)}</small>}
                              </span>
                            </Button>
                          </div>
                        </td>
                        <td>{z.band ? '1 - ' + z.band.initial : '—'}</td>
                        <td>
                          {z.band ? z.band.initial + 1 + ' - ' + z.band.cap : '—'}
                          {z.carry !== undefined && <span className="muted"> ({z.carry}%)</span>}
                        </td>
                        <td title={[exactZoneAP(raw), effective !== undefined && formatValue(effective) + ' AP after softcap'].filter(Boolean).join(' · ')}>
                          {whole} AP
                        </td>
                        <td>
                          {z.cap && difference !== undefined ? (
                            <div className="ga-cap-value">
                              <span>
                                <b>&gt;{z.cap}</b>{' '}
                                <span>
                                  ({difference > 0 ? '+' : ''}
                                  {difference})
                                </span>
                              </span>
                              <Meter label={'AP progress · ' + z.name} max={z.cap} value={raw} />
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
            {!rows.length && (
              <Empty title="No zones meet those filters">
                <Button size="sm" onClick={reset}>
                  Clear filters
                </Button>
              </Empty>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
