import { useNavigationLanguage } from '@/lib/navigation'
import { useMemo } from 'react'
import { Bell, BellRing, ChevronRight, Sun, Moon, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { countdown, duration } from '@/lib/format'
import { useNow } from '@/lib/time'
import { useRegion } from '@/lib/state'
import { useBossAlerts } from '@/features/boss/alarms'
import { nextBosses, gameClock, resetWindow } from '@/features/boss/schedule'
import { BossFace, useClock } from '@/features/boss/ui'

export function BossSummary() {
  const { t: labelFor } = useNavigationLanguage()
  const now = useNow(),
    region = useRegion()
  const alarms = useBossAlerts()
  const epoch = Math.floor(now / 60000) * 60000
  const upcoming = useMemo(() => nextBosses(region, epoch, 4), [region, epoch])
  const clock = useClock()
  const game = gameClock(now)
  const reset = useMemo(() => resetWindow(region, epoch, 'daily').next, [region, epoch])
  return (
    <section className="boss-summary panel" aria-label="World boss timers">
      <div className="summary-head">
        <h2>{labelFor('World Bosses')}</h2>
        <Link to="/boss-timer" className="cc-more-link">
          {labelFor('Full schedule')}
          <ChevronRight size={16} />
        </Link>
      </div>
      <div className="summary-list">
        {upcoming.map((b) => {
          const enabled = alarms.enabled(b.name)
          const label = (enabled ? 'Disable' : 'Enable') + ' alerts for ' + b.name
          return (
            <div key={b.name + b.at} className={'summary-row' + (b.at === upcoming[0].at ? ' first' : '')}>
              <BossFace name={b.name} size={42} />
              <div className="summary-boss">
                <strong>{b.name}</strong>
                <time title={clock.stamp(b.at) + ' ' + clock.zone} dateTime={new Date(b.at).toISOString()}>
                  {clock.when(b.at, now)}
                </time>
              </div>
              <span className="summary-countdown" role="timer">
                {countdown(b.at - now)}
              </span>
              <button
                type="button"
                className="summary-bell"
                title={label}
                aria-label={label}
                aria-pressed={enabled}
                onClick={() => {
                  alarms.toggle(b.name)
                  toast.success(b.name + (enabled ? ' alerts disabled' : ' alerts enabled'), {
                    description: enabled ? undefined : 'Keep the site open to receive reminders.',
                  })
                }}
              >
                {enabled ? <BellRing size={17} /> : <Bell size={17} />}
              </button>
            </div>
          )
        })}
      </div>
      <div className="summary-foot">
        <span title={'Game time ' + game.time}>
          {game.night ? <Moon size={16} /> : <Sun size={16} />} {labelFor(game.night ? 'Day in' : 'Night in')}{' '}
          <strong>{duration(game.next - now)}</strong>
        </span>
        <i />
        <span title={'Daily reset at ' + clock.time(reset) + ' ' + clock.zone}>
          <RotateCcw size={14} /> {labelFor('Reset in')} <strong>{duration(reset - now)}</strong>
        </span>
      </div>
    </section>
  )
}
