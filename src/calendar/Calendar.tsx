import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronsUp, Moon, Sun } from 'lucide-react';
import { BossPortrait } from '../components/BossPortrait';
import type { ToolProps } from '../lib/tools';
import { useChecklist, type Checklist } from './checklist';
import { countdown, gameClock, timeLeft, upcomingBosses } from './schedule';
import { LogAction, progress, Tasks } from './Tasks';
import { timetables } from './timetables';
import './calendar.css';

const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

function Agenda({ region, params, now, checklist }: ToolProps & { now: number; checklist: Checklist }) {
  const { zone, coverage } = timetables[region];
  const [timeZone, setTimeZone] = useState(localZone);
  const [dayFilter, setDayFilter] = useState('');
  const [filter, setFilter] = useState(params.get('boss') ?? '');
  const [expanded, setExpanded] = useState(false);
  const start = useRef<HTMLElement>(null);
  const week = upcomingBosses(region, now, Infinity);
  const names = [...new Set(week.flatMap(event => event.names))].sort();
  const selected = names.includes(filter) ? filter : '';
  const matches = week.filter(event => !selected || event.names.includes(selected));

  const { date, time, weekday, number } = useMemo(() => ({
    date: new Intl.DateTimeFormat('en-GB', { weekday: 'short', month: 'short', day: 'numeric', timeZone }),
    time: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone }),
    weekday: new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone }),
    number: new Intl.DateTimeFormat('en-GB', { day: 'numeric', timeZone }),
  }), [timeZone]);
  const days = new Map(matches.map(event => [date.format(event.at), event.at]));
  const activeDay = days.has(dayFilter) ? dayFilter : '';
  const events = activeDay ? matches.filter(event => date.format(event.at) === activeDay) : matches;
  const first = events[0];
  const clock = gameClock(now);
  const Light = clock.night ? Moon : Sun;
  const claims = checklist.tasks.filter(t => t.boss);
  const linked = claims.find(t => first.names.includes(t.boss!));
  const { left } = progress(claims);

  function jump(name = '') {
    setFilter(name);
    setDayFilter('');
    start.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  return <div className="cc-agenda">
    <section className="cc-feature panel" ref={start} tabIndex={-1} aria-label="Next spawn">
      <div className="cc-faces">
        {first.names.map(name => <span key={name}><BossPortrait name={name} size="100%" large/></span>)}
      </div>
      <div className="cc-who">
        <h2>{first.names.join(' & ')}</h2>
        <time dateTime={new Date(first.at).toISOString()}>{date.format(first.at)} at {time.format(first.at)} / {timeZone}</time>
      </div>
      <div className="cc-arrival">
        <span className="note">{activeDay ? 'First slot in' : 'Next spawn in'}</span>
        <strong>{countdown(first.at - now)}</strong>
      </div>
    </section>
    <div className="cc-game-time">
      <div className="row"><Light size={18} className="gold"/><strong>{clock.time} in game</strong></div>
      <span className="note">{clock.night ? 'Day' : 'Night'} in {countdown(clock.changeAt - now)}</span>
    </div>

    <aside className="cc-claims">
      {claims.length > 0 && <button className="cc-expand between" aria-expanded={expanded}
        aria-controls="cc-rewards" onClick={() => setExpanded(!expanded)}>
          <span>{linked ? linked.label + ' claims' : 'Weekly boss claims'}</span>
          <span className="row">{linked && first.at >= linked.resetAt ? 'After reset' :
            (linked ? linked.target - linked.count : left) + ' left'} <ChevronDown size={16}/></span>
      </button>}
      <div className="panel" id="cc-rewards" data-expanded={expanded || !claims.length}>
        <div className="between">
          {claims.length > 0 && <h2>Weekly claims</h2>}
          <a className="cc-link" href="#/weekly">Weeklies <ArrowUpRight size={16}/></a>
        </div>
        {claims.length > 0 && <>
          <div className="note cc-claims-info">Log collected rewards / Thu 00:00 UTC reset</div>
          {claims.map(task => <div className="cc-activity" key={task.id} data-done={task.done}>
            <button type="button" onClick={() => jump(task.boss)} aria-label={'Show ' + task.label + ' spawns'}>
              <BossPortrait name={task.label} size={32}/>
              <strong>{task.label}</strong>
            </button>
            <LogAction task={task} checklist={checklist}/>
          </div>)}
        </>}
      </div>
      <p className="note cc-coverage">
        {coverage && <strong className="gold">{coverage} </strong>}
        Standard schedule / 19 Dec 2026. Events and maintenance can shift spawns.
      </p>
    </aside>

    <section className="cc-board" aria-label="Seven-day schedule">
      <div className="cc-filters">
        <select aria-label="Boss" value={selected} onChange={e => { setFilter(e.target.value); setDayFilter(''); }}>
          <option value="">All bosses</option>
          {names.map(name => <option key={name}>{name}</option>)}
        </select>
        <select aria-label="Show times in" value={timeZone} onChange={e => { setTimeZone(e.target.value); setDayFilter(''); }}>
          <option value={localZone}>Local time</option>
          {zone !== localZone && <option value={zone}>Server time</option>}
          {localZone !== 'UTC' && <option value="UTC">UTC</option>}
        </select>
        <button className="btn" onClick={() => jump()}><ChevronsUp size={16}/>Next</button>
      </div>
      <div className="cc-days" role="group" aria-label="Day">
        <button aria-pressed={!activeDay} onClick={() => setDayFilter('')}>All</button>
        {[...days].map(([day, at]) => <button key={day} aria-label={day} aria-pressed={day === activeDay}
          onClick={() => setDayFilter(day)}>
          <span>{weekday.format(at)}</span>{' '}{number.format(at)}
        </button>)}
      </div>
      {events.map(({ names, at }, index) => {
        const day = date.format(at);
        const claim = claims.find(t => names.includes(t.boss!));
        return <div key={at}>
          {(!index || day !== date.format(events[index - 1].at)) && <h3 className="cc-agenda-day">{day}</h3>}
          <div className="cc-spawn" data-next={!index}>
            <time dateTime={new Date(at).toISOString()}>{time.format(at)}</time>
            <div className="cc-pairs">
              {names.map(name => <button key={name} aria-label={'Filter by ' + name} onClick={() => jump(name)}>
                <BossPortrait name={name} size={34}/>{name}
              </button>)}
            </div>
            <div className="cc-slot-status">
              <span>{timeLeft(at - now)}</span>
              {claim && <a className="cc-link" href="#/weekly">
                {at >= claim.resetAt ? 'After reset' : claim.done ? 'Logged' : (claim.target - claim.count) + ' left'}
                <span className="sr-only"> / {claim.label} weekly claims</span>
                <ArrowUpRight size={14}/>
              </a>}
            </div>
          </div>
        </div>;
      })}
      <button className="btn cc-jump" onClick={() => jump()}><ChevronsUp size={16}/>Jump to next spawn</button>
    </section>
  </div>;
}

export default function Calendar(props: ToolProps) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  const checklist = useChecklist(props.region, now);
  return props.tool === 'bosses' ? <Agenda {...props} now={now} checklist={checklist}/>
    : <Tasks region={props.region} now={now} checklist={checklist} period={props.tool === 'weekly' ? 'weekly' : 'daily'}/>;
}
