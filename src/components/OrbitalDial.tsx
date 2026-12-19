import { formatPct } from '../lib/format';

export function FillChance({ probability, horizon }: { probability: number | null; horizon: string }) {
  return <span className="outfit-odds">
    {probability === 0 ? '0%' : formatPct(probability)} in {horizon}
    {probability !== null && <span aria-hidden="true"><i style={{width: probability * 100 + '%'}}/></span>}
  </span>;
}
