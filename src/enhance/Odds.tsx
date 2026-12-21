import type { forecast } from './model';
import { Input, number, percent } from './shared';

function Probabilities({ outcomes, attempts }: {
  outcomes: ReturnType<typeof forecast>['outcomes']; attempts: number;
}) {
  const count = outcomes.length;
  if (count < 2) return null;
  const gap = count <= 60 ? 0.12 : 0;
  return <div className="enh-chart" aria-hidden="true">
    <div><span>100%</span><span>50%</span><span>0%</span></div>
    <svg viewBox={`0 0 ${count} 100`} preserveAspectRatio="none">
      {[0, 50, 100].map(y => <line key={y} x2={count} y1={y} y2={y} stroke="var(--border-2)" />)}
      {outcomes.map(({ step, cumulative }) =>
        <rect key={step} x={step - 1 + gap / 2} width={1 - gap}
          y={100 * (1 - cumulative)} height={100 * cumulative}
          fill={step <= attempts ? 'var(--accent)' : 'var(--ink-3)'}>
          <title>Try {step}: {percent(cumulative)} cumulative</title>
        </rect>)}
    </svg>
    <div className="between"><span>Try 1</span><span>Try {count}</span></div>
  </div>;
}

export function Odds({ r, attempts, set }: {
  r: ReturnType<typeof forecast>; attempts: number; set: (tries: number) => void;
}) {
  const maxSteps = r.outcomes.length;
  const currentStep = Math.min(attempts, maxSteps);
  const quantile = (p: number) => r.outcomes.find(row => row.cumulative >= p)!.step;
  return <div className="enh-odds-wrap stack">
    <div className="between">
      <h2>Success by try {currentStep}</h2>
      <strong className="value gold">{percent(r.within)}</strong>
    </div>
    <div className="enh-odds-grid">
      <div className="stack">
        <Probabilities outcomes={r.outcomes} attempts={attempts}/>
        <div className="enh-slider">
          <Input label="Planned attempts" value={attempts} min={1} max={1001} set={attempts => set(attempts)}/>
          <input type="range" min={1} max={maxSteps} step={1} disabled={maxSteps === 1} aria-label="Cumulative odds by attempt"
            value={currentStep} onChange={e => set(Number(e.target.value))}/>
        </div>
      </div>
      <dl className="enh-results">
        <div><dt>Expected attempts</dt><dd>{number(r.expected)}</dd></div>
        <div><dt>Tries for 50% / 90%</dt><dd>{quantile(.5)} / {quantile(.9)}</dd></div>
        <div><dt>Chance of reaching Anvil</dt><dd>{percent(r.anvil)}</dd></div>
      </dl>
    </div>
    <details>
      <summary>Attempt probabilities</summary>
      <div className="scroll enh-odds">
        <table className="data-table">
          <thead><tr><th>Try</th><th>Chance</th><th>By this try</th></tr></thead>
          <tbody>{r.outcomes.map(row =>
            <tr key={row.step} className={row.step === currentStep ? 'gold' : undefined}><td>{row.step}{row.guaranteed && ' (Anvil)'}</td>
              <td>{percent(row.probability)}</td><td>{percent(row.cumulative)}</td></tr>)}</tbody>
        </table>
      </div>
    </details>
  </div>;
}
