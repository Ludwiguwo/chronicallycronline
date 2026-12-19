import { useState } from 'react';
import { ArrowRight, Check, ImageOff } from 'lucide-react';
import type { ToolProps } from '../lib/tools';

export function Art({ file, size = 40 }: { file: string | number; size?: number }) {
  const [failed, setFailed] = useState<string | number>();
  const path = typeof file === 'number' ? 'enhance/' + file + '.png' : file;
  return <span aria-hidden className="item-icon" style={{ width: size }}>
    {failed === file ? <ImageOff size={16}/> : <img alt="" src={'/bdo/' + path} onError={() => setFailed(file)}/>}
  </span>;
}

export function Preview({ title, back, accept }: { title: string; back: string; accept: () => void }) {
  return <div className="between enh-preview">
    <strong>{title} / Unsaved preview</strong>
    <div className="row">
      <a className="btn small primary" href={back} onClick={accept}><Check size={14}/> Save inputs</a>
      <a className="btn small" href={back}>Discard</a>
    </div>
  </div>;
}

export const number = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
export const silver = (n: number) => number(Math.round(n));
export const percent = (n: number) => {
  if (n > 0 && n < 0.0001) return '<0.01%';
  if (n < 1 && n > 0.9999) return '>99.99%';
  return number(n * 100) + '%';
};

export function Input({ label, value, set, max, min = 0, decimal = false, hint, clear }: {
  label: string; value: number; set: (n: number) => void; max: number; min?: number; decimal?: boolean; hint?: string;
  clear?: () => void;
}) {
  const [draft, setDraft] = useState<string>();
  const valid = (n: number) => (decimal ? Number.isFinite(n) : Number.isSafeInteger(n)) && n >= min && n <= max;
  const invalid = draft !== undefined && !valid(Number(draft));
  return <label className="field">{label}
    <input type="number" inputMode={decimal ? 'decimal' : 'numeric'}
      min={min} max={max} step={decimal ? 'any' : 1}
      value={draft ?? (value || (hint ? '' : 0))} placeholder={hint}
      aria-invalid={invalid} onBlur={() => setDraft(undefined)}
      onChange={e => {
        setDraft(e.target.value);
        if (clear && !e.target.value) return clear();
        if (valid(Number(e.target.value))) set(Number(e.target.value));
      }}/>
    {invalid && <span className="negative">Using {number(value)}. Enter {decimal ? '' : 'a whole number '}{number(min)} to {number(max)}.</span>}
  </label>;
}

export function Goal({ amount, region, primary = false, target }: {
  amount: number; region: ToolProps['region']; primary?: boolean; target?: { equipment: number; level: number };
}) {
  const source = target ? '&equipment=' + target.equipment + '&level=' + target.level : '';
  return Math.round(amount) > 0 && Math.round(amount) < 1e15
    ? <a className={primary ? 'btn primary' : 'btn'} href={`#/grind?goal=${Math.round(amount)}&region=${region}${source}`}>Set silver goal <ArrowRight size={14}/></a>
    : null;
}
