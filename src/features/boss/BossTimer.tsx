import { memo, useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Download, History, Moon, Sun, Swords } from 'lucide-react'
import clsx from 'clsx'
import { Button, Empty, Modal, PageTitle, Select, Switch, Tabs } from '@/components/ui'
import { regionNames, useSaved } from '@/lib/state'
import { AlarmPanel } from './AlarmControls'
import BossHealth from './BossHealth'
import FieldReports from './FieldReports'
import CalendarExport, { downloadCalendar } from './CalendarExport'
import { useAlarmSettings, useBossAlerts } from './alarms'
import { CustomTimers, newTimer, TimerEditor } from './CustomTimers'
import {
  bossNames,
  bossSpawns,
  calendarFor,
  dateKey,
  day,
  gameClock,
  groupSpawns,
  minute,
  previousSpawn,
  utcOffset,
  wallInstant,
  weekday,
  weekdays,
  type Boss,
  type CustomTimer,
  type Spawn,
} from './schedule'
import { isEligible, variants } from './reports'
import {
  BossFace,
  BossPlace,
  ClockControls,
  HeroTime,
  Source,
  age,
  compactDuration,
  countdown,
  useClock,
  useNow,
  wiki,
  type Clock,
} from './ui'

type Group = { at: number; items: Spawn[] }
const namesOf = (event: Group) => event.items.map((item) => item.name).join(' & ')
const shortDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' })
const guideArt: Partial<Record<Boss, string>> = {
  Garmoth: 'dragon',
  Vell: 'ships',
  Karanda: 'winter',
  Kzarka: 'skirmish',
  Nouver: 'desert',
  Kutum: 'desert',
  'Golden Pig King': 'treasure',
  Sangoon: 'bosses',
  'Rawr-Rawr': 'dusk',
  Uturi: 'fort',
  Bulgasal: 'battle',
  Muraka: 'ruins',
  Quint: 'ruins',
  Offin: 'ruins',
}

function Faces({ event, size = 34 }: { event: Group; size?: number }) {
  return (
    <span className="bo-faces">
      {event.items.map((row) => (
        <BossFace key={row.name} name={row.name} size={size} />
      ))}
    </span>
  )
}

function NextSpawns({
  groups,
  clock,
  now,
  choose,
}: {
  groups: Group[]
  clock: Clock
  now: number
  choose: (group: Group) => void
}) {
  const block = Math.floor(now / minute)
  const previous = useMemo(() => previousSpawn(clock.region, block * minute), [clock.region, block])
  const next = groups[0]
  const art = guideArt[next.items[0].name] ?? 'bosses'
  return (
    <div className="bo-upcoming">
      <article className="bo-hero panel">
        <img className="bo-backdrop" alt="" src={'/images/art/' + art + '.webp'} fetchPriority="high" />
        <div className="bo-hero-top">
          <span className="bo-kicker">
            <Swords size={16} />
            Next spawn
          </span>
          <span>{clock.region} · PC</span>
        </div>
        <div className="bo-hero-inner">
          <div className="bo-hero-name">
            <Faces event={next} size={52} />
            <h2>{namesOf(next)}</h2>
          </div>
          <HeroTime ms={next.at - now} />
          <div className="bo-hero-meta">
            <Clock3 size={15} />
            <time dateTime={new Date(next.at).toISOString()}>
              {clock.when(next.at, now)} {clock.shortZone(next.at)}
            </time>
          </div>
        </div>
        <Button
          className="bo-stretch"
          variant="ghost"
          aria-label={'View ' + namesOf(next) + ' spawn details'}
          onClick={() => choose(next)}
        />
      </article>
      <div className="bo-following">
        {groups.slice(1, 3).map((event, i) => (
          <article key={event.at} className="bo-follow panel">
            <div className="bo-between">
              <span>{i === 0 ? 'Up next' : 'Then'}</span>
              <strong>{countdown(event.at - now)}</strong>
            </div>
            <div className="bo-line">
              <Faces event={event} size={38} />
              <div className="bo-grow">
                <h3>{namesOf(event)}</h3>
                <small>{clock.when(event.at, now)}</small>
              </div>
            </div>
            <Button
              className="bo-stretch"
              variant="ghost"
              aria-label={'View ' + namesOf(event) + ' spawn details'}
              onClick={() => choose(event)}
            />
          </article>
        ))}
        {previous && (
          <Button
            className="bo-previous"
            variant="ghost"
            title={'Scheduled ' + clock.stamp(previous.at)}
            onClick={() => choose(previous)}
          >
            <span className="bo-line">
              <History size={15} />
              Previous spawn
            </span>
            <span className="bo-line bo-grow">
              <Faces event={previous} size={26} />
              <strong>{namesOf(previous)}</strong>
            </span>
            <time dateTime={new Date(previous.at).toISOString()}>
              {clock.time(previous.at)} · {age(previous.at, now)}
            </time>
            <ChevronRight size={15} />
          </Button>
        )}
      </div>
    </div>
  )
}

