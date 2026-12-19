import { useState } from 'react';

// Center the face (percent of the original image) in the circle at the given
// image height (percent of the circle). See docs/boss-art.md for sources.
const frames = new Map<string, [x: number, y: number, height: number]>([
  ['Holiday Gift Box', [65, 63, 117]],
  ['Bulgasal', [62, 30, 225]],
  ['Garmoth', [64, 48, 160]],
  ['Golden Pig King', [63, 27, 225]],
  ['Karanda', [69, 40, 175]],
  ['Kutum', [61, 31, 160]],
  ['Kzarka', [57, 40, 155]],
  ['Muraka', [65, 37, 195]],
  ['Nouver', [40, 30, 220]],
  ['Offin', [55, 44, 150]],
  ['Quint', [42, 27, 215]],
  ['Sangoon', [72, 39, 200]],
  ['Uturi', [54, 39, 210]],
  ['Vell', [66, 18, 290]],
  ['Rawr-Rawr', [39, 45, 195]],
]);

export function BossPortrait({ name, size = 40, large = false }: { name: string; size?: number | '100%'; large?: boolean }) {
  const [failed, setFailed] = useState<string>();
  const frame = frames.get(name);
  return (
    <span aria-hidden="true" className="boss-portrait" style={{ width: size, height: size }}>
      {frame && failed !== name ? (
        <img
          src={name === 'Holiday Gift Box' ? '/bdo/calendar/gift.jpg' : `/bdo/${large ? 'encounters' : 'bosses'}/${name.toLowerCase().replaceAll(' ', '-')}.webp`}
          alt=""
          style={{ height: `${frame[2]}%`, transform: `translate(-${frame[0]}%, -${frame[1]}%)` }}
          onError={() => setFailed(name)}
        />
      ) : name.charAt(0) || '?'}
    </span>
  );
}
