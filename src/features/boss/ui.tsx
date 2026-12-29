import './faces.css'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, Tooltip } from 'radix-ui'
import NumberFlow, { NumberFlowGroup } from '@number-flow/react'
import {
  Axe,
  BowArrow,
  Crown,
  ExternalLink,
  Flame,
  MapPin,
  Mountain,
  PawPrint,
  RefreshCw,
  Shield,
  Skull,
  ThumbsUp,
  Trash2,
} from 'lucide-react'
import clsx from 'clsx'
import { Button, Modal, Select, Tabs } from '@/components/ui'
import { useRegion, useSaved } from '@/lib/state'
import { calendarFor, dateKey, day, hour, minute, pad, type Boss } from './schedule'
import type { Report } from './reports'

const officialPortraits = new Set([
  'Bulgasal',
  'Golden Pig King',
  'Rawr-Rawr',
  'Sangoon',
  'Uturi',
  'Garmoth',
  'Karanda',
  'Kutum',
  'Kzarka',
  'Nouver',
  'Offin',
  'Vell',
  'Quint',
  'Muraka',
])
const motifs = {
  'Golden Pig King': Crown,
  Uturi: BowArrow,
  Sangoon: PawPrint,
  Bulgasal: Flame,
  Muraka: Axe,
  Quint: Mountain,
  'Rawr-Rawr': Shield,
}
export const places: Record<Boss, string> = {
  Kzarka: 'Serendia Shrine',
  Karanda: 'Karanda Ridge',
  Nouver: 'Valencia Desert',
  Kutum: 'Scarlet Sand Chamber',
  Offin: 'Holo Forest',
  Garmoth: 'Garmoth’s Nest',
  Vell: 'Vell’s Realm',
  Quint: 'Quint Hill',
  Muraka: 'Mansha Forest',
  Bulgasal: 'Land of the Morning Light',
  Sangoon: 'Land of the Morning Light',
  Uturi: 'Land of the Morning Light',
  'Golden Pig King': 'Land of the Morning Light',
  'Rawr-Rawr': 'Narcion',
}

export function portrait(name: string) {
  return officialPortraits.has(name) ? '/images/bosses/' + name.toLowerCase().replaceAll(' ', '-') + '.webp' : undefined
}
export function BossFace({ name, size = 36 }: { name: string; size?: number }) {
  const src = portrait(name)
  const Icon = motifs[name as keyof typeof motifs] ?? Skull
  return (
    <Avatar.Root className="bo-face" style={{ width: size, height: size }} data-boss={name} aria-hidden>
      {src && <Avatar.Image src={src} alt="" draggable={false} />}
      <Avatar.Fallback>
        <Icon size={Math.round(size * 0.55)} strokeWidth={1.8} />
      </Avatar.Fallback>
    </Avatar.Root>
  )
}

export function BossPlace({ name }: { name: Boss }) {
  return (
    <span className="bo-place">
      <MapPin size={13} />
      {places[name]}
    </span>
  )
}

export function Hint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip.Root delayDuration={260}>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="bo-hint" sideOffset={7}>
          {label}
          <Tooltip.Arrow />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

export function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let timer: number
    function update() {
      const current = Date.now()
      setNow(current)
      window.clearTimeout(timer)
      timer = window.setTimeout(update, 1000 - (current % 1000) + 5)
    }
    function onShow() {
      if (!document.hidden) update()
    }
    update()
    document.addEventListener('visibilitychange', onShow)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [])
  return now
}

const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
export function useClock() {
  const region = useRegion()
  const [savedMode, setMode] = useSaved('boss:clock', 'local')
  const [savedFormat, setFormat] = useSaved('boss:format', '24')
  const mode = savedMode === 'utc' || savedMode === 'regional' ? savedMode : 'local'
  const format = savedFormat === '12' ? '12' : '24'
  const regional = calendarFor(region).zone
  const zone = mode === 'utc' ? 'UTC' : mode === 'regional' ? regional : localZone
  const formatting = useMemo(() => {
    const clock = new Intl.DateTimeFormat(format === '12' ? 'en-US' : 'en-GB', {
      timeZone: zone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: format === '12',
    })
    const date = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    })
    const zoneName = new Intl.DateTimeFormat('en-GB', { timeZone: zone, timeZoneName: 'short' })
    return {
      time: (at: number) => clock.format(at),
      stamp: (at: number) => date.format(at) + ' · ' + clock.format(at),
      shortZone: (at: number) => zoneName.formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? zone,
      when(at: number, now: number) {
        const diff = (dateKey(at, zone) - dateKey(now, zone)) / day
        return (
          (diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : date.format(at)) +
          ' · ' +
          clock.format(at)
        )
      },
    }
  }, [format, zone])
  return useMemo(
    () => ({
      ...formatting,
      region,
      zone,
      mode,
      setMode,
      format,
      setFormat,
      regional,
      options: [
        { label: 'Local · ' + localZone.replaceAll('_', ' '), value: 'local' },
        { label: region + ' · ' + regional.replaceAll('_', ' '), value: 'regional' },
        { label: 'UTC', value: 'utc' },
      ],
    }),
    [formatting, region, zone, mode, setMode, format, setFormat, regional],
  )
}

