import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { itemIconUrl } from '../../shared/itemIcon';

// Each use is paired with the item's name. Keep the same space if the CDN
// lacks this item, and never replace it with a different item's picture.
export function ItemIcon({ id, eager = false, size }: { id: number; eager?: boolean; size?: number }) {
  const [failed, setFailed] = useState<number>();
  const show = Number.isSafeInteger(id) && id > 0 && failed !== id;
  return <span aria-hidden="true" className="item-icon" style={{ width: size }}>
    {show ? <img key={id} alt="" src={itemIconUrl(id)} referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(id)}/> : <ImageOff size={17}/>}
  </span>;
}
