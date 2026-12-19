import { useEffect, useState } from 'react';
import { ArrowRight, BookmarkCheck, Check, ChevronRight, Minus, Moon, NotebookPen, Pencil, Plus, RotateCcw, Sun } from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import { eventBoard } from '../../shared/events';
import { useChecklist, type TaskStatus } from '../calendar/checklist';
import { TaskArt } from '../calendar/TaskArt';
import { countdown, gameClock, nextReset, upcomingBosses } from '../calendar/schedule';
import { timetables } from '../calendar/timetables';
import { EventArt } from '../events/EventArt';
import { deadline } from '../events/catalog';
import { useEvents } from '../events/useEvents';
import { useGrind } from '../grind/summary';
import { summarize } from '../grind/model';
import { incomplete, shortSilver } from '../grind/receipt';
import { grindDuration } from '../grind/grindDuration';
import { SPOTS, filterSpots } from '../grind/spots';
import { benchmark, drops } from '../grind/rates';
import { LootIcon } from '../grind/LootIcon';
import { initial, totals } from '../gear/model';
import { validPlans } from '../gear/validation';
import { useStored } from '../lib/storage';
import { atTarget, useWatchlist } from '../market/watch';
import { formatRelativeTime, formatSilver } from '../lib/format';
import { toolById } from '../lib/tools';
import type { Profile } from '../lib/profile';
import { BossPortrait } from './BossPortrait';
import { ItemIcon } from './ItemIcon';
import { ToolArt } from './ToolArt';
import './today.css';

const day = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const zone = clock.resolvedOptions().timeZone;
const briefDate = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
function spawnTime(at: number, now: number) {
  return (day.format(at) === day.format(now) ? 'Today' : briefDate.format(at)) + ' ' + clock.format(at);
}

type Live = { region: RegionCode; now: number };
type HomeProps = { profile: Profile; edit: () => void };
type Spawn = ReturnType<typeof upcomingBosses>[number];

function Following({ spawn, now }: { spawn: Spawn; now: number }) {
  return <a className="today-follow" href="#/bosses">
    <span className="today-portraits">{spawn.names.map(name => <BossPortrait key={name} name={name} size={34}/>)}</span>
    <strong>{spawn.names.join(' & ')}</strong>
    <time dateTime={new Date(spawn.at).toISOString()}>
      {spawnTime(spawn.at, now)}
    </time>
  </a>;
}

function Encounter({ region, now }: Live) {
  const [next, ...later] = upcomingBosses(region, now, 3);
  if (!next) return <a className="text-link" href="#/bosses">Check the regional schedule</a>;
  return <div className="today-encounter">
    <a className="today-clock" href="#/bosses">
      <div className="today-cast" aria-hidden="true">
        {next.names.map(name => <BossPortrait key={name} name={name} size="100%" large/>)}
      </div>
      <h2>{next.names.join(' & ')}</h2>
      <span className="count-line"><strong>{countdown(next.at - now)}</strong></span>
      <span className="world-time">Spawns {clock.format(next.at)} local <ChevronRight size={15}/></span>
    </a>
    <section className="today-following">
      <header>
        <h2><a href="#/bosses">World bosses <ChevronRight size={15}/></a></h2>
        <span>{timetables[region].coverage && 'Partial · '}{zone.replaceAll('_', ' ')}</span>
      </header>
      {later.map(spawn =>
        <Following key={spawn.at} spawn={spawn} now={now}/>)}
    </section>
  </div>;
}

function QuickLinks({ profile: { pins }, edit }: HomeProps) {
  const ids = [...new Set(['grind', ...pins, 'outfits'])];
  return <nav aria-label="Quick access" className="today-tools">
    <div>{ids.map(id => <a key={id} href={'#/' + id}>
      <ToolArt id={id} className="tool-art"/>
      <span>{id === 'grind' ? 'Log run' : id === 'market' ? 'Market' : id === 'enhance' ? 'Enhance' : toolById.get(id)?.label}</span>
    </a>)}</div>
    <button className="icon-btn" type="button" onClick={edit} aria-label="Edit favorites" title="Edit favorites"><Pencil size={15}/></button>
  </nav>;
}

function total(tasks: TaskStatus[]) {
  return tasks.reduce((sum, t) => ({ done: sum.done + t.count, max: sum.max + t.target }), { done: 0, max: 0 });
}