export function newLocalId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}

export type Clock = ReturnType<typeof useClock>
export function ClockControls({ clock }: { clock: Clock }) {
  return (
    <div className="row bo-controls">
      <Select aria-label="Display time zone" value={clock.mode} onChange={clock.setMode} options={clock.options} />
      <Tabs
        className="bo-segment"
        aria-label="Clock format"
        value={clock.format}
        onChange={clock.setFormat}
        options={[
          { label: '12h', value: '12' },
          { label: '24h', value: '24' },
        ]}
      />
    </div>
  )
}

export function countdown(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  const days = Math.floor(seconds / 86400)
  return (
    (days ? days + 'd ' : '') +
    [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60].map(pad).join(':')
  )
}

export function compactDuration(ms: number) {
  if (ms < minute) return Math.max(0, Math.ceil(ms / 1000)) + 's'
  const days = Math.floor(ms / day)
  const hours = Math.floor(ms / hour) % 24
  const minutes = Math.floor(ms / minute) % 60
  return days ? days + 'd ' + hours + 'h' : hours ? hours + 'h ' + minutes + 'm' : minutes + 'm'
}
export function age(createdAt: number, now: number) {
  return now - createdAt < minute ? 'Just now' : compactDuration(now - createdAt) + ' ago'
}

const numberFormat = { minimumIntegerDigits: 2, useGrouping: false } as const
const digits = { 1: { max: 5 } }
export function HeroTime({ ms }: { ms: number }) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return (
    <span className="bo-countdown" role="timer" aria-label={countdown(ms)}>
      <NumberFlowGroup>
        <NumberFlow value={Math.floor(seconds / 3600)} format={numberFormat} locales="en" aria-hidden />
        <span aria-hidden>:</span>
        <NumberFlow
          value={Math.floor(seconds / 60) % 60}
          format={numberFormat}
          locales="en"
          digits={digits}
          aria-hidden
        />
        <span aria-hidden>:</span>
        <NumberFlow value={seconds % 60} format={numberFormat} locales="en" digits={digits} aria-hidden />
      </NumberFlowGroup>
    </span>
  )
}

export const wiki = (id: number) => 'https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=' + id
export function Source({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a className="bo-source" href={url} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink size={13} />
    </a>
  )
}

type BoardStatus = {
  loading: boolean
  error: string | null
  checked: number
  refresh: () => Promise<void>
  refreshSeconds: number
}
export function BoardStatusLine({
  feed,
  now,
  refreshLabel,
}: {
  feed: BoardStatus
  now: number
  refreshLabel?: string
}) {
  return (
    <div className="bo-board-status">
      <span className={clsx(feed.error ? 'bo-caution' : 'muted')} role="status">
        {feed.error
          ? (feed.checked ? 'Showing saved reports. ' : '') + feed.error
          : feed.checked
            ? 'Updated ' + age(feed.checked, now).toLowerCase() + ' · Refreshes every ' + feed.refreshSeconds + 's'
            : 'Checking reports…'}
      </span>
      <Button
        size="sm"
        variant="ghost"
        aria-label={refreshLabel}
        loading={feed.loading}
        onClick={() => void feed.refresh()}
      >
        {!feed.loading && <RefreshCw size={14} />}Refresh
      </Button>
    </div>
  )
}

export function SignIn({ action }: { action: string }) {
  return (
    <span className="bo-sign-in">
      <Link to="/settings">Sign in</Link> to {action}.
    </span>
  )
}

type Actions = {
  signedIn: boolean
  busy: boolean
  remove: (id: string) => Promise<boolean>
  confirm: (id: string) => Promise<boolean>
}
export function ReportActions({
  feed,
  row,
  allowConfirm = true,
  removeNote,
}: {
  feed: Actions
  row: Report<unknown>
  allowConfirm?: boolean
  removeNote?: string
}) {
  const [confirm, setConfirm] = useState(false)
  if (row.mine)
    return (
      <>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Remove your report"
          title="Remove your report"
          disabled={feed.busy}
          onClick={() => setConfirm(true)}
        >
          <Trash2 size={16} />
        </Button>
        <Modal
          title="Remove your report?"
          description={removeNote ?? 'It will disappear from the public board and its totals.'}
          open={confirm}
          onOpenChange={setConfirm}
        >
          <div className="row bo-end">
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
            <Button
              variant="danger"
              loading={feed.busy}
              onClick={async () => {
                if (await feed.remove(row.id)) setConfirm(false)
              }}
            >
              Remove report
            </Button>
          </div>
        </Modal>
      </>
    )
  if (!allowConfirm) return null
  return (
    <Button
      size="sm"
      variant="ghost"
      className={clsx('bo-confirm', row.liked && 'bo-checked')}
      disabled={!feed.signedIn || feed.busy}
      aria-pressed={row.liked}
      aria-label={row.liked ? 'Retract confirmation' : 'Confirm report'}
      title={!feed.signedIn ? 'Sign in to confirm' : row.liked ? 'Retract confirmation' : 'Confirm report'}
      onClick={() => void feed.confirm(row.id)}
    >
      <ThumbsUp size={15} />
      {row.likes}
    </Button>
  )
}
