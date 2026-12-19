import { fameBonus } from './tax';
import type { defaults } from './validation';

type Bonus = typeof defaults;
export function FameFields({ bonus, setBonus }: { bonus: Bonus; setBonus: (next: Bonus) => void }) {
  const fame = fameBonus(bonus.fame ?? 0);
  return <>
    <label className="field">Family Fame (+{fame}%)
      <input type="number" inputMode="numeric" min="0" placeholder="0" value={bonus.fame ?? ''}
        onFocus={e => e.currentTarget.select()}
        onChange={e => {
          const points = Number(e.target.value);
          if (Number.isSafeInteger(points) && points >= 0) {
            setBonus({ ...bonus, fame: points || undefined, extra: Math.min(bonus.extra, 15 - fameBonus(points)) });
          }
        }}/>
    </label>
    <label className="field">Other bonus (%)
      <input type="number" inputMode="decimal" step="0.01" min="0" max={15 - fame}
        value={bonus.extra} onFocus={e => e.currentTarget.select()}
        onChange={e => setBonus({ ...bonus, extra: Math.min(15 - fame, Math.max(0, Number(e.target.value))) })}/>
    </label>
    {!!bonus.extra && <p className="note">Remove any Family Fame already included in your other bonus.</p>}
  </>;
}
