import type { CSSProperties } from 'react'
import { Progress } from 'radix-ui'
import { silver } from '@/lib/format'
import type { WorkshopFrame } from './workshop'
const status = { blank: 'Ready', progress: 'In progress', success: 'Succeeded', repeat: 'Repeated', pity: 'Pitied' }
export function WorkshopReadout({ frame: f }: { frame: WorkshopFrame }) {
  const money = (n: number) => silver(n, !f.fullSilver)
  return (
    <section
      className={'ws-readout' + (f.transparent ? ' ws-clear' : '') + (f.compact ? ' ws-tight' : '')}
      style={{ '--ws-color': f.accent } as CSSProperties}
      aria-label="Enhancement overlay"
    >
      {(f.item || f.grade) && (
        <div className="ws-readout-name">
          <b>{f.item}</b>
          <strong>{f.grade}</strong>
        </div>
      )}
      {f.attempts && (
        <div>
          <span>{status[f.attempts.state]}</span>
          <b>
            {silver(f.attempts.count)} {f.attempts.count === 1 ? 'tap' : 'taps'}
          </b>
        </div>
      )}
      {f.pity && (
        <>
          <div>
            <span>Ancient Anvil</span>
            <b>
              {f.pity.failed} / {f.pity.limit}
            </b>
          </div>
          <Progress.Root aria-label="Pity" value={f.pity.failed} max={f.pity.limit} className="ws-progress">
            <Progress.Indicator style={{ width: (100 * f.pity.failed) / f.pity.limit + '%' }} />
          </Progress.Root>
        </>
      )}
      {f.odds != null && (
        <div>
          <span>Starting chance</span>
          <b>{(100 * f.odds).toFixed(2)}%</b>
        </div>
      )}
      {f.stack != null && (
        <div>
          <span>Starting FS</span>
          <b>+{f.stack}</b>
        </div>
      )}
      {f.spend != null && (
        <div>
          <span>Spent</span>
          <b>{money(f.spend)}</b>
        </div>
      )}
      {f.luck && (
        <div>
          <span>Luck</span>
          <strong>{f.luck}</strong>
        </div>
      )}
      {f.total && (
        <div>
          <span>
            Item · {silver(f.total.attempts)} taps · {f.total.pities} pities
          </span>
          {f.total.savings != null && (
            <b>
              {money(Math.abs(f.total.savings))} {f.total.savings < 0 ? 'over' : 'saved'}
            </b>
          )}
        </div>
      )}
    </section>
  )
}
