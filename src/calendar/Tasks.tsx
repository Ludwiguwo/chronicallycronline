import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, Check, ChevronRight, Minus, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import { Modal } from '../components/Controls';
import { type Checklist, type TaskStatus, verifiedLimits } from './checklist';
import { nextReset, resetOffset, timeLeft, upcomingBosses, type Period } from './schedule';
import { TaskArt } from './TaskArt';
import { isCustom, taskLimit, type Task } from './validation';

const descriptions = new Map([
  ['login', 'Attendance rewards'],
  ['challenges', 'Challenges (Y)'],
  ['guild', 'Personal reminder'],
  ['imperial', 'Plan boxes'],
  ['workers', 'View production'],
  ['donghae', 'Black Shrine / Solo'],
  ['hwanghae', 'Black Shrine / Party of 5'],
  ['edana', 'One eligible castle / PvE'],
]);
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

function Activity({ task, checklist, spawns }: {
  task: TaskStatus; checklist: Checklist; spawns: ReturnType<typeof upcomingBosses>;
}) {
  const { id, label, done, boss } = task;
  const name = boss || (id === 'garmoth' ? 'Garmoth' : '');
  const next = name && spawns.find(slot => slot.names.includes(name));
  const href = next ? '#/bosses?boss=' + encodeURIComponent(name) :
    ['imperial', 'workers'].includes(id) ? '#/' + id : undefined;
  const hint = next ? 'Next ' + nextSlot.format(next.at) : descriptions.get(id) ?? 'Personal reminder';
  const content = <>
    <TaskArt task={task}/>
    <div><strong>{label}</strong>
      <span className="cc-hint">{hint}{href && <ArrowUpRight size={14}/>}</span>
    </div>
  </>;
  return <div className="cc-activity" data-done={done}>
    {href ? <a href={href}>{content}</a> : <div>{content}</div>}
    <LogAction task={task} checklist={checklist}/>
  </div>;
}