function ResetList({ region, now }: Live) {
  const { tasks, adjust, toggle } = useChecklist(region, now);
  const [period, setPeriod] = useState<'weekly' | 'daily'>('weekly');
  const current = tasks.filter(t => t.period === period);
  const stats = total(current);
  const target = period === 'weekly' ? 'weekly' : 'tasks?period=daily';
  const reset = Math.min(...current.map(t => t.resetAt));
  const order = [...current].sort((a,b) => a.resetAt - b.resetAt);
  return <section className="today-reset">
    <header>
      <div className="today-period" role="group" aria-label="Reset period">
        {(['weekly', 'daily'] as const).map(p => {
          const values = total(tasks.filter(t => t.period === p));
          return <button type="button" key={p} aria-pressed={p === period} onClick={() => setPeriod(p)}>
            {p === 'weekly' ? 'Weeklies' : 'Dailies'} <span>{values.done}/{values.max}</span>
          </button>;
        })}
      </div>
      <a href={'#/' + target} className="today-more" aria-label={'All ' + period + ' tasks'}>All <ChevronRight size={16}/></a>
    </header>
    {stats.max ? <>
      <div className="today-progress">
        <progress value={stats.done} max={stats.max} aria-label={period + ' progress'}/>
        <span>{stats.done === stats.max ? 'All done' : stats.max - stats.done + ' left'}</span>
      </div>
      <div className="today-track">
        {order.slice(0, 5).map(t => <div key={t.id} className={'today-task' + (t.done ? ' completed' : '')}>
          <TaskArt task={t} size={30}/>
          <span>{t.label}
            {t.target > 1 && <small>Resets {briefDate.format(t.resetAt)} {clock.format(t.resetAt)} local</small>}
          </span>
          {t.target === 1 ? <label>
            <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} aria-label={t.label}/>
            <span>{t.done && <Check size={16}/>}</span></label>
            : <div className="today-stepper">
              <button type="button" disabled={!t.count} onClick={() => adjust(t.id, -1)} aria-label={'Undo ' + t.label}><Minus size={15}/></button>
              <strong>{t.count}/{t.target}</strong>
              <button type="button" disabled={t.done} onClick={() => adjust(t.id, 1)} aria-label={'Log ' + t.label}><Plus size={15}/></button>
            </div>}
        </div>)}
      </div>
      <a className="today-all" href={'#/' + target}>
        {current.length > 5 ? 'Show all ' + current.length + ' activities' : 'Manage reminders'}
        <span>Next reset in {countdown(reset - now)}</span>
      </a>
    </> : <a href={'#/' + target} className="today-all">Choose {period} reminders <ArrowRight size={16}/></a>}
  </section>;
}

function Ending({ region, now }: Live) {
  const { enabled, list, saved, news } = useEvents(region, now);
  const active = list.filter(e => !saved.hidden.includes(e.id) && e.status !== 'ended');
  const tracked = active.filter(e => saved.tracked.includes(e.id));
  const upcoming = active.filter(e => !saved.tracked.includes(e.id));
  const rows = [...tracked.slice(0, 2), ...upcoming, ...tracked.slice(2)].slice(0, 4);
  return <section className="today-events">
    <header>
      <h2><a href="#/events">Events <ChevronRight size={16}/></a></h2>
      {!!active.length && <a className="today-more" href="#/events">{active.length} current</a>}
    </header>
    {rows.length ? <div>
      {rows.map(item =>
        <a key={item.id} href={'#/events?id=' + item.id} className="today-event">
          <EventArt item={item}/>
          <div>
            <strong>{saved.tracked.includes(item.id) && <BookmarkCheck aria-label="Tracked" size={16}/>}{item.title}</strong>
            <p>{item.reward}</p>
            <span>{deadline(item)}</span>
          </div>
        </a>)}
      {(!news || news.fallback) && <a className="note" href="#/events">Dated list · Check sources</a>}
    </div> : <div className="today-regional">
      <ToolArt id="events" className="tool-art"/>
      <p>{enabled ? 'No visible event deadlines.' : 'See the publisher’s event board for this server.'}</p>
      <a href={enabled ? '#/events' : eventBoard[region]} target={enabled ? undefined : '_blank'} rel="noreferrer" className="text-link">
        {enabled ? 'Manage events' : 'Regional events'}
      </a>
    </div>}
  </section>;
}

