import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Moon, Sun } from 'lucide-react';
import { BossPortrait } from '../components/BossPortrait';
import { Modal } from '../components/Controls';
import type { ToolProps } from '../lib/tools';
import { morningLightPatch } from './catalog';
import { useChecklist, type Checklist } from './checklist';
import {
  calendarClock, calendarWeek, countdown, day, gameClock, gift, holidaySource, timedEvents,
  holidayStart, timeLeft, upcomingBosses,
} from './schedule';
import { LogAction, progress, Tasks } from './Tasks';
import { timetables } from './timetables';
import './calendar.css';

const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const header = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long',
  month: 'long', year: 'numeric', day: 'numeric', timeZone: 'UTC' });
type Occurrence = { name: string; at: number };
const eventByName = new Map(timedEvents.map(e => [e.name, e]));

// Fit complete rows around the current slot, including the sticky header.
function alignSchedule(node: HTMLElement, week: boolean, toNext: boolean) {
  node.style.height = '';
  const rows = [...node.querySelectorAll<HTMLElement>(week ? 'tbody tr' : ':scope > div')];
  const target = (toNext ? node.querySelector<HTMLElement>('[data-next=true]') : null)
    ?? node.querySelector<HTMLElement>('[data-now=true]')
    ?? node.querySelector<HTMLElement>('[data-next=true]');
  const wanted = rows.findIndex(row => row.contains(target));
  const head = node.querySelector('thead')?.offsetHeight ?? 0;
  // On short phones two preceding rows could push the requested slot
  // below the fold. Fit those rows only on taller calendars.
  let start = Math.max(0, wanted - (week && node.clientHeight >= 380 ? 2 : 0));
  let end = start;
  let height = head;
  while (end < rows.length && (height + rows[end].offsetHeight <= node.clientHeight || end === start)) {
    height += rows[end++].offsetHeight;
  }
  while (start && height + rows[start - 1].offsetHeight <= node.clientHeight) {
    height += rows[--start].offsetHeight;
  }
  node.style.height = height + 'px';
  node.scrollTop = (rows[start]?.offsetTop ?? head) - head;
  const timeWidth = node.querySelector('th')?.offsetWidth ?? 0;
  const width = target?.getBoundingClientRect().width ?? 0;
  const visibleDays = width ? Math.round((node.clientWidth - timeWidth) / width) : 0;
  node.scrollLeft = target && week
    ? target.offsetLeft - timeWidth - Math.floor((visibleDays - 1) / 2) * width : 0;
}

const tokenBosses = ['Golden Pig King', 'Sangoon', 'Uturi', 'Bulgasal'];

function matchesClaim(id: string, name: string) {
  return ['embers', 'crystals'].includes(id) ? tokenBosses.includes(name) :
    id === 'garmoth' ? name === 'Garmoth' : id === 'rawr' ? name === 'Rawr-Rawr' : id === 'cake' && name === gift;
}

function HolidayNote() {
  return <p className="note">
    <a className="text-link" href={holidaySource} target="_blank" rel="noreferrer">Holiday Gift Box</a> in Velia
    runs between the 17 and 31 Dec maintenance windows. Boundary slots are estimates. Cake quest ends 30 Dec at 23:59 UTC.
  </p>;
}

