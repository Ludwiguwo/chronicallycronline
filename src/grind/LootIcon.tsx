import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { lootNames } from './rates';

export function LootIcon({ id, size = 32 }: { id: number; size?: number }) {
  const [failed, setFailed] = useState<number>();
  const name = lootNames[id];
  return <span className="item-icon" style={{ width: size, height: size }} title={name}>
    {name && failed !== id
      ? <img src={'/bdo/grind/' + id + '.png'} alt={name} onError={() => setFailed(id)}/>
      : <ImageOff size={16} aria-label={name ?? 'Unknown item'}/>}
  </span>;
}
