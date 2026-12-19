import { Star } from 'lucide-react';
import { toolById } from '../lib/tools';
import { ToolArt } from './ToolArt';

export function ToolTitle({ id, pinned, toggle }: { id: string; pinned: boolean; toggle: (id: string) => void }) {
  const page = toolById.get(id);
  return <header className="page-title">
    {page && <ToolArt id={id} className="title-art"/>}
    <h1>{page?.label || 'Unknown tool'}</h1>
    {page && <button className="icon-btn" aria-label="Favorite tool" aria-pressed={pinned}
      onClick={() => toggle(id)} title={pinned ? 'Remove from favorites' : 'Add to favorites'}>
      <Star size={19} fill={pinned ? 'currentColor' : 'none'}/>
    </button>}
  </header>;
}
