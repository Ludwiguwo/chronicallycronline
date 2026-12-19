import { useState } from 'react';
import { ImageOff } from 'lucide-react';

// Verified local market icons. Labels stay readable if a file is missing.
export function LifeIcon({ id, size = 38 }: { id: number; size?: number }) {
  const [failed, fail] = useState<number>();
  const path = id === 589 ? 'tools' : 'life';
  return <span aria-hidden="true" className="item-icon" style={{ width: size }}>
    {failed === id ? <ImageOff size={17}/> :
      <img key={id} src={'/bdo/' + path + '/' + id + '.png'} alt="" onError={() => fail(id)}/>}
  </span>;
}