function SpawnDetails({ event, clock, now, close }: { event: Group; clock: Clock; now: number; close: () => void }) {
  const alerts = useBossAlerts()
  const at = event.at
  const tracked = event.items.some((row) => isEligible(row.name))
  return (
    <Modal
      title={namesOf(event)}
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      description={
        clock.stamp(at) +
        ' ' +
        clock.shortZone(at) +
        ' · ' +
        (at > now ? 'in ' + countdown(at - now) : 'Scheduled ' + compactDuration(now - at) + ' ago')
      }
    >
      <div className="stack bo-details">
        {event.items.map(({ name }) => (
          <div className="bo-detail-item" key={name}>
            <BossFace name={name} size={52} />
            <div className="bo-grow">
              <strong>{name}</strong>
              <BossPlace name={name} />
              {isEligible(name) && <small>May appear as {variants[name]}.</small>}
            </div>
            <Switch
              aria-label={'All ' + name + ' spawn alerts'}
              checked={alerts.enabled(name)}
              onChange={() => alerts.toggle(name)}
            />
          </div>
        ))}
        <p className="muted bo-note">
          Switch on a boss to get alerts for all its scheduled appearances while this site stays open.
        </p>
        <div className="bo-between">
          {tracked ? (
            <Button asChild size="sm">
              <Link to="/greater-world-bosses">View sightings</Link>
            </Button>
          ) : (
            <Source url={wiki(83)}>World boss guide</Source>
          )}
          <Button size="sm" onClick={() => downloadCalendar(event.items, clock.region)}>
            <Download size={15} />
            Calendar file
          </Button>
        </div>
      </div>
    </Modal>
  )
}

