import { bonusPercent } from '../market/tax';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronRight, Hammer, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { MarketQuotes } from '../../shared/market';
import { LifeIcon } from './LifeIcon';
import { formatSilver } from '../lib/format';
import { useStored } from '../lib/storage';
import { defaults, validBonus } from '../market/validation';
import { Amount, fmt, replace, type Props } from './controls';
import { newJob, type Job } from './model';
import { nodes, rankJobs, workerPrices } from './nodes';
import { validWorkers, type Workers as Plan } from './validation';
import './workers.css';

const ids = nodes.map(n => n.id).join(',');
type Row = ReturnType<typeof rankJobs>[number];

function usePrices(region: Props['region']) {
  const [bonus] = useStored('market.bonus', defaults, validBonus);
  const [data, setData] = useState<MarketQuotes>();
  const [revision, retry] = useState(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    async function load() {
      try {
        const response = await fetch('/api/market?region=' + region + '&ids=' + ids, { signal: controller.signal });
        const result = response.ok ? await response.json() : undefined;
        if (!controller.signal.aborted) setData(result);
      } catch {
        if (!controller.signal.aborted) setData(undefined);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [region, revision]);
  const prices = workerPrices(data, region, bonusPercent(bonus));
  const status = loading ? 'Checking market' : !prices.size ? 'No prices. Enter net silver' :
    (data!.stale ? 'Stale prices' : prices.size < nodes.length ? 'Partial prices' : 'Base prices') + ' at ' +
    new Date(data!.fetchedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return { prices, status, loading, refresh: () => retry(r => r + 1) };
}

function Resource({ row }: { row: Row }) {
  const { job, node } = row;
  return <span className="worker-product">
    {node ? <LifeIcon id={node.id}/> : <Hammer size={25}/>}
    <span><strong>{node?.product || job.name.trim() || 'Custom job'}</strong>
      <span className="note">{node ? job.name.trim() || node.job.name : job.worker || 'Manual estimate'}</span>
    </span>
  </span>;
}

function Ranking({ rows, pick, selected, choose }: {
  rows: Row[]; pick?: boolean; selected?: number; choose: (row: Row) => void;
}) {
  return <div className="worker-list">
    <div className="worker-line worker-head" aria-hidden="true"><span>Product / node</span><span>CP</span><span>Net / day</span><span>Net / CP</span><span/></div>
    {rows.map(row => {
      const { job, index, cp, net, perPoint } = row;
      return <button key={index} className="worker-line"
        aria-current={selected === index || undefined} onClick={() => choose(row)}>
        <Resource row={row}/>
        <span>{fmt(cp)}</span>
        <span className={net !== null && net < 0 ? 'negative' : ''} title={fmt(net)}>{formatSilver(net)}</span>
        <strong className={net === null ? 'note' : net < 0 ? 'negative' : 'gold'} title={fmt(perPoint)}>
          {!cp ? 'No CP' : !job.minutes ? 'Set time' : !job.units ? 'Set yield' : net === null ? 'Set price' : formatSilver(perPoint)}
        </strong>
        {pick ? <><Plus className="gold" size={17}/><span className="sr-only">Add job</span></> :
          <><ChevronRight className="muted" size={16}/><span className="sr-only">Edit job</span></>}
      </button>;
    })}
  </div>;
}

function Returns({ row }: { row: Row }) {
  const { net, perPoint, units, cp, cycles, job } = row;
  return <div className="worker-returns" aria-live="polite">
    <p className="between worker-returns-meta">
      <span>{fmt(cycles)} cycles · {fmt(units)} units</span>
      <span className="worker-cp-tag">{cp} CP</span>
    </p>
    <div className="worker-kpi-grid">
      <div><p className="note">Est. net silver / day</p>
        <strong className={net !== null && net < 0 ? 'value negative' : 'value'}>{formatSilver(net)}</strong></div>
      <div><p className="note">Per CP / day</p>
        <strong className={net !== null && net < 0 ? 'value negative' : 'value gold'}>{cp ? formatSilver(perPoint) : 'No CP'}</strong></div>
    </div>
    {net !== null ? <p className="note">{fmt(net)} silver after expenses{cp ? ' · ' + fmt(perPoint) + ' per CP' : ''}</p>
      : <p className="note">{!job.minutes || !job.units ? 'Enter cycle time and yield.' : 'Enter a net price to estimate daily silver.'}</p>}
  </div>;
}

function WorkerEditor({ row, hours, setHours, edit, remove, back, add, region, status }: Props & {
  status: string;
  row: Row; hours: number; setHours: (hours: number) => void; edit: (patch: Partial<Job>) => void;
  remove: () => void; back: () => void; add?: () => void;
}) {
  const { job, node, quote } = row;
  const [confirm, ask] = useState(false);
  const worker = node ? 'Artisan Goblin from ' + node.town : '';
  const tax = quote && node ? '#/tax?' + new URLSearchParams({
    price: String(quote.gross), name: node.product, region, id: String(node.id),
  }) : '#/tax';
  return <>
    <div className="between worker-editor-head">
      <button className="btn small worker-back" onClick={back}><ArrowLeft size={16}/> Rankings</button>
      <h2>{add ? (row.perPoint === null ? 'Sample job' : 'Top estimate') : 'Job details'}</h2>
      {!add && <span className="note">Auto-saved</span>}
    </div>
    <div className="between">
      <Resource row={row}/>
      {node && <a className="btn small" href={'#/market?id=' + node.id + '&sid=0'}>Market <ArrowUpRight size={15}/></a>}
    </div>
    <Returns row={row}/>
    {add ? <>
      <dl className="worker-specs">
        <div><dt>Worker</dt><dd>{worker}</dd></div>
        <div><dt>Cycle incl. travel</dt><dd>{fmt(job.minutes)} min</dd></div>
        <div><dt>Yield / cycle</dt><dd>{fmt(job.units)} {node?.product}</dd></div>
        <div><dt>Route CP</dt><dd>{job.connection} connection + {job.production} production</dd></div>
        <div><dt>Active hours</dt><dd>{hours} h / day</dd></div>
      </dl>
      <button className="btn primary" onClick={add}><Plus size={16}/> Add job and adjust</button>
    </> : <>
      {!node && <label className="field">Node and resource<input maxLength={60} value={job.name}
        placeholder="Node name and product" onChange={e => edit({ name: e.target.value })}/></label>}
      <div className="fields worker-pair">
        <Amount label="Minutes incl. travel" decimal max={10080} value={job.minutes || null} set={minutes => edit({ minutes })}/>
        <Amount label="Avg. units / cycle" decimal max={500} value={job.units || null} set={units => edit({ units })}/>
        <Amount label="Connection CP" max={1000} value={job.connection} set={connection => edit({ connection })}/>
        <Amount label="Production + lodging CP" max={1000} value={job.production} set={production => edit({ production })}/>
      </div>
      <p className="note">Count shared connections once. Set connection CP to 0 for an existing path.</p>
      <div className="worker-section">
        <div className="fields worker-pair">
          <Amount label="Net silver / unit" optional max={1e8} value={job.value} placeholder={quote ? 'Auto ' + fmt(quote.net) : 'Enter net price'}
            set={value => edit({ value })}/>
          <Amount label="Expenses / cycle" max={1e9} value={job.expenses} set={expenses => edit({ expenses })}/>
        </div>
      </div>
    </>}
    <div className="between note">
      <span>{quote ? 'Base ' + fmt(quote.gross) + ' · net ' + fmt(quote.net) : 'Use after-tax silver'}</span>
      <a className="text-link" href={tax}>Tax per unit</a>
      {quote && job.value !== null && <button className="btn small" onClick={() => edit({ value: null })}>Use market</button>}
    </div>
    {!add && <>
      <div className="worker-section">
        <div className="fields worker-identity">
          <label className="field">Worker<input value={job.worker ?? worker} maxLength={60} placeholder="Worker and town"
            onChange={e => edit({ worker: e.currentTarget.value })}/></label>
          <Amount label="Hours / day (all jobs)" decimal max={24} value={hours} set={setHours}/>
        </div>
      </div>
      <div className="between worker-section">
        {confirm ? <><button className="btn small" onClick={() => ask(false)}>Cancel</button>
          <button className="btn small negative" onClick={remove}>Confirm removal</button></> :
          <button className="btn small ghost" onClick={() => ask(true)}><Trash2 size={15}/> Remove job</button>}
        <button className="btn primary worker-back" onClick={back}>Compare jobs</button>
      </div>
    </>}
    {node && <p className="note">{status}. <a className="text-link" href={node.source}>BDO Database</a> · Dec 19, 2026. Main product only.</p>}
  </>;
}

export function Workers({ region }: Props) {
  const [{ jobs, hours }, save] = useStored<Plan>('workers.' + region, { hours: 24, jobs: [] }, validWorkers);
  const [index, select] = useState(0);
  const [editing, toggle] = useState(false);
  const editor = useRef<HTMLElement>(null);
  const listing = useRef<HTMLElement>(null);
  const { prices, status, loading, refresh } = usePrices(region);
  const rows = rankJobs(jobs, hours, prices);
  const picks = rankJobs(nodes.map(n => n.job), hours, prices);
  const active = Math.min(index, jobs.length - 1);
  const row = rows.find(r => r.index === active) ?? picks[0];
  const focus = (edit: boolean) => {
    toggle(edit);
    requestAnimationFrame(() => {
      const pane = edit ? editor.current : listing.current;
      pane?.focus({ preventScroll: true });
      if (pane && pane.getBoundingClientRect().top < 0) pane.scrollIntoView({ block: 'start' });
    });
  };
  function add(job: Job) {
    save({ jobs: [...jobs, job], hours });
    select(jobs.length);
    focus(true);
  }
  return <div className={'worker-board' + (editing && rows.length ? ' editing' : '')}>
    <section className="stack" ref={listing} tabIndex={-1} aria-label="Daily worker rankings">
      <div className="between">
        <h2>{jobs.length ? 'My jobs' : 'Add a worker job'}</h2>
        <button className="btn small" onClick={() => add(newJob)} disabled={jobs.length >= 50}><Plus size={16}/> Custom job</button>
      </div>
      {!!jobs.length && <Ranking rows={rows} selected={active} choose={r => { select(r.index); focus(true); }}/>}
      {jobs.length >= 50 ? <p className="note">Remove a job to add another. Limit 50.</p> : <>
        {jobs.length > 0 && <h2>Add another job</h2>}
        <p className="note">Artisan Goblin / {fmt(hours)} h per day / main product only
          {jobs.length > 0 && <><br/>Presets include the full route. Your shared CP applies to My jobs.</>}</p>
        <Ranking rows={picks} pick choose={r => add(r.job)}/>
      </>}
      <div className={'between note' + (!prices.size && !loading ? ' worker-status' : '')}>
        <span role="status">{status}</span>
        <button className="btn small" onClick={refresh} disabled={loading}><RefreshCw size={14}/> Refresh</button>
      </div>
      <details className="note">
        <summary>How estimates work</summary>
        <p>BDO Database, Dec 19, 2026. Each node assumes 100% resources and the cheapest connection from Velia or Heidel. Completed cycles only, no byproducts, lodging or food expenses in the starting estimates. Set your own CP and expenses after adding a job. Prices use your market tax bonuses and round down per unit.</p>
      </details>
    </section>
    <section className="panel stack worker-editor" ref={editor} tabIndex={-1} aria-label="Selected worker job">
      <WorkerEditor key={active + '-' + jobs.length} region={region} hours={hours} row={row} status={status}
        setHours={hours => save({ hours, jobs })} add={rows.length ? undefined : () => add(row.job)}
        back={() => focus(false)} edit={patch => save({ hours, jobs: replace(jobs, active, { ...row.job, ...patch }) })}
        remove={() => {
          save({ hours, jobs: jobs.filter((_, i) => i !== active) });
          select(0);
          focus(false);
        }}/>
    </section>
  </div>;
}
