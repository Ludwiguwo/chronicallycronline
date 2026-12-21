import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, ExternalLink, Minus, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { eventDetail } from '../../shared/events';
import { boundary } from '../events/catalog';
import type { RegionCode } from '../../shared/types';
import { Modal } from '../components/Controls';
import { type Checklist, type TaskStatus, verifiedLimits } from './checklist';
import { resetOffset, timeLeft, upcomingBosses, type Period } from './schedule';
import { TaskArt } from './TaskArt';
import { isCustom, taskLimit, type Task } from './validation';

const nextSlot = new Intl.DateTimeFormat('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

export function progress(rows: TaskStatus[]) {
  const count = rows.reduce((total, task) => total + task.count, 0);
  const target = rows.reduce((total, task) => total + task.target, 0);
  return { count, target, left: target - count };
}

export function LogAction({ task, checklist }: { task: TaskStatus; checklist: Checklist }) {
  const { id, label, count, target, done } = task;
  if (target === 1) return <label className="cc-mark">
    <span>{done ? 'Done' : 'Mark'}</span>
    <input type="checkbox" checked={done} aria-label={label} onChange={() => checklist.toggle(id)}/>
  </label>;
  // Keep focus on the same action if a reset or edit makes it unavailable.
  return <div className="cc-step" role="group" aria-label={label}>
    <button className="icon-btn" aria-label={'Undo one ' + label} aria-disabled={!count}
      tabIndex={count ? 0 : -1} onClick={() => count && checklist.adjust(id, -1)}><Minus size={17}/></button>
    <span aria-live="polite">{count} / {target}</span>
    <button className="icon-btn" aria-label={'Log one ' + label} aria-disabled={done}
      tabIndex={done ? -1 : 0} onClick={() => !done && checklist.adjust(id, 1)}>{done ? <Check size={18}/> : <Plus size={18}/>}</button>
  </div>;
}

function NewTask({ checklist, period, close }: {
  checklist: Checklist; period: Period; close: (cadence?: Period) => void;
}) {
  const [label, setLabel] = useState('');
  const [repeat, setRepeat] = useState<string>(period);
  return <Modal title="Add personal task" close={close}>
    <form className="stack" onSubmit={e => {
      e.preventDefault();
      if (checklist.full || !label.trim()) return;
      const cadence = repeat === 'daily' ? 'daily' : 'weekly';
      checklist.add(label, cadence, Number(new FormData(e.currentTarget).get('target')), repeat === 'sunday');
      close(cadence);
    }}>
      <label className="field">Task name
        <input autoFocus maxLength={100} required value={label} onChange={e => setLabel(e.target.value)}/>
      </label>
      <div className="fields">
        <label className="field">Target (1-99)
          <input type="number" inputMode="numeric" name="target" min={1} max={99} defaultValue={1} required/>
        </label>
        <label className="field">Repeat
          <select value={repeat} onChange={e => setRepeat(e.target.value)}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly / Thursday</option>
            <option value="sunday">Weekly / Sunday</option>
          </select>
        </label>
      </div>
      <button className="btn primary" disabled={!label.trim() || checklist.full}>Add task</button>
    </form>
  </Modal>;
}

function Activity({ task, checklist, spawns, manage, remove }: {
  task: TaskStatus; checklist: Checklist; spawns: ReturnType<typeof upcomingBosses>;
  manage: boolean; remove: () => void;
}) {
  const { id, label, done, boss, info, hidden } = task;
  const next = boss && spawns.find(slot => slot.names.includes(boss));
  const href = info?.spot ? '#/spots?spot=' + info.spot : id === 'vinegar' ? '#/imperial?skill=Cooking' : next ? '#/bosses?boss=' + encodeURIComponent(boss!) :
    ['imperial', 'workers', 'barter'].includes(id) ? '#/' + id : undefined;

  return <div className="cc-activity" data-done={done} data-hidden={!!hidden}>
    <div>
      <TaskArt task={task}/>
      <div>
        <strong>{label}
          {info?.source && <a className="cc-source" href={info.source} aria-label={'Source for ' + label}
            title={'Source for ' + label} target="_blank" rel="noreferrer"><ExternalLink size={14}/></a>}
        </strong>
        {info?.hint && info.hint !== 'Personal reminder' && <span className="cc-hint">{info.hint}</span>}
        {task.steps !== undefined && <span className="cc-hint gold" role="status">
          {task.steps}/4 complete {task.finished ? '/ Series finished' : done ? '/ Next step Thursday' : '/ One step this week'}
        </span>}
        {info?.details && <details className="cc-rules">
          <summary>{info.detailsTitle ?? 'Objectives by rank'}</summary>
          {info.details.map(detail => <p key={detail}>{detail}</p>)}
        </details>}
        <div className="cc-actions">
          {info?.event && <span className="gold">{info.event.deadlineLabel ?? 'Event ends'} {info.event.deadline}</span>}
          {href && <a href={href}>{next ? 'Next ' + nextSlot.format(next.at) + ' local' : info?.spot ? 'Grind spot' : 'Open planner'}<ArrowUpRight size={13}/></a>}
          {task.steps !== undefined && <a href="#/gear">Gear<ArrowUpRight size={13}/></a>}
        </div>
      </div>
    </div>
    {manage || hidden ? <div className="cc-manage">
      {task.target > 1 && <span className="note">{task.count}/{task.target}</span>}
      {manage && isCustom(task) && <button className="icon-btn" aria-label={'Remove ' + label} onClick={remove}><Trash2 size={16}/></button>}
      <button className={'btn small' + (!hidden ? ' active' : '')} aria-pressed={!hidden}
        aria-label={(hidden ? 'Track ' : 'Tracking ') + label} onClick={() => checklist.hide(id, !hidden)}>
        {hidden ? <Plus size={14}/> : <Check size={14}/>}{hidden ? 'Track' : 'Tracking'}
      </button>
    </div> : <LogAction task={task} checklist={checklist}/>}
  </div>;
}

const resetDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('zephyrus', 'zephyros')
    .replace(/[’']/g, '').replaceAll(',', '');
}

function EventNotices({ checklist }: { checklist: Checklist }) {
  const { candidates, candidatesFetchedAt, candidatesStale } = checklist;
  if (!candidates?.length) return null;
  return <details className="cc-notices">
    <summary>Unverified event notices ({candidates.length})</summary>
    <p className="note">Check quest dates, eligibility and resets in the official notice. These notices are separate from tracked tasks.
      {candidatesFetchedAt && <> {candidatesStale ? 'Cached' : 'Fetched'} {boundary(candidatesFetchedAt, false)}.</>}</p>
    {candidates.map(event => <div key={event.id + event.period} className="between">
      <a href={eventDetail(event.id)} target="_blank" rel="noreferrer" className="cc-link">
        {event.title} <ExternalLink size={14}/>
      </a>
      <span className="note">{event.period === 'daily' || event.period === 'weekly'
        ? <>{event.period === 'daily' ? 'Daily' : 'Weekly'} mention / {boundary(event.start, event.afterMaintenance, true)} to {boundary(event.end, event.beforeMaintenance)}</>
        : 'Quest mentioned / Check schedule in notice'}</span>
    </div>)}
  </details>;
}

export function Tasks({ checklist, region, now, initial, queryParam }: {
  checklist: Checklist; region: RegionCode; now: number; initial: string | null; queryParam: string | null;
}) {
  const searchInput = useRef<HTMLInputElement>(null);
  const [dialog, setDialog] = useState(false);
  const [undo, setUndo] = useState<{ task: Task; index: number }>();
  const [manage, setManage] = useState(false);
  const [showEvents, setShowEvents] = useState({ daily: false, weekly: false });
  const [query, setQuery] = useState<string>(history.state?.taskQuery ?? queryParam ?? '');
  const [chosenPeriod, setPeriod] = useState<string>(history.state?.taskPeriod ?? (initial === 'daily' || initial === 'weekly' || initial === 'events' ? initial : 'all'));
  const { available, full, restore, remove, list } = checklist;
  const eventCount = available.filter(t => t.info?.event).length;
  const period = chosenPeriod === 'events' && !eventCount ? 'all' : chosenPeriod;
  useEffect(() => {
    history.replaceState({ ...history.state, taskQuery: query, taskPeriod: period }, '');
  }, [period, query]);
  const offset = resetOffset[region];
  const zone = offset ? 'UTC' + (offset > 0 ? '+' : '') + offset : 'UTC';
  const spawns = upcomingBosses(region, now, Infinity);
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const events = period === 'events';
  const scope = available.filter(task => events ? !!task.info?.event : period === 'all' || task.period === period);
  const rows = scope.filter(task => {
    if (task.hidden && !manage && !terms.length && !events &&
        !(task.info?.event && task.period !== 'once' && showEvents[task.period])) return false;
    const search = normalize([task.label, task.period, task.boss, task.info?.hint, task.info?.details?.join(' '),
      task.info?.spot && 'PvE weekly monster zone', task.info?.event && 'events', task.period === 'once' && 'one-time goals',
      task.sunday ? 'sunday' : task.period === 'weekly' && 'thursday',
      ['embers', 'crystals'].includes(task.id) && 'LoML Uturi Sangoon Golden Pig King Bulgasal Dark Bonghwang',
      task.label.startsWith('Elvia /') && 'PvE Hadum grind',
      task.label.includes('Red Battlefield') && 'RBF PvP',
      task.info?.hint.includes('Infinite potion') && 'pity piece',
      task.info?.hint.includes('Black Shrine') && 'LoML boss blitz',
      isCustom(task) && 'personal reminder'].filter(Boolean).join(' '));
    return terms.every(term => search.includes(term));
  });
  const filtered = !!terms.length || period !== 'all';
  const resetFilter = () => { setPeriod('all'); setQuery(''); };
  const groups = new Map<string, TaskStatus[]>();
  function groupKey(task: TaskStatus) {
    if (task.finished) return 'finished';
    if (task.period === 'once') return 'once';
    return (task.info?.event?.end === task.resetAt ? 'end' : 'reset') + task.period + task.resetAt;
  }
  for (const task of rows) {
    const key = groupKey(task);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(task);
  }
  for (const group of groups.values()) group.sort((a, b) => Number(!!b.info?.event) - Number(!!a.info?.event));
  const sorted = [...groups.values()].sort((a, b) => a[0].resetAt - b[0].resetAt);
  function column(cadence: Task['period'], title: string) {
    const sections = sorted.filter(group => group[0].period === cadence);
    if (!sections.length && (filtered || cadence === 'once')) return null;
    const extra = available.filter(t => t.period === cadence && t.info?.event && t.hidden).length;
    const tracked = sections.flat().filter(t => !t.hidden && !t.finished);
    const count = tracked.filter(t => t.done).length;
    const target = tracked.length;
    return <section className="panel cc-group" aria-label={title}>
      <header className="between">
        <div className="row">
          <h2>{title}</h2>
          {cadence !== 'once' && !filtered && !manage && extra > 0 &&
            <button className="text-link cc-more" aria-expanded={showEvents[cadence]}
              onClick={() => setShowEvents(prev => ({ ...prev, [cadence]: !prev[cadence] }))}>
              {showEvents[cadence] ? 'Hide untracked events' : 'Show ' + extra + ' more ' + cadence + (extra === 1 ? ' event' : ' events')}
            </button>}
        </div>
        {target > 0 && <span className="cc-total" role="status">
          {count === target ? 'All done' : count + ' / ' + target + ' done'}
        </span>}
      </header>
      {!sections.length && !extra && <p className="note">{manage ? 'No activities available.' : 'Use Customize to choose activities.'}</p>}
      {sections.map(group => {
        const first = group[0];
        const local = first.resetAt + offset * 3_600_000;
        const ended = first.info?.event?.end === first.resetAt;
        return <div key={groupKey(first)}>
          {first.finished ? <h3 className="cc-reset">Completed series</h3> : cadence !== 'once' &&
            <div className="cc-reset between">
              <span>{ended ? 'Ends' : 'Resets'} {resetDate.format(local)}, {new Date(local).toISOString().slice(11, 16)} {zone}</span>
              <span>In {timeLeft(first.resetAt - now)}</span>
            </div>}
          {group.map(task =>
            <Activity key={task.id} task={task} spawns={spawns} manage={manage} checklist={checklist}
              remove={() => {
                const index = list.findIndex(t => t.id === task.id);
                setUndo({ task: list[index], index });
                remove(task.id);
              }}/>)}
        </div>;
      })}
    </section>;
  }
  const daily = column('daily', 'Daily');
  const weekly = column('weekly', 'Weekly');
  const once = column('once', 'One-time goals');
  const findOnce = <button className="text-link" onClick={() => {
    setQuery('one-time goals');
    searchInput.current?.focus();
  }}>Find one-time goals</button>;
  const periodTabs: readonly { id: string; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'weekly', label: 'Weekly' },
    { id: 'daily', label: 'Daily' },
    ...(eventCount > 0 ? [{ id: 'events', label: 'Events' }] : []),
  ];
  return <div className="stack">
    <div className="cc-commands" data-manage={manage}>
      <div className="cc-period-tabs" role="group" aria-label="Activity cadence">
        {periodTabs.map(tab => <button key={tab.id} type="button" aria-pressed={period === tab.id}
          onClick={() => setPeriod(tab.id)}>
          {tab.label}
        </button>)}
      </div>
      <div className="cc-search">
        <Search size={15} aria-hidden="true"/>
        <input type="search" ref={searchInput} value={query} aria-label="Search activities" placeholder="Search activities"
          onChange={e => setQuery(e.target.value)}/>
        {query && <button type="button" className="icon-btn cc-search-clear" aria-label="Clear search"
          onClick={() => { setQuery(''); searchInput.current?.focus(); }}><X size={14} aria-hidden="true"/></button>}
      </div>
      <div className="cc-command-actions">
        <button type="button" className={'btn small' + (manage ? ' primary' : '')} aria-pressed={manage} onClick={() => {
          setManage(!manage);
          if (manage) resetFilter();
          else {
            setPeriod('all');
            setShowEvents({ daily: false, weekly: false });
          }
        }}>{manage ? <Check size={15}/> : <SlidersHorizontal size={15}/>}{manage ? 'Done' : 'Customize'}</button>
        {manage && <button type="button" className="btn small" disabled={full} onClick={() => setDialog(true)}><Plus size={15}/>Add task</button>}
      </div>
    </div>
    {manage && <div className="between note">
      <span>Choose what to track. Hiding keeps your progress.
        {full && ' All ' + taskLimit + ' personal slots used. Remove a task to add another.'}</span>
      {once && !terms.length && findOnce}
    </div>}
    {manage && <EventNotices checklist={checklist}/>}
    {undo && <div className="between note" role="status">Removed {undo.task.label}
      <button className="btn" onClick={() => {
        restore(undo.task, undo.index);
        setUndo(undefined);
      }}>Undo</button>
    </div>}
    {!verifiedLimits(region) && <p className="note">Personal reminders only. Reset times use a fixed {zone} clock.
      The game activity catalog covers NA/EU PC.</p>}
    {filtered && <div className="between note">
      <span>{events ? 'Event tasks' : period === 'weekly' ? 'Weekly' : period === 'daily' ? 'Daily' : 'Search'} / {rows.length} {rows.length === 1 ? 'match' : 'matches'}</span>
      <button className="text-link" onClick={resetFilter}>{period === 'all' ? 'Clear search' : 'All activities'}</button>
    </div>}
    <div className="cc-task-layout">
      {daily || once ? <div className="stack">
        {daily}
        {!filtered && !manage && available.some(t => t.period === 'once' && t.hidden) && <div>{findOnce}</div>}
        {once}
      </div> : null}
      {weekly}
      {!rows.length && filtered && <p className="panel">No matching activities.</p>}
    </div>
    <p className="note">Progress is manual and saved for this region on this device.</p>
    {dialog && <NewTask checklist={checklist} period={initial === 'weekly' ? 'weekly' : 'daily'}
      close={cadence => {
        setDialog(false);
        if (cadence) { resetFilter(); setManage(false); }
      }}/>}
  </div>;
}
