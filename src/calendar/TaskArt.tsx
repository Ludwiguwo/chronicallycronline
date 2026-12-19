import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { BossPortrait } from '../components/BossPortrait';
import type { Task } from './validation';

const art = new Map([
  ['login', 'tools/event-kit'],
  ['challenges', 'tools/cron-stone'],
  ['imperial', 'tools/9609'],
  ['workers', 'tools/9213'],
  ['guild', 'tools/40228'],
  ['edana', 'calendar/821343'],
  ['donghae', 'calendar/719899'],
  ['hwanghae', 'calendar/12094'],
]);

export function TaskArt({ task, size = 36 }: { task: Task & { boss?: string }; size?: number }) {
  const [failed, setFailed] = useState<string>();
  const boss = task.boss ?? (task.id === 'garmoth' ? 'Garmoth' : undefined);
  if (boss) return <BossPortrait name={boss} size={size}/>;
  const icon = art.get(task.id);
  return <span aria-hidden className="item-icon" style={{ width: size }}>
    {icon && failed !== icon ? <img src={'/bdo/' + icon + '.png'} alt="" onError={() => setFailed(icon)}/>
      : <ClipboardCheck size={size * 0.6}/>}
  </span>;
}
