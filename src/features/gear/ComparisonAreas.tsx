import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { Collapsible } from 'radix-ui'
import { ArrowDownNarrowWide, ArrowRight, ArrowUpWideNarrow, ChevronDown, Star } from 'lucide-react'
import { Button, Empty, Select, Switch, Tabs } from '@/components/ui'
import { calculate } from './build'
import { specOptions } from './character'
import {
  areaByName,
  areaTarget,
  areas,
  capRows,
  initialTarget,
  project,
  readinessLabels,
  speciesNames,
  speciesPower,
  zoneGaps,
  type Area,
  type AreaFilters,
  type Species,
  type Target,
} from './combat'
import { bandSource } from './comparisonZones'
import { AnalysisLoadout, formatValue } from './ComparisonWorkspace'
import { ChangeNumber, Help, Meter, Numeric, SearchBox, Source, choices, options, route, usePlanner } from './shared'

export type TargetProps = { t: Target; update: (patch: Partial<Target>) => void }
export const powerLabels = {
  monster: 'Total Monster AP',
  human: 'Human',
  kama: 'Kamasylvian',
  normal: 'Neutral',
  demi: 'Demihuman',
  edania: 'Edanian',
}
export const powerKeys = Object.keys(powerLabels) as Array<keyof typeof powerLabels>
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
      aria-label={'Favorite ' + z.name}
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
export function AreaPicker({ t, update }: TargetProps) {
  const area = areaByName.get(t.zone)
  return (
    <div className="ga-area-select">
      {area && <AreaArt area={area} />}
      <Select
        aria-label="Monster zone"
        value={area?.name ?? ''}
        options={areaOptions}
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
}: { compare?: string; extraAP?: number; spec?: 'Succession' | 'Awakening'; compact?: boolean } & TargetProps) {
  const { b } = usePlanner()
  const area = areaByName.get(t.zone)
  const build = { ...b, spec: spec ?? b.spec }
  const summary = calculate(build)
  const { raw, effective } = project(build, t, summary, extraAP)
  return (
    <div className="ga-stack">
      <div className="gear-between">
        <h3>Monster target</h3>
        <Button size="sm" variant="ghost" onClick={() => update(initialTarget())}>
          Reset target
        </Button>
      </div>
      <AreaPicker t={t} update={update} />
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
        <span>{t.cap ? formatValue(effective) + ' effective' : 'Uncapped'}</span>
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
  region: 'By region',
  cap: 'Monster AP cap',
  initial: 'Initial AP',
  ap: 'Recommended AP',
  gap: 'AP to cap',
  name: 'Zone name',
}
export function ZoneCaps({ t, update, preview }: { preview: boolean } & TargetProps) {
  const { b } = usePlanner()
  const [selection, setWeapon] = useState<typeof b.spec>()
  const weapon = selection ?? b.spec
  const [extra, setExtra] = useState(0)
  const [filter, setFilter] = useState<AreaFilters>({ order: 'region' })
  const query = filter.query ?? (preview ? t.zone : '')
  const edit = (patch: AreaFilters) => setFilter((old) => ({ ...old, ...patch }))
  const active = { ...b, spec: weapon }
  const s = calculate(active)
  const power = speciesPower(active, t, s, extra)
  const rows = capRows(active, t, s, extra, { ...filter, query })
  const favorites = t.favorites ?? []
  const compare = route('compare/pve-damage') + (preview ? '?zone=' + encodeURIComponent(t.zone) : '')
  const group = (row: (typeof rows)[number]) =>
    row.starred ? 'Favorites' : filter.order === 'region' ? row.area.region : 'Monster zones'
  return (
    <div className="ga-analysis">
      <div className="ga-planner">
        <aside className="ga-stack">
          <AnalysisLoadout
            heading={
              <>
                <Tabs
                  aria-label="AP weapon"
                  value={weapon}
                  onChange={(v) => setWeapon(v as typeof b.spec)}
                  options={specOptions(b.cls)}
                />
                <div className="ga-ap-input">
                  <Numeric label="Additional AP" value={extra} min={-20000} max={20000} onChange={setExtra} />
                </div>
                {!Object.values(b.gear).some(Boolean) && (
                  <small className="muted">
                    You can enter extra AP to test zone limits without changing your build.
                  </small>
                )}
              </>
            }
          />
          <section className="panel ga-panel">
            <MonsterTarget t={t} update={update} compare={compare} spec={weapon} extraAP={extra} />
            <Assumptions t={t} update={update} />
          </section>
        </aside>
        <section className="ga-stack">
          <div className="ga-power panel">
            {powerKeys.map((k) => (
              <div key={k}>
                <b>{formatValue(power[k])}</b>
                <span>
                  {k !== 'monster' && <SpeciesIcon species={k} />}
                  {powerLabels[k]}
                </span>
              </div>
            ))}
          </div>
          <div className="panel ga-panel">
            <div className="gear-between">
              <div className="ga-controls-row">
                <h2>Monster zones</h2>
                <Help
                  label="About AP bands"
                  text="The first band contributes 2% of AP. The next band contributes 100%. AP above the softcap uses the displayed overflow rate. A dash means no threshold was published."
                />
              </div>
              <small className="muted">
                {rows.length} of {areas.length} zones · {s.sheet} active AP · {s.dp} DP
              </small>
            </div>
            <div className="ga-zone-filters">
              <SearchBox placeholder="Find zone or region" value={query} onChange={(query) => edit({ query })} />
              <Select
                aria-label="Region"
                value={filter.region ?? ''}
                onChange={(region) => edit({ region })}
                options={regionChoices}
              />
              <Select
                aria-label="Sort zones"
                value={filter.order ?? 'region'}
                onChange={(v) => edit({ order: v as AreaFilters['order'] })}
                options={choices(orders)}
              />
              <Button
                size="icon"
                aria-label={filter.descending ? 'Sort ascending' : 'Sort descending'}
                onClick={() => edit({ descending: !filter.descending })}
              >
                {filter.descending ? <ArrowUpWideNarrow size={16} /> : <ArrowDownNarrowWide size={16} />}
              </Button>
            </div>
            <div className="ga-controls-row">
              <Switch
                label={'Favorites (' + favorites.length + ')'}
                checked={!!filter.onlyFavorites}
                onChange={(onlyFavorites) => edit({ onlyFavorites })}
              />
              <Switch label="Known caps" checked={!!filter.known} onChange={(known) => edit({ known })} />
              <Switch label="Meet recommendations" checked={!!filter.ready} onChange={(ready) => edit({ ready })} />
            </div>
            <div className="ga-status-legend">
              {Object.entries(readinessLabels).map(([key, label]) => (
                <Button
                  variant="ghost"
                  size="sm"
                  key={key}
                  data-readiness={key}
                  aria-pressed={filter.status === key}
                  onClick={() => edit({ status: filter.status === key ? '' : (key as AreaFilters['status']) })}
                >
                  <i />
                  {label}
                </Button>
              ))}
            </div>
            <div className="table-scroll ga-zone-scroll">
              <table className="ga-zone-table">
                <thead>
                  <tr>
                    <th>Zone</th>
                    <th>Initial · 2%</th>
                    <th>100%</th>
                    <th>Your AP</th>
                    <th>AP softcap</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ area: z, gap, raw, status, effective, species }, i) => {
                    const heading = group(rows[i])
                    return (
                      <Fragment key={z.name}>
                        {(!i || group(rows[i - 1]) !== heading) && (
                          <tr className="ga-region">
                            <th colSpan={5} scope="rowgroup">
                              {heading}
                            </th>
                          </tr>
                        )}
                        <tr className={z.name === t.zone ? 'ga-selected' : ''} data-readiness={status}>
                          <td>
                            <div className="ga-zone-line">
                              <Favorite area={z} t={t} update={update} />
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-pressed={z.name === t.zone}
                                onClick={() => update(areaTarget(t, z))}
                                title={z.label}
                              >
                                <AreaArt area={z} />
                                <span>
                                  {z.name}
                                  {z.zone && (
                                    <small>
                                      {z.zone.level ? 'Lv. ' + z.zone.level + ' · ' : ''}
                                      {z.zone.ap} AP{z.zone.dp ? ' / ' + z.zone.dp + ' DP' : ''}
                                    </small>
                                  )}
                                </span>
                              </Button>
                              <SpeciesIcon species={species} />
                            </div>
                          </td>
                          <td>{z.band ? '1–' + z.band.initial : '—'}</td>
                          <td>
                            {z.band ? z.band.initial + 1 + '–' + z.band.cap : '—'}
                            {z.carry !== undefined && <small>{z.carry}% excess</small>}
                          </td>
                          <td>
                            <span className="ga-readiness" title={readinessLabels[status]}>
                              {formatValue(raw)}
                            </span>
                            {effective !== undefined && <small>{formatValue(effective)} eff.</small>}
                          </td>
                          <td>
                            {z.cap && gap !== undefined ? (
                              <div className="ga-cap-value">
                                <span>
                                  <b>{z.cap}</b> <ChangeNumber value={-gap} />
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
            </div>
            {!rows.length && (
              <Empty title="No zones meet those filters">
                <Button size="sm" onClick={() => setFilter({ order: 'region', query: '' })}>
                  Clear filters
                </Button>
              </Empty>
            )}
            <small className="muted">
              Thresholds from{' '}
              <a className="gear-source" href={bandSource} target="_blank" rel="noopener noreferrer">
                Garmoth AP caps
              </a>
              . Sheet recommendations use <Source id={10989}>December AP changes</Source> and{' '}
              <Source id={11022}>map levels</Source>. The readiness filter requires both AP and DP. Check Monster Zone
              Info for recent changes.
            </small>
          </div>
        </section>
      </div>
    </div>
  )
}