function Agenda({ region, params, now, checklist }: ToolProps & { now: number; checklist: Checklist }) {
  const { zone, coverage } = timetables[region];
  const previous = history.state?.schedule;
  const [timeZone, setTimeZone] = useState<string>(previous?.server ? zone :
    previous?.timeZone === 'UTC' ? 'UTC' : localZone);
  const [picked, pick] = useState<number | undefined>(previous?.picked);
  const [filter, setFilter] = useState<string>(previous?.filter ?? params.get('boss') ?? '');
  const [week, setWeek] = useState<boolean>(() => previous?.week ?? matchMedia('(min-width: 820px)').matches);
  const [requested, open] = useState<Occurrence>();
  const detail = requested && now < (eventByName.get(requested.name)?.end ?? Infinity) ? requested : undefined;
  const [reveal, setReveal] = useState({ next: false });
  useEffect(() => {
    history.replaceState({ ...history.state, schedule: { timeZone, server: timeZone === zone && zone !== localZone, picked, filter, week } }, '');
  }, [timeZone, picked, filter, week, zone]);
  const rail = useRef<HTMLDivElement>(null);
  const bossSelect = useRef<HTMLSelectElement>(null);
  const clock = useMemo(() => calendarClock(timeZone), [timeZone]);
  const today = clock.dateKey(now);
  const active = picked ?? today;
  const { dates, slots } = useMemo(() => calendarWeek(region, active, clock), [region, active, clock]);
  const upcoming = upcomingBosses(region, now, Infinity);
  const visible = slots.map(e => ({ ...e, names: e.names.filter(name =>
    now < (eventByName.get(name)?.end ?? Infinity)) })).filter(e => e.names.length);
  const names = [...new Set([...upcoming, ...visible].flatMap(event => event.names))].sort();
  const selected = names.includes(filter) ? filter : '';
  const shown = visible.filter(e => !selected || e.names.includes(selected));
  const next = upcoming.find(e => !selected || e.names.includes(selected));
  const atNow = clock.time.format(now);
  const times = [...new Set([...shown.map(e => e.time), ...dates.includes(today) ? [atNow] : []])].sort();
  const daily = shown.filter(e => e.date === active);
  const game = gameClock(now);
  const Light = game.night ? Moon : Sun;
  const claims = checklist.tasks.filter(t => t.boss || ['embers', 'crystals'].includes(t.id));
  const hasEvent = names.includes(gift) && now >= holidayStart;
  const full = (at: number) => clock.exact.format(at);
  const visibleDate = week ? dates[0] : active;
  const pinned = week ? dates.includes(today) : active === today;

  useLayoutEffect(() => {
    const node = rail.current;
    if (!node) return;
    const align = () => alignSchedule(node, week, reveal.next);
    align();
    window.addEventListener('resize', align);
    return () => window.removeEventListener('resize', align);
  }, [week, visibleDate, timeZone, selected, reveal, pinned]);

  function jumpTo(date?: number) {
    pick(date === today ? undefined : date);
    setReveal({ next: date !== undefined });
  }
  function changeBoss(name: string) {
    setFilter(name);
    const first = upcoming.find(e => e.names.includes(name));
    if (first) jumpTo(clock.dateKey(first.at));
  }

  function buttons({ names, at }: typeof slots[number]) {
    return names.filter(name => !selected || name === selected).map(name =>
      <button key={name} data-event={eventByName.has(name)} onClick={() => open({ name, at })}
        aria-label={(eventByName.has(name) ? 'Event ' : '') + name + ', ' + full(at)} title={name + ' / ' + full(at)}>
        <BossPortrait name={name} size={week ? 23 : 34}/>
        <span>{!week && eventByName.has(name) && <b>Event </b>}{name}</span>
      </button>);
  }

  return <div className="cc-agenda">
    {next ? <section className="cc-feature panel" aria-label="Next spawn">
      <div className="cc-faces">
        {next.names.map(name => <span key={name}><BossPortrait name={name} size="100%" large/></span>)}
      </div>
      <div className="cc-who">
        <h2>{next.names.join(' & ')}</h2>
        <time dateTime={new Date(next.at).toISOString()}>{clock.date.format(next.at)} at {clock.time.format(next.at)} / {timeZone}</time>
      </div>
      <div className="cc-arrival">
        <span className="note">{next.names.some(n => eventByName.has(n)) ? 'Event in' : 'Next spawn in'}</span>
        <strong>{countdown(next.at - now)}</strong>
      </div>
      <div className="cc-game-time">
        <div className="row"><Light size={18} className="gold"/><strong>{game.time} in game</strong></div>
        <span className="note">{game.night ? 'Day' : 'Night'} in {countdown(game.changeAt - now)}</span>
      </div>
    </section> : <p className="panel">No further {selected} spawns. <button className="text-link"
      onClick={() => changeBoss('')}>Show all bosses</button></p>}
    {coverage && <p className="note">{coverage}</p>}
    <section className="cc-board" aria-label="Seven-day schedule">
      <div className="cc-filters">
        <div className="switcher" role="group" aria-label="Schedule view">
          <button aria-pressed={week} onClick={() => setWeek(true)}>Week</button>
          <button aria-pressed={!week} onClick={() => { setWeek(false); }}>Day</button>
        </div>
        <select ref={bossSelect} aria-label="Boss" value={selected} onChange={e => changeBoss(e.target.value)}>
          <option value="">All bosses</option>
          {names.map(name => <option key={name} value={name}>{name === gift ? 'Gift Box' : name}</option>)}
        </select>
        <select aria-label="Show times in" value={timeZone} onChange={e => { setTimeZone(e.target.value); jumpTo(); }}>
          <option value={localZone}>Local time</option>
          {zone !== localZone && <option value={zone}>Server time</option>}
          {localZone !== 'UTC' && <option value="UTC">UTC</option>}
        </select>
        <div className="cc-paging">
          <button className="icon-btn" aria-label="Previous week" onClick={() => pick(active - 7 * day)}><ChevronLeft size={18}/></button>
          <strong aria-live="polite">{shortDate.format(dates[0])} - {shortDate.format(dates[6])}</strong>
          <button className="icon-btn" aria-label="Next week" onClick={() => pick(active + 7 * day)}><ChevronRight size={18}/></button>
          <button className="btn" onClick={() => jumpTo()}>Today</button>
          <button className="btn" disabled={!next} onClick={() => next && jumpTo(clock.dateKey(next.at))}>Next<span> spawn</span></button>
        </div>
      </div>
      {week ? <div ref={rail} className="cc-rail" tabIndex={0} role="region" aria-label={'Weekly calendar in ' + timeZone}>
        <table className="cc-week">
          <thead><tr><th scope="col">Time</th>
            {dates.map(date => <th scope="col" key={date} data-today={date === today}>
              <button aria-current={date === today ? 'date' : undefined} onClick={() => { pick(date === today ? undefined : date); setWeek(false); }} title={'Show ' + fullDate.format(date)}>
                {header.format(date)} <strong>{shortDate.format(date)}</strong>
              </button>
            </th>)}
          </tr></thead>
          <tbody>{times.map(time => <tr key={time}>
            <th scope="row" data-live={time === atNow && dates.includes(today)}>{time}</th>
            {dates.map(date => {
              const events = shown.filter(e => date === e.date && time === e.time);
              const live = date === today && time === atNow;
              const upcoming = events.some(e => e.at === next?.at);
              return <td key={date} data-today={date === today} data-now={live} data-next={upcoming}>
                {live && <strong>Now</strong>}
                {upcoming && <strong>Next</strong>}
                {events.map(e => <div key={e.at} data-past={e.at <= now}>{buttons(e)}</div>)}
              </td>;
            })}
          </tr>)}</tbody>
        </table>
      </div> : <>
        <div className="cc-days" role="group" aria-label="Day">
          {dates.map(date => <button key={date} title={fullDate.format(date)} aria-current={date === today ? 'date' : undefined}
            aria-pressed={date === active} onClick={() => pick(date === today ? undefined : date)}>
            <span>{header.format(date)}</span>{' '}{new Date(date).getUTCDate()}
          </button>)}
        </div>
        <div className="cc-day" ref={rail} role="region" aria-label={fullDate.format(active)} tabIndex={0}>
          {[...daily, ...active === today ? [{ at: now, time: atNow, date: today, names: [] }] : []]
            .sort((a, b) => a.at - b.at).map(event => !event.names.length ?
              <div key="now" className="cc-live" data-now="true">Now {atNow}</div> :
              <div className="cc-spawn" key={event.at} data-next={event.at === next?.at} data-past={event.at <= now}>
                <time dateTime={new Date(event.at).toISOString()}>{event.time}</time>
                <div className="cc-pairs">{buttons(event)}</div>
                <span className="cc-slot-status">{event.at <= now ? 'Past' :
                  <>{event.at === next?.at && <strong>Next</strong>}{timeLeft(event.at - now)}</>}</span>
              </div>)}
        </div>
      </>}
      {!(week ? shown : daily).length && <p className="panel">No matching spawns.
        {' '}<button className="text-link" onClick={() => changeBoss('')}>Show all bosses</button></p>}
    </section>
    {hasEvent && <div className="between"><HolidayNote/>
      <a className="cc-link" href="#/tasks?period=events">Event tasks <ArrowUpRight size={16}/></a>
    </div>}
    <aside className="panel">
      <div className="between">
        <h2>Weekly claims {claims.length > 0 && <span className="note"> / {progress(claims).left} left</span>}</h2>
        <a className="cc-link" href="#/weekly">Weeklies <ArrowUpRight size={16}/></a>
      </div>
      {claims.map(task => <div className="cc-activity" key={task.id}>
        <div><div><strong>{task.label}</strong>
          <span className="cc-hint">{task.info?.hint}</span></div></div><LogAction task={task} checklist={checklist}/>
      </div>)}
      {!claims.length && <p className="note">Choose boss rewards to track in Weeklies.</p>}
    </aside>
    <p className="note">Standard schedule / 19 Dec 2026. Events and maintenance can shift spawns. Times in {timeZone}.</p>
    {detail && <Modal title={detail.name} close={() => open(undefined)}>
      <div className="row"><BossPortrait name={detail.name} size={64} large/>
        <div><strong>{full(detail.at)}</strong>
          <p className="note">{timeZone}</p>
          {zone !== timeZone && <p className="note">{calendarClock(zone).exact.format(detail.at)} / {zone}</p>}
        </div>
      </div>
      {detail.name === gift && <HolidayNote/>}
      {tokenBosses.includes(detail.name) && <p className="note">
        <a className="text-link" href={morningLightPatch} target="_blank" rel="noreferrer">Dark Bonghwang</a> may
        replace {detail.name} at this time and location. Morning Light Boss Tokens are shared. Log trades made in Manage Currency.
      </p>}
      {checklist.available.filter(t => matchesClaim(t.id, detail.name)).map(t =>
        <div className="cc-activity" key={t.id}>
          <div><div><strong>{t.label}</strong>
            <span className="cc-hint">{t.info?.hint}</span></div></div>
          {t.info?.event && detail.at >= t.info.event.end ? <span>Quest ended</span>
            : detail.at >= t.resetAt ? <span>After reset</span>
            : detail.at < t.resetAt - day * 7 ? <span>Past week</span>
            : t.hidden ? <button className="btn" onClick={() => checklist.hide(t.id, false)}>Track</button>
            : <LogAction task={t} checklist={checklist}/>}
        </div>)}
      <div className="between">
        <button className="btn" onClick={() => {
          changeBoss(selected ? '' : detail.name);
          open(undefined);
          bossSelect.current?.focus();
        }}>{selected ? 'Show all bosses' : 'Only ' + detail.name}</button>
        <a className="cc-link" href={detail.name === gift ? '#/tasks?period=events' : '#/weekly'}>
          {detail.name === gift ? 'Event tasks' : 'Weeklies'} <ArrowUpRight size={16}/>
        </a>
      </div>
    </Modal>}
  </div>;
}

export default function Calendar(props: ToolProps) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  const checklist = useChecklist(props.region, now, props.tool === 'tasks');
  return props.tool === 'bosses' ? <Agenda {...props} now={now} checklist={checklist}/>
    : <Tasks region={props.region} now={now} checklist={checklist} initial={props.params.get('period')} queryParam={props.params.get('q')}/>;
}
