import Nav from '../Nav'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Popover, ToggleGroup } from 'radix-ui'
import { Command } from 'cmdk'
import { FaChevronUp, FaStar } from 'react-icons/fa6'
import { PiNotePencilBold, PiSwordBold, PiShieldBold } from 'react-icons/pi'
import { Button } from '@/components/ui'
import { groupStats, summarize, type Sample } from '../insights'
import { useBoard } from '../state'
import { toReport, type Session } from '../session'
import { Action, ClassArt, ItemArt, Tip } from './controls'
import { abbreviated, number, specShort } from './stats'
import { spotAnalytics } from './analytics'
import { belongsTo, classFromId, spotPath, searchText, type TrackerDrop } from './locations'
import { rates } from './economy'
import { PriceDialog } from './PriceDialog'
import {
  archiveFor,
  bestWeeks,
  evaluateSpot,
  itemInterval,
  itemPath,
  quantityLabel,
  tierLabel,
  unitLabel,
  type BestLine,
  type BestRow,
  type BestZone,
} from './best'
import {
  DropControls,
  PersonalTrash,
  ReturnToList,
  Sortable,
  Sources,
  TierPicker,
  type Benchmarks,
} from './BestControls'
import { PreviewVideo, WatchVideo } from './Video'
import { capSpots } from './apCaps'
import changes from './data/changes.json'

const formatDate = (day: string) =>
  new Date(day).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric', day: 'numeric' })
