import { useMemo } from 'react'
import { Moon, Sun } from 'lucide-react'
import { Switch } from '@/components/ui'
import { useAlarmSettings } from '@/features/boss/alarms'
import { gameClock } from '@/features/boss/schedule'
import { BossFace } from '@/features/boss/ui'
import { useRegion } from '@/lib/state'
import { countdown } from '@/lib/format'
import { WidgetChoice } from './LeagueWidget'
import type { OverlaySettings, Widget } from './overlay'
import { bossSlots, clockLabel } from './widgetSchedule'
import './timerWidgets.css'

type Props = { options: OverlaySettings; change: (o: OverlaySettings) => void; item?: Widget }

export function TimerOptions({ options, change, item }: Props) {
  const boss = item ? item === 'boss' : !options.hidden.includes('boss')
  const world = item ? item === 'world' : !options.hidden.includes('world')
  if (!boss && !world) return null
  return (
    <div className="cr-rank-options">
      {boss && (
        <>
          <WidgetChoice
            title="Boss timer style"
            value={options.bossStyle}
            labels={{ panel: 'Panel', art: 'Art', pill: 'Pill', ledger: 'Ledger' }}
            set={(bossStyle) => change({ ...options, bossStyle })}
          />
          <Switch
            label="Only followed bosses"
            checked={options.followedBosses}
            onChange={(followedBosses) => change({ ...options, followedBosses })}
          />
          {options.followedBosses && <small>Uses your selections in Boss Timer, even when alerts are muted.</small>}
        </>
      )}
      {world && (
        <>
          <WidgetChoice
            title="Game clock"
            value={options.clockFormat}
            labels={{ '12': '12-hour', '24': '24-hour' }}
            set={(clockFormat) => change({ ...options, clockFormat })}
          />
          <WidgetChoice
            title="Day and night style"
            value={options.clockStyle}
            labels={{ row: 'Row', pill: 'Pill' }}
            set={(clockStyle) => change({ ...options, clockStyle })}
          />
        </>
      )}
    </div>
  )
}

export function useBossSlots(now: number, followed: boolean, enabled = true) {
  const { settings } = useAlarmSettings()
  const region = useRegion()
  // Schedule entries occur on minute boundaries.
  const from = Math.floor(now / 60000) * 60000
  const names = followed ? settings.selected : undefined
  return useMemo(() => (enabled ? bossSlots(region, from, names) : []), [enabled, region, from, names])
}

type Readout = { names: string[]; remaining: number; style?: OverlaySettings['bossStyle'] }
export function BossReadout({ names, remaining, style = 'panel' }: Readout) {
  const text = names.join(' · ')
  const time = countdown(remaining)
  return (
    <div className={'cr-spawn cr-spawn-' + style} data-near={remaining <= 300000}>
      {style === 'panel' ? (
        names.map((name, i) => (
          <div className="cr-spawn-row" key={name + i}>
            <BossFace name={name} size={23} />
            <span>{name}</span>
            <b>{time}</b>
          </div>
        ))
      ) : (
        <div className="cr-spawn-row">
          {style !== 'ledger' && (
            <div className="cr-spawn-faces">
              {names.map((name, i) => (
                <BossFace key={name + i} name={name} size={style === 'art' ? (names.length > 2 ? 36 : 53) : 23} />
              ))}
            </div>
          )}
          <div title={text} className="cr-spawn-names">
            {text}
          </div>
          <b>{time}</b>
        </div>
      )}
    </div>
  )
}

export function BossWidget({
  slots,
  now,
  style,
}: {
  slots: ReturnType<typeof bossSlots>
  now: number
  style: OverlaySettings['bossStyle']
}) {
  if (!slots.length) return <p>Choose a boss in Boss Timer to follow its schedule.</p>
  return (
    <>
      {slots.slice(0, style === 'ledger' ? 3 : 1).map((slot) => (
        <BossReadout key={slot.at} names={slot.names} remaining={slot.at - now} style={style} />
      ))}
    </>
  )
}

export function GameWidget({
  now,
  format,
  style,
}: {
  now: number
  format: OverlaySettings['clockFormat']
  style: OverlaySettings['clockStyle']
}) {
  const game = gameClock(now)
  return (
    <div className={'cr-widget-clock cr-widget-clock-' + style}>
      {game.night ? <Moon size={16} /> : <Sun size={16} />}
      <span>
        {game.night ? 'Night' : 'Day'} · {clockLabel(game.time, format)}
      </span>
      <b>
        {game.night ? 'Day' : 'Night'} in {countdown(game.next - now, false)}
      </b>
    </div>
  )
}
