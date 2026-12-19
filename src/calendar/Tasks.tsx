import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Minus, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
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
        <strong>{label}</strong>
        <span className="cc-hint">{info?.hint ?? 'Personal reminder'}</span>
        {task.steps !== undefined && <span className="cc-hint gold" role="status">
          {task.steps}/4 complete {task.finished ? '/ Series finished' : done ? '/ Next step Thursday' : '/ One step this week'}
        </span>}
        {info?.details && <details className="cc-rules">
          <summary>{info.detailsTitle ?? 'Objectives by rank'}</summary>
          {info.details.map(detail => <p key={detail}>{detail}</p>)}
        </details>}
        {info?.event && <span className="cc-hint gold">{info.event.deadlineLabel ?? 'Event ends'} {info.event.deadline}</span>}
        <div className="cc-actions">
          {href && <a href={href}>{next ? 'Next ' + nextSlot.format(next.at) + ' local' : info?.spot ? 'Grind spot' : 'Open planner'}<ArrowUpRight size={13}/></a>}
          {task.steps !== undefined && <a href="#/gear">Gear<ArrowUpRight size={13}/></a>}
          {info?.source && <a href={info.source} aria-label={'Source for ' + label} target="_blank" rel="noreferrer">Source<ArrowUpRight size={13}/></a>}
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

export function Tasks({ checklist, region, now, initial, queryParam }: {
  checklist: Checklist; region: RegionCode; now: number; initial: string | null; queryParam: string | null;
}) {
  const [dialog, setDialog] = useState(false);
  const [undo, setUndo] = useState<{ task: Task; index: number }>();
  const [manage, setManage] = useState(false);
  const [query, setQuery] = useState<string>(history.state?.taskQuery ?? queryParam ?? '');
  const [chosenPeriod, setPeriod] = useState<string>(history.state?.taskPeriod ?? (initial === 'daily' || initial === 'weekly' || initial === 'events' ? initial : 'all'));
  const { tasks, available, full, restore, remove, list } = checklist;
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
    if (task.hidden && !manage && !terms.length && !events) return false;
    const search = normalize([task.label, task.period, task.boss, task.info?.hint, task.info?.details?.join(' '),
      task.info?.spot && 'PvE weekly monster zone', task.info?.event && 'event',
      task.sunday ? 'sunday' : task.period === 'weekly' && 'thursday',
      ['embers', 'crystals'].includes(task.id) && 'LoML Uturi Sangoon Golden Pig King Bulgasal Dark Bonghwang',
      task.label.startsWith('Elvia /') && 'PvE Hadum grind',
      task.label.includes('Red Battlefield') && 'RBF PvP',
      task.info?.hint.includes('Infinite potion') && 'pity piece',
      task.info?.hint.includes('Black Shrine') && 'LoML boss blitz',
      isCustom(task) && 'personal reminder'].filter(Boolean).join(' '));
    return terms.every(term => search.includes(term));
  });
  const groups = new Map<string, TaskStatus[]>();
  for (const task of rows) {
    const key = task.finished ? 'finished' : task.period + task.resetAt;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(task);
  }
  const editing = manage || !!terms.length;
  const periods = [['all', 'All'], ['daily', 'Daily'], ['weekly', 'Weekly']];
  if (eventCount) periods.push(['events', 'Events']);
  const sorted = [...groups.entries()].sort(([, a], [, b]) => a[0].resetAt - b[0].resetAt || a[0].period.localeCompare(b[0].period));
  return <div className="stack">
    <div className="cc-commands">
      <div className="switcher" role="group" aria-label="Activity period">
        {periods.map(([id, name]) => <button key={id} aria-pressed={period === id} onClick={() => setPeriod(id)}>
          {name} <span>{id === 'events' ? eventCount + ' live' :
            progress(tasks.filter(t => id === 'all' || t.period === id)).left + ' left'}</span>
        </button>)}
      </div>
      <input type="search" value={query} aria-label="Search activities" placeholder={'Search ' + scope.length + ' activities'}
        onChange={e => setQuery(e.target.value)}/>
      <button className={'btn' + (manage ? ' active' : '')} aria-pressed={manage} onClick={() => {
        setManage(!manage);
        if (manage) setQuery('');
      }}><SlidersHorizontal size={16}/>{manage ? 'Done' : 'Browse ' + scope.length + ' activities'}</button>
      <button className="btn" disabled={full} onClick={() => setDialog(true)}><Plus size={16}/>Add task</button>
    </div>
    {full && <p className="note">All {taskLimit} personal slots used. Remove a task in Browse to add another.</p>}
    {undo && <div className="between note" role="status">Removed {undo.task.label}
      <button className="btn" onClick={() => {
        restore(undo.task, undo.index);
        setUndo(undefined);
      }}>Undo</button>
    </div>}
    {!verifiedLimits(region) && <p className="note">Personal reminders only. Reset times use a fixed {zone} clock.
      The game activity catalog covers NA/EU PC.</p>}
    {editing && <div className="between note">
      <span>{rows.length} {rows.length === 1 ? 'activity' : 'activities'} / {rows.filter(t => !t.hidden).length} tracked.
        {manage && ' Select what to track. Hiding keeps your progress.'}</span>
      {query && <button className="text-link" onClick={() => setQuery('')}>Clear search</button>}
    </div>}
    <div className="cc-task-layout">
      {sorted.map(([key, group]) => {
        const first = group[0];
        const reset = first.resetAt;
        const local = reset + offset * 3_600_000;
        const day = first.finished ? 'Completed series' : first.period === 'once' ? 'One-time goals' :
          (first.period === 'daily' ? 'Daily' : first.sunday ? 'Sunday' : 'Thursday') + ' reset';
        const { count, target, left } = progress(group.filter(t => !t.hidden));
        return <section key={key} className="panel cc-group">
          <header className="between">
            <h2>{day}</h2>
            <span className="cc-total" role="status">{target > 0 && (left ? left + ' left' : 'All done')}</span>
          </header>
          {!first.finished && <div className="between note">
            {first.period === 'once' ? <span>Ends {first.info?.event?.deadline}</span> : <span>{resetDate.format(local)}, {new Date(local).toISOString().slice(11, 16)} {zone}</span>}
            <span>In {timeLeft(reset - now)}</span>
          </div>}
          {target > 0 && <div className="cc-progress">
            <progress aria-label={day + ' progress'} value={count} max={target}/>
            <span>{count} / {target}</span>
          </div>}
          {group.map(task => <Activity key={task.id} task={task} spawns={spawns} manage={manage} checklist={checklist}
            remove={() => {
              const index = list.findIndex(t => t.id === task.id);
              setUndo({ task: list[index], index });
              remove(task.id);
            }}/>)}
        </section>;
      })}
      {!rows.length && <div className="panel">
        {query ? 'No matching activities. ' : 'No tasks showing. '}
        {period !== 'all' && <button className="text-link" onClick={() => setPeriod('all')}>All periods</button>}{' '}
        <button className="text-link" onClick={() => { setManage(true); setQuery(''); setPeriod('all'); }}>Choose tasks</button>
      </div>}
    </div>
    <p className="note">Checked 19 Dec 2026. Progress is manual and saved for this region on this device.
      Personal reminders use your chosen targets.</p>
    {dialog && <NewTask checklist={checklist} period={period === 'weekly' ? 'weekly' : 'daily'}
      close={cadence => {
        setDialog(false);
        if (cadence) { setPeriod(cadence); setManage(false); setQuery(''); }
      }}/>}
  </div>;
}