function WeekView({
  clock,
  now,
  next,
  choose,
}: {
  clock: Clock
  now: number
  next: number
  choose: (group: Group) => void
}) {
  const { zone, region } = clock
  const { settings } = useAlarmSettings()
  const [offset, setOffset] = useState(0)
  const [phoneDay, setPhoneDay] = useState<number | null>(null)
  const [mode, setMode] = useSaved('boss:weekly-view', 'names')
  const [filter, setFilter] = useState('all')
  const [exporting, setExporting] = useState(false)
  const today = dateKey(now, zone)
  const monday = today - weekday(today) * day + offset * 7 * day
  const activeDay = phoneDay ?? weekday(today)
  const todayIndex = offset === 0 ? weekday(today) : -1
  const upcomingOnly = filter === 'alerts'
  const { days, events, rows } = useMemo(() => {
    const days = weekdays.map((label, i) => ({ label, key: monday + i * day, slots: [] as Group[] }))
    const all = bossSpawns(region, wallInstant(monday, zone), wallInstant(monday + 7 * day, zone))
    const events = groupSpawns(all).filter(
      (group) =>
        filter === 'all' ||
        group.items.some((row) => (upcomingOnly ? settings.selected.includes(row.name) : row.name === filter)),
    )
    const times = new Map<number, { at: number; cells: Group[][] }>()
    for (const event of events) {
      const wall = event.at + utcOffset(zone, event.at)
      const idx = Math.floor((wall - monday) / day)
      const time = wall % day
      const slot = times.get(time) ?? { at: event.at, cells: weekdays.map((): Group[] => []) }
      slot.cells[idx].push(event)
      days[idx].slots.push(event)
      times.set(time, slot)
    }
    const rows = [...times].sort(([a], [b]) => a - b).map(([, row]) => row)
    return { days, events, rows }
  }, [monday, zone, region, filter, settings.selected, upcomingOnly])

  const match = events.find((group) => group.at > now)?.at
  const nextAt = filter === 'all' ? next : offset === 0 ? match : undefined
  const changeWeek = (n: number) => {
    setOffset(n)
    if (!n) setPhoneDay(null)
  }
  const cell = (group: Group, mobile: boolean) => {
    const label = namesOf(group)
    return (
      <Button
        key={group.at}
        variant="ghost"
        title={clock.stamp(group.at) + ' · ' + label}
        aria-label={clock.stamp(group.at) + ' · ' + label + (group.at === nextAt ? ' · Next spawn' : '')}
        className={clsx(
          'bo-spawn-cell',
          group.at < now && 'bo-past',
          group.at === nextAt && 'bo-next-cell',
          !mobile && mode === 'icons' && 'bo-icons',
        )}
        onClick={() => choose(group)}
      >
        {mobile && <time>{clock.time(group.at)}</time>}
        {mode === 'icons' && !mobile ? (
          <Faces event={group} />
        ) : (
          <span className="bo-cell-names">
            {group.items.map(({ name }) => (
              <span
                key={name}
                className={clsx(
                  filter !== 'all' &&
                    (upcomingOnly ? !settings.selected.includes(name) : name !== filter) &&
                    'bo-faded',
                )}
              >
                <BossFace name={name} size={mobile ? 24 : 21} />
                {name}
              </span>
            ))}
          </span>
        )}
        {mobile && <ChevronRight size={16} className="bo-to-end" />}
      </Button>
    )
  }

  return (
    <section className="panel bo-block bo-week">
      <div className="bo-between bo-week-head">
        <h2 className="bo-line">
          <CalendarDays size={19} />
          Weekly schedule
        </h2>
        <div className="bo-week-tools">
          <Select
            value={filter}
            onChange={setFilter}
            aria-label="Filter scheduled bosses"
            options={[
              { label: 'All bosses', value: 'all' },
              { label: 'Alert selection', value: 'alerts' },
              ...bossNames.map((name) => ({ label: name, value: name })),
            ]}
          />
          <Button onClick={() => setExporting(true)}>
            <Download size={15} />
            Export calendar
          </Button>
          <Tabs
            className="bo-segment bo-desktop"
            aria-label="Schedule display"
            value={mode}
            onChange={setMode}
            options={[
              { label: 'Names', value: 'names' },
              { label: 'Icons', value: 'icons' },
            ]}
          />
        </div>
      </div>
      {exporting && (
        <CalendarExport
          clock={clock}
          monday={monday}
          now={now}
          shownWeek={offset !== 0}
          filter={filter}
          close={() => setExporting(false)}
        />
      )}
      <div className="bo-week-nav">
        <div className="bo-date-nav">
          <Button size="icon" variant="ghost" aria-label="Previous week" onClick={() => changeWeek(offset - 1)}>
            <ChevronLeft size={17} />
          </Button>
          <strong>
            {shortDate.format(monday)} – {shortDate.format(monday + 6 * day)}
          </strong>
          <Button size="icon" variant="ghost" aria-label="Next week" onClick={() => changeWeek(offset + 1)}>
            <ChevronRight size={17} />
          </Button>
        </div>
        <Button variant="ghost" className="bo-link" size="sm" onClick={() => changeWeek(0)}>
          Today
        </Button>
        <span className="bo-to-end bo-zone">{zone.replaceAll('_', ' ')}</span>
      </div>
      {!events.length ? (
        <Empty
          title="No matching spawns"
          description={
            upcomingOnly ? 'Select a boss in your alert settings or show the full timetable.' : 'Try another filter.'
          }
        >
          <Button onClick={() => setFilter('all')}>Show all bosses</Button>
        </Empty>
      ) : (
        <>
          <div className="table-scroll bo-desktop">
            <table className="bo-week-table">
              <caption className="sr-only">
                Scheduled {region} world bosses in {zone}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  {days.map(({ label, key }, i) => (
                    <th key={label} scope="col" className={clsx(i === todayIndex && 'bo-today-col')}>
                      <span>{label.slice(0, 3)}</span> {new Date(key).getUTCDate()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.at}>
                    <th scope="row">{clock.time(row.at)}</th>
                    {row.cells.map((list, i) => (
                      <td key={i} className={clsx(i === todayIndex && 'bo-today-col')}>
                        {list.map((event) => cell(event, false))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bo-mobile">
            <Tabs
              className="bo-mobile-days"
              aria-label="Schedule day"
              value={String(activeDay)}
              onChange={(value) => setPhoneDay(Number(value))}
              options={days.map(({ label, key }, i) => ({
                label: (
                  <>
                    <span>{label.slice(0, 2)}</span>
                    <b>{new Date(key).getUTCDate()}</b>
                  </>
                ),
                value: String(i),
              }))}
            />
            <div className="bo-mobile-list">
              {days[activeDay].slots.length ? (
                days[activeDay].slots.map((group) => cell(group, true))
              ) : (
                <Empty title="No matches this day" description="Select another day to check its spawns." />
              )}
            </div>
          </div>
        </>
      )}
      <div className="bo-between bo-week-foot">
        <span>Schedules may change during maintenance and daylight-saving transitions.</span>
        <Source url={calendarFor(region).source}>Pearl Abyss schedule</Source>
      </div>
    </section>
  )
}

// The timetable and alert controls can skip the countdown's per-second updates.
const WeeklySchedule = memo(WeekView)
const Preferences = memo(AlarmPanel)

export default function BossTimer() {
  const now = useNow()
  const clock = useClock()
  const game = gameClock(now)
  const [chosen, setChosen] = useState<Group | null>(null)
  const [edit, setEdit] = useState<CustomTimer | null>(null)
  const block = Math.floor(now / minute)
  const groups = useMemo(() => {
    const start = block * minute
    return groupSpawns(bossSpawns(clock.region, start + 1, start + 2 * day)).slice(0, 3)
  }, [clock.region, block])
  const createTimer = useCallback(() => setEdit(newTimer(clock.zone)), [clock.zone])
  const server = useMemo(
    () =>
      new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: calendarFor(clock.region).resetZone,
        timeZoneName: 'short',
      }).format(block * minute),
    [block, clock.region],
  )
  return (
    <>
      <PageTitle
        title="Boss Timer"
        description={
          <div className="bo-clock-line">
            <span>{regionNames[clock.region]} · PC</span>
            <span>
              <Clock3 size={15} />
              Server {server}
            </span>
            <span title="Estimated game time">
              {game.night ? <Moon size={15} /> : <Sun size={15} />}In game {game.time} · {game.night ? 'Day' : 'Night'}{' '}
              in {compactDuration(game.next - now)}
            </span>
          </div>
        }
        actions={<ClockControls clock={clock} />}
      />
      <div className="stack">
        <div className="bo-schedule-head">
          <NextSpawns groups={groups} clock={clock} now={now} choose={setChosen} />
          <Preferences onCustom={createTimer} />
        </div>
        <BossHealth clock={clock} now={now} next={groups[0].items[0]} />
        <CustomTimers now={now} clock={clock} edit={setEdit} />
        <WeeklySchedule clock={clock} now={block * minute + 1} next={groups[0].at} choose={setChosen} />
        <FieldReports clock={clock} now={now} />
        <div className="bo-timer-links">
          <Link to="/greater-world-bosses">
            <Swords size={15} />
            Greater boss reports
          </Link>
          <Link to="/golden-pig-cave-tracker">Golden Pig Cave</Link>
          <Link to="/server-buffs">Server buffs</Link>
          <Link to="/checklist">Checklist</Link>
        </div>
      </div>
      {chosen && <SpawnDetails event={chosen} clock={clock} now={now} close={() => setChosen(null)} />}
      {edit && <TimerEditor timer={edit} clock={clock} close={() => setEdit(null)} />}
    </>
  )
}