function NewTask({ checklist, period, close }: {
  checklist: Checklist; period: Period; close: () => void;
}) {
  const [label, setLabel] = useState('');
  const [repeat, setRepeat] = useState<string>(period);
  return <Modal title="Add personal task" close={close}>
    <form className="stack" onSubmit={e => {
      e.preventDefault();
      if (checklist.full || !label.trim()) return;
      const cadence = repeat === 'daily' ? 'daily' : 'weekly';
      checklist.add(label, cadence, Number(new FormData(e.currentTarget).get('target')), repeat === 'sunday');
      close();
      if (cadence !== period) location.hash = cadence === 'daily' ? '/tasks' : '/weekly';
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

function Customize({ checklist, period, close }: {
  checklist: Checklist; period: Period; close: () => void;
}) {
  const [undo, setUndo] = useState<{ task: Task; index: number }>();
  const { list, hide, restore, remove } = checklist;
  return <Modal title={'Customize ' + period + ' tasks'} close={close}>
    <p className="note">Select tasks to show. Hiding keeps your progress.</p>
    <div>
      {list.filter(task => task.period === period).map(task => <div key={task.id} className="cc-manage">
        <label>
          <input type="checkbox" checked={!task.hidden} onChange={() => hide(task.id, !task.hidden)}/>
          {task.label}
        </label>
        {isCustom(task) && <button className="icon-btn" aria-label={'Remove ' + task.label} onClick={() => {
          setUndo({ task, index: list.indexOf(task) });
          remove(task.id);
        }}><Trash2 size={16}/></button>}
      </div>)}
    </div>
    {undo && <div className="between note" role="status">Removed {undo.task.label}
      <button className="btn" onClick={() => {
        restore(undo.task, undo.index);
        setUndo(undefined);
      }}>Undo</button>
    </div>}
    <button className="btn primary" onClick={close}>Done</button>
  </Modal>;
}

export function Tasks({ checklist, region, now, period }: {
  checklist: Checklist; region: RegionCode; now: number; period: Period;
}) {
  const [dialog, setDialog] = useState<'customize' | 'add'>();
  const close = () => setDialog(undefined);
  const { tasks, full } = checklist;
  const daily = period === 'daily';
  const verified = verifiedLimits(region);
  const offset = resetOffset[region];
  const zone = offset ? 'UTC' + (offset > 0 ? '+' : '') + offset : 'UTC';
  const current = tasks.filter(task => task.period === period);
  const other = tasks.filter(task => task.period !== period);
  const spawns = upcomingBosses(region, now, Infinity);
  const groups = [false, true].map(sunday => ({
    sunday,
    day: daily ? 'Daily' : sunday ? 'Sunday' : 'Thursday',
    reset: nextReset(period, now, region, sunday),
    rows: current.filter(t => !!t.sunday === sunday),
  })).filter(group => group.rows.length || (!current.length && !group.sunday))
    .sort((a, b) => a.reset - b.reset);
  const laterGroup = useRef<HTMLElement>(null);
  const layout = useRef<HTMLDivElement>(null);

  // Keep the focused control in view when its keyed section changes position.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (active && layout.current?.contains(active)) active.scrollIntoView({ block: 'nearest' });
  }, [groups[0].day]);

  function group({ sunday, day, reset, rows }: typeof groups[number], index: number) {
    const { count, target, left } = progress(rows);
    return <section key={day} className="panel cc-group" ref={index === 1 ? laterGroup : null} tabIndex={-1}>
      <header className="between">
        <h2>{day} reset</h2>
        <span className="cc-total" role="status">{target > 0 && (left ? left + ' left' : 'All done')}</span>
      </header>
      <div className="between note"><span>00:00 {zone}</span><span>Resets in {timeLeft(reset - now)}</span></div>
      {target > 0 ? <>
        <div className="cc-progress">
          <progress aria-label={day + ' progress'} value={count} max={target}/>
          <span>{count} / {target}</span>
        </div>
        {rows.map(t => <Activity key={t.id} task={t} checklist={checklist} spawns={spawns}/>)}
      </> : <div className="cc-empty note">No tasks showing. <button className="text-link"
        onClick={() => setDialog('customize')}>Choose tasks</button></div>}
      {!daily && verified && target > 0 && <p className="note cc-context">
        {sunday ? 'Count clears that use a weekly attempt. Each Shrine allows five per Family.' :
          'Log boss rewards after collecting them in game. Spawn times are local.'}
      </p>}
    </section>;
  }

  return <div className="stack">
    <div className="between cc-commands">
      <a href={daily ? '#/weekly' : '#/tasks'}>{daily ? 'Weeklies' : 'Dailies'}
        <span>{progress(other).left} left</span><ChevronRight size={16}/></a>
      {groups[1] && <button className="cc-jump-reset" onClick={() => {
        laterGroup.current?.focus();
        laterGroup.current?.scrollIntoView();
      }}>{groups[1].day}<ArrowDown size={15}/></button>}
      <div className="row">
        <button className="btn ghost" aria-label="Customize" onClick={() => setDialog('customize')}>
          <SlidersHorizontal size={16}/><span>Customize</span>
        </button>
        <button className="btn" disabled={full} onClick={() => setDialog('add')}><Plus size={16}/>Add task</button>
      </div>
    </div>
    {full && <p className="note">All {taskLimit} personal slots used. Remove a task in Customize to add another.</p>}
    {!verified && <p className="note">Personal reminders only. Reset times use a fixed {zone} clock.
      Activity limits are verified for NA/EU PC only.</p>}
    <div className="cc-task-layout" ref={layout}>
      {groups.map(group)}
      {!groups[1] && <section className="cc-next-list">
        <div className="between">
          <h2>{daily ? 'Weekly resets' : 'Dailies'}</h2>
          <a className="btn ghost small" href={daily ? '#/weekly' : '#/tasks'}>Open <ArrowUpRight size={15}/></a>
        </div>
        {Array.from(new Set(other.map(t => t.resetAt))).sort((a,b) => a - b).map(reset => {
          const rows = other.filter(t => t.resetAt === reset);
          const pending = rows.filter(t => !t.done);
          return <div className="cc-next-reset" key={reset}>
            <div className="between">
              <strong>{daily ? (rows[0].sunday ? 'Sunday' : 'Thursday') : 'Daily'}</strong>
              <span className="note">In {timeLeft(reset - now)}</span>
            </div>
            <a href={daily ? '#/weekly' : '#/tasks'} className="between">
              <span className="row">{pending.slice(0, 5).map(t => <TaskArt task={t} size={30} key={t.id}/>)}</span>
              <span>{pending.length ? progress(rows).left + ' left' : 'All done'} <ChevronRight size={16}/></span>
            </a>
          </div>;
        })}
        {!other.length && <p className="note">No tasks showing.</p>}
      </section>}
    </div>
    {dialog === 'add' && <NewTask checklist={checklist} period={period} close={close}/>}
    {dialog === 'customize' && <Customize checklist={checklist} period={period} close={close}/>}
  </div>;
}
