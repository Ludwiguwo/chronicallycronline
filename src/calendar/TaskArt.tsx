import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { BossPortrait } from '../components/BossPortrait';
import type { Task } from './validation';
import { byId } from './catalog';

export function TaskArt({ task, size = 36 }: { task: Task & { boss?: string }; size?: number }) {
  const [failed, setFailed] = useState<string>();
  const boss = task.boss ?? (task.id === 'garmoth' ? 'Garmoth' : undefined);
  if (boss) return <BossPortrait name={boss} size={size}/>;
  const icon = byId.get(task.id)?.icon;
  return <span aria-hidden className="item-icon" style={{ width: size }}>
    {icon && failed !== icon ? <img src={'/bdo/' + icon + (icon.startsWith('events/') ? '.jpg' : '.png')} style={{ objectFit: 'cover' }} alt="" onError={() => setFailed(icon)}/>
      : <ClipboardCheck size={size * 0.6}/>}
  </span>;
}
