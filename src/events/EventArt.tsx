import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import type { Occurrence } from './catalog';

export function EventArt({ item }: { item: Occurrence }) {
  const [unavailable, setUnavailable] = useState<number>();
  return <span aria-hidden="true" className="event-art">
    {item.art && unavailable !== item.id
      ? <img src={'/bdo/events/' + item.id + '.jpg'} alt="" loading="lazy"
          onError={() => setUnavailable(item.id)} />
      : <CalendarDays size={28}/>}
  </span>;
}