function DateBox({
  options,
  date,
  title,
  empty,
  change,
}: {
  options: string[]
  date: string
  title: string
  empty?: boolean
  change: (day: string) => void
}) {
  const [open, show] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={show}>
      <Popover.Trigger asChild>
        <Action aria-label={title} title={empty && date ? formatDate(date) : undefined}>
          <span>{!empty && date ? formatDate(date) : title}</span>
          <FaChevronUp />
        </Action>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="gt-skin gt-date-menu" align="start" sideOffset={1} collisionPadding={8}>
          <Command label={title} loop>
            <Command.Input placeholder={date ? formatDate(date) : title} autoFocus />
            <Command.List>
              <Command.Empty>No results</Command.Empty>
              {options.map((day) => (
                <Command.Item
                  value={day + ' ' + formatDate(day)}
                  key={day}
                  data-current={date === day}
                  onSelect={() => {
                    change(day)
                    show(false)
                  }}
                >
                  {formatDate(day)}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Patches({ zone: z }: { zone: Pick<BestZone, 'id' | 'patches' | 'spot'> }) {
  const links = (changes as Record<string, Record<string, string>>)[z.id] ?? {}
  if (!z.patches.length) return null
  return (
    <div className="gt-best-patches">
      <div>
        <h3>Patch note changes</h3>
        <a href={'https://garmoth.com/patch-notes/spots/' + z.id} target="_blank" rel="noopener noreferrer">
          View all
        </a>
      </div>
      {z.patches.map(([date, id]) => (
        <a
          key={date + id}
          target="_blank"
          rel="noopener noreferrer"
          href={
            'https://www.naeu.playblackdesert.com/en-us/News/Notice/Detail?groupContentNo=' + id + '&countryType=en-us'
          }
        >
          <small>{date}</small>
          <span>{links[id] ?? z.spot.name + ' · Monster zone update'}</span>
        </a>
      ))}
    </div>
  )
}

function Classes({
  zone,
  from,
  until,
  personal,
}: {
  zone: Pick<BestZone, 'spot' | 'id'>
  from: number
  until: number
  personal: Sample[]
}) {
  const [local, choose] = useState(false)
  const board = useBoard(!local)
  const publicRuns = board.samples.filter(
    (s) => s.mode === 'pve' && s.at >= from && s.at < until && searchText(s.spot) === searchText(zone.spot.name),
  )
  const reports = local ? personal : publicRuns
  const classes = groupStats(reports, (s) => s.className + '|' + s.spec).sort((a, b) => b.hourly - a.hourly)
  return (
    <section className="gt-best-classes">
      <ToggleGroup.Root
        type="single"
        value={local ? 'mine' : 'global'}
        aria-label="Class statistics"
        onValueChange={(v) => v && choose(v === 'mine')}
      >
        <ToggleGroup.Item value="global">Global Classes</ToggleGroup.Item>
        <ToggleGroup.Item value="mine">My Classes</ToggleGroup.Item>
      </ToggleGroup.Root>
      {classes.length ? (
        <>
          <p>
            {local ? 'Your recorded sessions' : 'Shared regional reports on ChronicallyCronline'} · {reports.length}{' '}
            sessions
          </p>
          <div className="gt-best-breakdown">
            <div>
              <span>Class</span>
              <span>Hours</span>
              <span>Trash/hr</span>
              <span>Silver/hr</span>
            </div>
            {classes.map((r) => {
              const [name, spec] = r.label.split('|')
              return (
                <div key={r.label}>
                  <span>
                    {name && <ClassArt name={name} />} {name || 'Unassigned'} <small>{specShort(spec)}</small>
                  </span>
                  <span>{number(r.seconds / 3600, 1)}</span>
                  <span>{number(r.trashHourly)}</span>
                  <Tip text={number(r.hourly)}>
                    <span>{abbreviated(r.hourly, 2)}</span>
                  </Tip>
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <div className="gt-best-class-empty">
          <FaStar />
          <h3>{local ? 'My Classes' : 'Global Classes'}</h3>
          <p>
            {local
              ? 'Log a session in this period to compare your classes.'
              : board.loading
                ? 'Loading regional reports…'
                : board.error
                  ? 'Regional reports are unavailable.'
                  : 'No shared class reports on ChronicallyCronline for this spot and period.'}
          </p>
          {!local && board.error ? (
            <Action small onClick={board.refresh}>
              Retry
            </Action>
          ) : !local && personal.length ? (
            <Action small tone="blue" onClick={() => choose(true)}>
              View my classes
            </Action>
          ) : (
            <Action small asChild tone="blue">
              <Link to={spotPath(zone.id)}>View grind spot</Link>
            </Action>
          )}
        </div>
      )}
    </section>
  )
}

function Breakdown({ row: r, model: m }: { row: BestRow; model: Benchmarks }) {
  const [price, edit] = useState<TrackerDrop>()
  const [{ key, asc }, order] = useState<{ key: 'name' | 'price' | 'quantity' | 'value'; asc: boolean }>({
    key: 'value',
    asc: false,
  })
  const location = useLocation()
  if (!r.list.length) return <p className="gt-no-period">No data available</p>
  const sorted = [...r.list].sort(
    (a, b) => (asc ? 1 : -1) * (key === 'name' ? a.item.name.localeCompare(b.item.name) : a[key] - b[key]),
  )
  function head(label: string, k: typeof key) {
    return (
      <Sortable
        label={label}
        sort={() => order({ key: k, asc: k !== key || !asc })}
        active={k === key}
        ascending={asc}
      />
    )
  }
  function rate(line: BestLine) {
    if (line.isTrash) return <PersonalTrash row={r} model={m} />
    return (
      <Tip text={itemInterval(line.quantity)}>
        <span tabIndex={0}>{quantityLabel(line.quantity)}</span>
      </Tip>
    )
  }
  return (
    <div className="gt-best-wrap">
      <table className="gt-bench gt-drop-rates">
        <thead>
          <tr>
            <th aria-label="Edit price" />
            {head('Name', 'name')}
            {head('Price', 'price')}
            {head('Hourly Rate', 'quantity')}
            {head('Silver/hr', 'value')}
          </tr>
        </thead>
        <tbody>
          {sorted.map((line) => {
            const { item, quote, value } = line
            return (
              <tr key={item.key}>
                <td>
                  <div>
                    <Button
                      variant="ghost"
                      data-custom={!!quote.rule && !m.settings.archive}
                      aria-label={'Custom price for ' + item.name}
                      onClick={() => edit(item)}
                    >
                      <PiNotePencilBold />
                    </Button>
                    <ItemArt item={item} size={32} round />
                  </div>
                </td>
                <td>
                  <Link
                    className="gt-grade"
                    data-grade={rates[item.key][3] + 1}
                    to={itemPath(item)}
                    state={{ bestFrom: location.pathname + location.search, bestParent: location.state }}
                  >
                    {item.name}
                  </Link>
                </td>
                <td>
                  <Tip
                    text={
                      <>
                        {number(line.price)} · {line.taxed ? 'Taxed' : 'Untaxed'}
                        <br />
                        {m.settings.archive ? 'Recorded EU price' : quote.source}
                      </>
                    }
                  >
                    <span tabIndex={0} data-custom={!!quote.rule && !m.settings.archive}>
                      {unitLabel(line.price)}
                    </span>
                  </Tip>
                </td>
                <td>{rate(line)}</td>
                <td>
                  {!!r.total && !!value && <small>({((value / r.total) * 100).toFixed(2)}%) </small>}
                  {number(value)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {price && (
        <PriceDialog
          drop={price}
          prices={m.prices}
          onSave={() => {
            if (m.settings.archive) m.update({ archive: false })
          }}
          close={() => edit(undefined)}
        />
      )}
    </div>
  )
}
function PersonalPeriod({ zone: z, rows }: { zone: Pick<BestZone, 'spot'>; rows: Session[] }) {
  const report = spotAnalytics(z.spot, rows, z.spot.expanded)
  if (!rows.length) return <p className="gt-no-period">No data available</p>
  return (
    <div className="gt-best-wrap">
      <table className="gt-bench gt-drop-rates">
        <thead>
          <tr>
            <th />
            <th>Name</th>
            <th>Quantity</th>
            <th>Hourly Rate</th>
            <th>Silver/hr</th>
          </tr>
        </thead>
        <tbody>
          {report.disposition.map((r) => (
            <tr key={r.drop.key}>
              <td>
                <ItemArt item={r.drop} round />
              </td>
              <td>{r.drop.name}</td>
              <td>{number(r.quantity)}</td>
              <td>{quantityLabel(r.perHour)}</td>
              <td>{number(r.hourly)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function Videos({ zone: z }: { zone: BestZone }) {
  const [video, play] = useState('')
  if (!z.videos.length) return null
  return (
    <section className="gt-best-videos">
      <h2>Session Videos</h2>
      <p>Videos shared with public grind sessions at this spot.</p>
      <div>
        {z.videos.map(([id, c, duration, rate, gear], i) => (
          <article key={id + i}>
            <PreviewVideo id={id} title={z.spot.name + ' · ' + rate + ' · ' + (classFromId[c] || 'Run')} play={play}>
              <small>{duration}</small>
            </PreviewVideo>
            <div>
              {classFromId[c] && <ClassArt name={classFromId[c]} size={28} />}
              <div>
                <b>{rate}</b>
                <p>{gear}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
      {video && <WatchVideo title={z.spot.name + ' · Session video'} id={video} close={() => play('')} />}
    </section>
  )
}
export default function BestDetail({
  zone: z,
  model: m,
  regional,
}: {
  zone: BestZone
  model: Benchmarks
  regional: Session[]
}) {
  const weeks = useMemo(() => bestWeeks(z), [z])
  const start = weeks.find((d) => d === m.params.get('startDate')) ?? z.start
  const end = weeks.find((d) => d === m.params.get('endDate')) ?? z.end
  const period = archiveFor(z, start, end)
  const empty = period?.[5].length === 0
  const observed = !!period || (start === z.start && end === z.end)
  const from = Date.parse(start),
    until = Date.parse(end)
  const local = regional.filter((s) => belongsTo(s, z.spot) && s.date >= from && s.date < until)
  const samples = local.map((s) => ({ ...toReport(s), at: s.date }))
  const stats = summarize(samples)
  const r = evaluateSpot(z, m.settings, m.prices.book, period)
  function change(a: string, b: string) {
    m.set(
      (prev) => {
        const p = new URLSearchParams(prev)
        p.set('startDate', a)
        p.set('endDate', b)
        return p
      },
      { replace: true, preventScrollReset: true },
    )
  }
  return (
    <div className="gt-page gt-best gt-best-detail" data-empty={empty}>
      <header>
        <div>
          <ReturnToList />
          <img className="gt-best-icon" src={z.spot.icon} alt="" width={40} height={40} />
          <h1>{z.spot.name}</h1>
        </div>
        <div>
          <TierPicker model={m} />
          <div className="gt-best-dates">
            <DateBox
              title="Start Date"
              options={weeks.slice(1)}
              date={start}
              empty={empty}
              change={(d) => change(d, end)}
            />
            <DateBox
              title="End Date"
              options={weeks.slice(0, -1)}
              date={end}
              empty={empty}
              change={(d) => change(start, d)}
            />
          </div>
          <DropControls model={m} />
        </div>
      </header>
      <Nav active="spots" />
      {!observed && (
        <div className="gt-off-period">
          <p>
            {start >= end
              ? 'Choose an end date after the start date.'
              : 'No public snapshot for these dates. Showing your saved sessions at their recorded prices.'}
          </p>
          <Action small onClick={() => change(z.start, z.end)}>
            Reset dates
          </Action>
          {z.archives.map(([a, b]) => (
            <Action key={a} small onClick={() => change(a, b)}>
              {a} – {b}
            </Action>
          ))}
        </div>
      )}
      <div className="gt-best-stats">
        <div>
          <b>{number(observed ? r.total : stats.hourly)}</b>Average Silver an Hour
        </div>
        <div>
          <b>{observed ? number(r.hours) : number(stats.seconds / 3600, 1)}</b>Total Hours
        </div>
        <div>
          <b>{number(observed ? r.trash : stats.trashHourly)}</b>
          {observed && !empty && m.settings.tier !== 'average' ? tierLabel(r.source) : 'Average Trash'}
        </div>
        {observed && !!(r.high || r.top) && (
          <div>
            <b>
              {r.high ? number(r.high) : '–'} <i>|</i> {r.top ? number(r.top) : '–'}
            </b>
            High / Top Tier
          </div>
        )}
        <div>
          <b>
            <PiSwordBold />
            {z.spot.ap} <i>|</i> <PiShieldBold />
            {z.spot.dr}
          </b>
          Max AP
        </div>
      </div>
      <div className="gt-best-panels">
        <section>
          {observed ? <Breakdown row={r} model={m} /> : <PersonalPeriod zone={z} rows={local} />}
          <Patches zone={z} />
        </section>
        <Classes zone={z} from={from} until={until} personal={samples} />
      </div>
      <Videos zone={z} />
      <Sources model={m} />
    </div>
  )
}
// The AP table links to ten Black Shrine bosses and a Floodlands spot without
// a public sample. Keep them out of the ranked catalog and never invent rates.
export function UnratedDetail({
  id,
  model: m,
  regional,
  fallback,
}: {
  id: string
  model: Benchmarks
  regional: Session[]
  fallback: ReactNode
}) {
  const z = capSpots.find((c) => c.id === id)
  if (!z) return fallback
  const weeks = bestWeeks({ start: '', end: '' })
  const start = weeks.find((d) => d === m.params.get('startDate')) ?? ''
  const end = weeks.find((d) => d === m.params.get('endDate')) ?? ''
  const from = start ? Date.parse(start) : 0,
    until = end ? Date.parse(end) : Infinity
  function change(key: string, day: string) {
    m.set(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (day) p.set(key, day)
        else p.delete(key)
        return p
      },
      { replace: true, preventScrollReset: true },
    )
  }
  const spot = z.spot
  const local = spot ? regional.filter((s) => belongsTo(s, spot) && s.date >= from && s.date < until) : []
  const samples = local.map((s) => ({ ...toReport(s), at: s.date }))
  const stats = summarize(samples)
  return (
    <div className="gt-page gt-best gt-best-detail gt-unrated">
      <header>
        <div>
          <ReturnToList />
          {z.art && <img className="gt-best-icon" src={z.art} alt="" width={40} height={40} />}
          <h1>{z.label}</h1>
        </div>
        <div>
          <TierPicker model={m} />
          <div className="gt-best-dates">
            <DateBox title="Start Date" options={weeks.slice(1)} date={start} change={(d) => change('startDate', d)} />
            <DateBox title="End Date" options={weeks.slice(0, -1)} date={end} change={(d) => change('endDate', d)} />
          </div>
          <DropControls model={m} />
        </div>
      </header>
      <Nav active="spots" />
      {!!local.length && (
        <p className="gt-off-period">
          No public snapshot for this spot. Showing your saved sessions at their recorded prices.
        </p>
      )}
      <div className="gt-best-stats">
        <div>
          <b>{number(stats.hourly)}</b>Average Silver an Hour
        </div>
        <div>
          <b>{number(stats.seconds / 3600, 1)}</b>Total Hours
        </div>
        <div>
          <b>{number(stats.trashHourly)}</b>Average Trash
        </div>
        <div>
          <b>
            <PiSwordBold />
            {z.cap} <i>|</i> <PiShieldBold />
            {spot?.dr ?? 0}
          </b>
          Max AP
        </div>
      </div>
      <div className="gt-best-panels">
        <section>
          {spot ? <PersonalPeriod zone={{ spot }} rows={local} /> : <p className="gt-no-period">No data available</p>}
          {spot && id === '210' && (
            <Patches
              zone={{
                id,
                spot,
                patches: [
                  ['2026-12-17', '10989'],
                  ['2026-04-23', '9993'],
                  ['2026-04-09', '9944'],
                ],
              }}
            />
          )}
        </section>
        {spot ? (
          <Classes zone={{ id, spot }} from={from} until={until} personal={samples} />
        ) : (
          <div className="gt-best-class-empty">
            <FaStar />
            <h3>Global Classes</h3>
            <p>No public class data available.</p>
            <Action asChild small tone="blue">
              <Link to={'/character/default/pve/caps?zone=' + encodeURIComponent(z.name)}>Gear Planner</Link>
            </Action>
          </div>
        )}
      </div>
    </div>
  )
}
