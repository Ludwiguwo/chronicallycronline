import { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { ToolProps } from '../lib/tools';
import { useStored } from '../lib/storage';
import { formatSilver } from '../lib/format';
import { caphras, linkPrice, priceLevels, startingCaphras, stoneQuote } from './model';
import { validCaphras } from './validation';
import { Art, Goal, Input, Preview, number, silver } from './shared';

const equipment = [
  ['Boss armor', 11014], ['Main or sub-weapon', 10010], ['Awakening weapon', 14702], ['Custom', null],
] as const;

export default function Caphras({ region, params }: ToolProps) {
  const [saved, save] = useStored('caphras.' + region, startingCaphras, validCaphras);
  const [preview, setPreview] = useState(() => {
    const price = linkPrice(params, region, 1e8);
    return price ? { ...saved, price } : null;
  });
  const [quote, setQuote] = useState<ReturnType<typeof stoneQuote>>();
  const [revision, refresh] = useState(0);
  const [current, setCurrent] = useState(false);
  const p = preview ?? saved;
  const patch = (change: Partial<typeof p>) => {
    if (preview) setPreview({ ...preview, ...change });
    else save(prev => ({ ...prev, ...change }));
  };
  useEffect(() => {
    if (p.price) return;
    const controller = new AbortController();
    setQuote(undefined);
    fetch('/api/market?region=' + region + '&ids=721003', { signal: controller.signal })
      .then(async res => res.ok ? stoneQuote(await res.json(), region) : null)
      .then(value => { if (!controller.signal.aborted) setQuote(value); })
      .catch(() => { if (!controller.signal.aborted) setQuote(null); });
    return () => controller.abort();
  }, [region, revision, !!p.price]);
  const price = p.price || quote?.price || 0;
  const result = priceLevels({ ...p, price });
  const empty = p.gear === 'Custom' && !p.manual;
  const levels = Array.from({ length: 21 }, (_, i) => i);

  return <div className="stack enhance">
    {preview ? <Preview title="Linked market quote" back="#/caphras" accept={() => save(p)}/>
      : params.has('price') && <p role="alert" className="negative">Invalid quote or different region. Showing local inputs.</p>}
    <div className="enh-pair">
      <section className="panel stack">
        <h2>PEN boss equipment</h2>
        <div className="enh-choices">
          {equipment.map(([gear, file]) => <button key={gear} aria-pressed={p.gear === gear}
            onClick={() => { if (p.gear !== gear) patch({ gear, progress: 0 }); }}>
            {file ? <Art file={file}/> : <SlidersHorizontal size={34} aria-hidden/>}
            <strong>{gear}</strong>
          </button>)}
        </div>
        {p.gear === 'Custom' ?
          <Input label="Stones required" value={p.manual} max={1e7} set={manual => patch({ manual })}/> :
          <>
            <div className="enh-level-mode">
              <button className={'btn' + (current ? ' active' : '')} aria-pressed={current}
                onClick={() => setCurrent(true)}>Current <strong>C{p.from}</strong></button>
              <ArrowRight size={17}/>
              <button className={'btn' + (!current ? ' active' : '')} aria-pressed={!current}
                onClick={() => setCurrent(false)}>Target <strong>C{p.to}</strong></button>
            </div>
            <div className="enh-track" role="group" aria-label={current ? 'Current level' : 'Target level'}>
              {levels.map(level => <button key={level}
                className={level === p.from ? 'from' : level === p.to ? 'to' : level > p.from && level < p.to ? 'path' : ''}
                aria-pressed={level === (current ? p.from : p.to)}
                disabled={current ? level === 20 : level <= p.from}
                onClick={() => {
                  if (!current) patch({ to: level });
                  else {
                    if (level !== p.from) patch({ from: level, progress: 0, to: Math.max(level + 1, p.to) });
                    setCurrent(false);
                  }
                }}>C{level}</button>)}
            </div>
            <div className="note">{current ? 'Pick your current level. Changing it clears partial progress.' :
              'Pick a target or select Current to adjust your start.'}</div>
          </>}
        <div className="fields">
          {p.gear !== 'Custom' && <Input label={'Invested / ' + number(caphras[p.gear][p.from])}
            value={p.progress} max={caphras[p.gear][p.from] - 1} set={progress => patch({ progress })}/>}
          <Input label="Stones in inventory" value={p.owned} max={1e7} set={owned => patch({ owned })}/>
        </div>
      </section>
      <section className="panel stack">
        <div className="between">
          <div className="row"><Art file="tools/721003.png" size={38}/>
            <div><h2>{empty ? 'Enter a stone count' : <><strong className="value gold">{number(result.need)}</strong> stones to buy</>}</h2>
              {!empty && <p className="note">{number(result.total)} to infuse - {number(result.total - result.need)} from inventory</p>}
            </div>
          </div>
          <span className="note">{region.toUpperCase()}</span>
        </div>
        {!empty && <div className="enh-total enh-total-single">
          <span className="note">{region.toUpperCase()} purchase cost</span>
          <strong className="value gold">{result.cost == null ? 'Awaiting price' : silver(result.cost) + ' silver'}</strong>
        </div>}
        <div className="fields">
          <Input label="Silver per stone" value={p.price} max={1e8}
            hint={quote ? silver(quote.price) : 'Manual price'} set={price => patch({ price })}/>
          <div className="between">
            <span className="note">{p.price ? (preview ? 'Linked price' : 'Saved override') :
              quote === undefined ? 'Checking market...' : !quote ? 'Market unavailable. Enter a manual price.' :
              <>{quote.stale ? 'Cached fallback' : 'Arsha base price'} / {new Date(quote.fetchedAt).toLocaleDateString()}{' '}
                <time style={{ whiteSpace: 'nowrap' }}>{new Date(quote.fetchedAt).toLocaleTimeString(undefined,
                  { hour: '2-digit', minute: '2-digit' })}</time></>}</span>
            {p.price ? <button className="btn small" onClick={() => patch({ price: 0 })}>Use market</button> :
              <button className="icon-btn" disabled={quote === undefined} aria-label="Refresh price"
                onClick={() => refresh(n => n + 1)}><RefreshCw size={16}/></button>}
          </div>
        </div>
        <div className="enh-actions">
          {!!result.cost && <Goal region={region} amount={result.cost} primary/>}
          <a className="btn" href="#/market?id=721003&sid=0">Check market <ArrowRight size={14}/></a>
          <a className="btn" href="#/gear">Gear planner</a>
        </div>
        <p className="note">PC reference, Dec 2026. Other tiers and regions can use Custom.
          Market prices can lag by 30 minutes. Enter an override to hold a price.</p>
      </section>
    </div>
    {p.gear !== 'Custom' && <section className="panel stack">
      <div className="between"><h2>From C{p.from} to C{p.to}</h2><span className="note">Before inventory, after partial progress</span></div>
      <div className="scroll"><table className="data-table enh-levels">
        <thead><tr><th>Level</th><th>Stones</th><th>Total</th><th>Silver value</th></tr></thead>
        <tbody>{result.rows.map(row => <tr key={row.level}><td>C{row.level}</td>
          <td>{number(row.stones)}</td><td className="enh-running">
            <span style={{ width: row.total / result.total * 100 + '%' }}/>{number(row.total)}
          </td><td title={row.cost?.toLocaleString()}>{row.cost === null ? '-' : formatSilver(row.cost)}</td>
        </tr>)}</tbody>
      </table></div>
    </section>}
  </div>;
}
