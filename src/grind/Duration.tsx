import { useState } from 'react';
import { grindDuration } from './grindDuration';

const hour = 3_600_000;
const minute = 60_000;

export function Duration({ value, set, recovered = false }: {
  value: number; set: (ms: number) => void; recovered?: boolean;
}) {
  const [typing, setTyping] = useState<{ unit: string; text: string; base: number }>();
  const recorded = grindDuration(value);
  const ms = recovered ? 0 : value;
  const remainder = ms % minute;

  function field(unit: string, scale: number, current: number) {
    // Keep an overflowing entry (e.g. 90 minutes) in place until blur.
    const editing = typing?.unit === unit;
    const base = editing ? typing.base : ms - current * scale;
    const max = Math.floor((999_999 * minute - base) / scale);
    return <label className="field">{unit}
      <input inputMode="numeric" pattern="[0-9]*" placeholder="0"
        value={editing ? typing.text : current || ''}
        onFocus={event => event.currentTarget.select()}
        onBlur={() => setTyping(undefined)}
        onChange={event => {
          const raw = event.target.value;
          if (!/^\d*$/.test(raw)) return;
          const amount = Math.min(max, Number(raw));
          const next = base + amount * scale;
          setTyping({ unit, base, text: amount === Number(raw) ? raw : String(amount) });
          if (!recovered || next > 0) set(next);
        }}/>
    </label>;
  }
  return <div className="grind-length">
    {recovered && <div className="grind-offer between" role="status">
      <div>
        <strong>Recovered draft / Confirm duration</strong>
        <p>{value > 0 ? 'Only ' + recorded + ' was recorded. Use that time or enter the full duration.' :
          'No duration was recorded. Enter the full session length.'}</p>
      </div>
      {value > 0 && <button className="btn small" onClick={() => set(value)}>Use {recorded}</button>}
    </div>}
    <div className="grind-duration" role="group" aria-label="Session duration">
      {field('Hours', hour, Math.floor((typing?.unit === 'Minutes' ? typing.base : ms) / hour))}
      {field('Minutes', minute, Math.floor(ms / minute) % 60)}
      {[30, 60, 120].map(n => <button key={n} className="btn"
        aria-pressed={ms === n * minute} onClick={() => set(n * minute)}>{grindDuration(n * minute)}</button>)}
    </div>
    {!!remainder && <div className="between note">
      <span>Recorded time {recorded}</span>
      <button className="text-link" onClick={() => set(ms - remainder)}>Drop seconds</button>
    </div>}
  </div>;
}
