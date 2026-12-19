import { MAX_SILVER } from './model';
export function amount(raw: string | null, max = MAX_SILVER) {
  return Math.min(max, Math.max(0, Math.trunc(Number(raw)) || 0));
}

export function Amount({ title, value, set, max = MAX_SILVER, id }: {
  title: string; value: number; set: (value: number) => void; max?: number; id?: string;
}) {
  return <label className={'field grind-amount' + (value >= 1e8 ? ' large-sum' : '')}>{title}
    <input aria-label={title} id={id} type="number" min={0} max={max} inputMode="numeric"
      value={value || ''} placeholder="0" onChange={e => set(amount(e.target.value, max))} />
    {value >= 1e6 && <small aria-hidden>{value.toLocaleString()}</small>}
  </label>;
}
