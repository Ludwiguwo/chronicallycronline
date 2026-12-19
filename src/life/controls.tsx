import { useState } from 'react';
import type { ToolProps } from '../lib/tools';

export type Props = Pick<ToolProps, 'region'>;
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const fmt = (n: number | null) => n === null ? '-' : number.format(n);
export const duration = (m: number) => m < 60 ? m + 'm' : Math.floor(m / 60) + 'h ' + (m % 60) + 'm';
export const replace = <T,>(list: T[], index: number, entry: T) => list.map((v, i) => index === i ? entry : v);

export function Amount({ label, value, set, max = 500_000_000_000, decimal, optional, placeholder }: {
  label: string; value: number | null; set: (n: number) => void; max?: number; decimal?: boolean; placeholder?: string; optional?: false;
} | {
  label: string; value: number | null; set: (n: number | null) => void; max?: number; decimal?: boolean; placeholder?: string; optional: true;
}) {
  const [draft, edit] = useState<string>();
  const [invalid, warn] = useState(false);
  return <label className="field">{label}
    <input type="number" inputMode={decimal ? 'decimal' : 'numeric'} min={0} step={decimal ? 0.01 : 1}
      max={max} value={draft ?? value ?? ''} placeholder={placeholder ?? (optional ? 'Enter quote' : '0')}
      onFocus={e => e.currentTarget.select()} aria-invalid={invalid} onBlur={() => { edit(undefined); warn(false); }}
      onChange={({ currentTarget: field }) => {
        edit(field.value);
        warn(!field.validity.valid);
        if (!field.validity.valid) return;
        if (optional && !field.value) set(null);
        else set(Number(field.value));
      }}/>
    {invalid && <span className="negative">Unapplied. Use 0 to {fmt(max)}{decimal ? ' (2 decimals)' : ' (whole numbers)'}.</span>}
  </label>;
}
