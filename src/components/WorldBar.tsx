import { useNavigationLanguage } from '@/lib/navigation'
import { NavigationLanguage } from './NavigationLanguage'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Moon, Sun, Timer, Monitor, Settings2, Crown, PiggyBank } from 'lucide-react'
import { gameClock, nextBosses } from '@/features/boss/schedule'
import { BossFace, useClock } from '@/features/boss/ui'
import { clockKey, emptyClock, elapsedMs, readClock } from '@/features/grind/clock'
import { useRegion, useSaved } from '@/lib/state'
import { useWorldSettings } from '@/lib/world'
import { useBoard } from '@/features/boss/board'
import { activeBuffs, caveStatus } from '@/features/boss/reports'
import { useNow } from '@/lib/time'
import { countdown, duration } from '@/lib/format'

function ReportTimers({ now, edana, cave }: { now: number; edana: boolean; cave: boolean }) {
  const buffs = useBoard('server-buffs', edana)
  const reports = useBoard('golden-pig', cave)
  const blessing = activeBuffs(buffs.entries, now).find((v) => v.data.buff === 'edana')
  const pig = caveStatus(reports.entries, now)
  return (
    <div className="cc-world-reports">
      {edana && (
        <Link
          to="/server-buffs"
          title={blessing ? 'Player report · ' + blessing.data.place : 'Check player reports for your region'}
        >
          <Crown size={14} />
          Edana{' '}
          <strong>
            {blessing
              ? countdown(blessing.end - now)
              : buffs.error
                ? 'Offline'
                : buffs.loading && !buffs.checked
                  ? '…'
                  : 'No reports'}
          </strong>
        </Link>
      )}
      {cave && (
        <Link
          to="/golden-pig-cave-tracker"
          title={
            pig.latest ? 'Reported ' + new Date(pig.latest.createdAt).toLocaleString() : 'No recent player reports'
          }
        >
          <PiggyBank size={14} />
          Pig Cave{' '}
          <strong>
            {pig.state === 'unknown'
              ? reports.error
                ? 'Offline'
                : reports.loading && !reports.checked
                  ? '…'
                  : 'Unknown'
              : pig.state === 'open'
                ? 'Open'
                : 'Closed'}
          </strong>
        </Link>
      )}
    </div>
  )
}
function Status() {
  const { t: labelFor } = useNavigationLanguage()
  const [show] = useWorldSettings()
  const now = useNow(),
    region = useRegion()
  const slot = Math.floor(now / 60000)
  const next = useMemo(() => {
    const bosses = nextBosses(region, slot * 60000, 4)
    return bosses.filter((b) => b.at === bosses[0].at)
  }, [region, slot])
  const at = next[0]?.at
  const game = gameClock(now),
    clock = useClock()
  const [saved] = useSaved(clockKey, emptyClock)
  const timer = useMemo(() => readClock(saved), [saved])
  const active = timer.startedAt !== null
  return (
    <div className="cc-world">
      <div className="cc-shell" aria-label="World status" role="group">
        <div className="cc-world-left">
          {show.time && (
            <Link to="/boss-timer" title="Estimated Black Desert world time" className="cc-world-clock">
              {game.night ? <Moon size={14} /> : <Sun size={15} />}
              <strong>{game.time}</strong> {labelFor('in game')}
              <i />
              {labelFor(game.night ? 'Day in' : 'Night in')} <strong>{duration(game.next - now)}</strong>
            </Link>
          )}
          {(show.cave || show.edana) && <ReportTimers now={now} cave={show.cave} edana={show.edana} />}
        </div>
        {show.boss && at && (
          <Link
            className="cc-world-boss"
            to="/boss-timer"
            title={clock.stamp(at) + ' · ' + clock.zone + ' · PC ' + region}
          >
            {next.map((b) => (
              <span key={b.name}>
                <BossFace name={b.name} size={19} />
                {b.name}
              </span>
            ))}
            <strong>{countdown(at - now)}</strong>
          </Link>
        )}
        <div className="cc-world-actions">
          {show.timer && (
            <Link
              to="/grind-timer"
              title={active ? 'Running timer' : timer.elapsed ? 'Paused timer' : 'Set up a grind timer'}
            >
              <Timer size={14} />
              {active || timer.elapsed ? <strong>{countdown(elapsedMs(timer, now))}</strong> : labelFor('Grind timer')}
            </Link>
          )}
          <Link to="/app" className="cc-desktop-link">
            <Monitor size={14} />
            <span>{labelFor('Companion')}</span>
          </Link>
          <NavigationLanguage />
          <Link
            to="/settings?tab=preferences"
            aria-label={labelFor('Game preferences')}
            title={labelFor('Game preferences')}
          >
            <Settings2 size={15} />
          </Link>
        </div>
      </div>
    </div>
  )
}
export function WorldBar() {
  const [enabled] = useSaved('header.world', true)
  return enabled ? <Status /> : null
}
