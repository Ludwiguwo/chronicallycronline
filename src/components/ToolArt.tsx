import { useState } from 'react';
import { toolById } from '../lib/tools';
import { BossPortrait } from './BossPortrait';

// Local Pearl Abyss item icons. See docs/tool-art.md for names and sources.
const artwork = new Map<string, number | string>([
  ['events', 'event-kit'],
  ['tasks', 40228],
  ['weekly', 44362],
  ['outfits', 590399],
  ['market', 16242],
  ['tax', 24838],
  ['grind', 715001],
  ['spots', 16017],
  ['gear', 719898],
  ['enhance', 16001],
  ['crons', 'cron-stone'],
  ['caphras', 721003],
  ['recipes', 3719],
  ['imperial', 9609],
  ['workers', 9213],
  ['horses', 52906],
  ['barter', 760943],
  ['energy', 589],
]);

export function ToolArt({ id, className }: { id: string; className: 'title-art' | 'tool-art' }) {
  const [failed, setFailed] = useState<string>();
  const item = artwork.get(id);
  const Icon = toolById.get(id)?.icon;
  if (!Icon) return null;
  if (id === 'bosses') return <span className={className}><BossPortrait name="Garmoth" size="100%"/></span>;

  return <span aria-hidden="true" className={className}>
    {item && failed !== id
      ? <img key={id} src={`/bdo/tools/${item}.png`} alt="" onError={() => setFailed(id)}/>
      : <Icon size={22}/>}
  </span>;
}