function Silver({ region, now }: Live) {
  const [plans] = useStored('gear.' + region, initial, validPlans);
  const { ap, aap, dp } = totals(plans.draft);
  const attack = Math.max(ap, aap);
  const geared = attack > 0 && dp > 0;
  const [profile] = useGrind(region);
  const grind = summarize(profile);
  const picks = geared
    ? filterSpots(SPOTS, '', '', attack, dp).filter(s => benchmark(s.id))
        .sort((a, b) => benchmark(b.id)!.silver - benchmark(a.id)!.silver).slice(0, 3)
    : SPOTS.filter(s => ['centaurus-herd', 'orc-camp-elvia', 'tungrad-ruins'].includes(s.id));
  const [watch] = useWatchlist(region);
  const link = geared ? '#/spots?ap=' + attack + '&dp=' + dp : '#/spots';
  return <div className="today-silver">
    {grind.hasDraft && <a className="today-goal" href="#/grind">
      <ToolArt id="grind" className="tool-art"/>
      <span>Draft · {grind.spot}<b>{grind.draftNeedsDuration ? 'Check duration' : grindDuration(grind.elapsedMs) + ' / Edit draft'}</b></span>
      <ChevronRight size={16}/>
    </a>}
    {grind.latest && <section>
      <header><h2><a href="#/grind">Your runs <ChevronRight size={16}/></a></h2>
        <span>{grind.sessions} saved</span>
      </header>
      <a className="today-stat" href="#/grind">
        <span>{grind.partial ? 'Partial net' : 'Net'} {shortSilver(grind.totalNet)}</span>
        <strong className={grind.totalNet < 0 ? 'negative' : 'positive'}>{shortSilver(grind.silverPerHour)}/h</strong>
      </a>
      <p className="note">Last run · {grind.latest.spot} · {grindDuration(grind.latest.durationMs)} · {shortSilver(grind.latest.net)} net</p>
      {grind.partial && <a className="note text-link" href="#/grind">{incomplete(...profile.history)} · Review history</a>}
    </section>}
    {grind.goal > 0 && <a href="#/grind" className="today-goal">
      <ToolArt id="tax" className="tool-art"/>
      <span>Silver goal{grind.partial && ' (partial)'} <b>{shortSilver(grind.saved)} / {shortSilver(grind.goal)}</b>
        <progress aria-label="Silver goal" max={grind.goal} value={Math.max(0, grind.saved)}/></span>
    </a>}
    <section>
      <header><h2><a href={link}>{geared ? 'For your gear' : 'Grind spots'} <ChevronRight size={16}/></a></h2>
        <span>Est. silver/h</span>
      </header>
      {picks.map(spot => {
        const estimate = benchmark(spot.id)!;
        return <a key={spot.id} className="today-spot" href={'#/spots?spot=' + spot.id}>
          {drops(spot.id)[0] && <LootIcon id={drops(spot.id)[0].id} size={34}/>}
          <div><strong>{spot.name}</strong><span>{spot.ap} AP · {spot.dp} DP</span></div>
          <div><strong className="gold" title={estimate.silver.toLocaleString() + ' silver per hour'}>{formatSilver(estimate.silver)}</strong><span>{estimate.source}</span></div>
        </a>;
      })}
      {!picks.length && <a href="#/gear" className="today-all">No estimate at {attack} AP / {dp} DP. Edit gear <ChevronRight size={15}/></a>}
      <div className="today-go">
        <a className="btn primary" href="#/grind"><NotebookPen size={15}/>{grind.hasDraft ? 'Edit draft' : 'Log session'}</a>
        <a href={link}>Compare spots <ArrowRight size={14}/></a>
      </div>
    </section>
    {!!watch.length && <section>
      <header><h2><a href="#/market">Watchlist <ChevronRight size={16}/></a></h2>
        <span>{watch.filter(atTarget).length} at target</span>
      </header>
      {[...watch].sort((a,b) => Number(atTarget(b)) - Number(atTarget(a))).slice(0, 4).map(w =>
        <a key={w.id + ':' + w.sid} className="today-spot" href={'#/market?id=' + w.id + '&sid=' + w.sid}>
          <ItemIcon id={w.id} size={32}/>
          <div><strong>{w.name}</strong><span>{formatRelativeTime(w.checkedAt / 1000, now / 1000)}</span></div>
          <strong className={atTarget(w) ? 'positive' : ''}>{atTarget(w) && <Check size={14}/>} {formatSilver(w.price)}</strong>
        </a>)}
    </section>}
    <form className="today-market" action={(data) => { location.hash = '/market?q=' + encodeURIComponent(String(data.get('item')).trim()); }}>
      <ToolArt id="market" className="tool-art"/>
      <input name="item" type="search" required aria-label="Find a market item" placeholder="Search Central Market" maxLength={70}/>
      <button className="btn" aria-label="Find item"><ArrowRight size={16}/></button>
    </form>
  </div>;
}

export default function Dashboard({ profile, edit }: HomeProps) {
  const { name, region } = profile;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const id = setInterval(refresh, 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const game = gameClock(now);
  const Phase = game.night ? Moon : Sun;
  return <div className="dashboard">
    <div className="today-head">
      <h1>Today{name.trim() && <span> · {name}</span>}</h1>
      <a href="#/bosses" aria-label={game.time + ' in game'}><Phase size={16}/>{game.time} <span>in game</span></a>
      <a href="#/tasks"><RotateCcw size={14}/>Daily reset <b>{countdown(nextReset('daily', now, region) - now)}</b></a>
    </div>
    <Encounter region={region} now={now}/>
    <QuickLinks profile={profile} edit={edit}/>
    <div className="today-desktop">
      <ResetList region={region} now={now}/>
      <Ending region={region} now={now}/>
      <Silver region={region} now={now}/>
    </div>
  </div>;
}

export function HeaderDate() {
  const [today, setToday] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setToday(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  return <span className="header-date">{day.format(today)}</span>;
}
