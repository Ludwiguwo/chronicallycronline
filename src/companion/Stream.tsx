import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { Copy, Radio, Square } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Input, Modal, Select } from '@/components/ui'
import { api, ApiError, errorMessage, json } from '@/lib/api'
import { copyText } from '@/lib/clipboard'
import { countdown, silver } from '@/lib/format'
import { useNow } from '@/lib/time'
import { useSaved } from '@/lib/state'
import { BossReadout, GameWidget, useBossSlots } from './TimerWidgets'
import { useRace } from './useRace'
import { chaseFrame, rankPeriods } from './chase'
import type { Draft } from './loot'
import { combatStats, percent } from './combat'
import { goalProgress, goalNumber } from './goals'
import { summarize, summaryWindow, type JournalView } from './summary'
import { accents, defaultOverlay, overlaySchema } from './overlay'
import { frameSchema, readId, maxAge } from './broadcast.mjs'
import { workshopFrame, streamApi, type WorkshopFrame } from './workshop'
import { WorkshopReadout } from './WorkshopReadout'
import './stream.css'

type Frame = z.infer<typeof frameSchema>
type Channel = { id: string; write: string; expires: number }
type Props = { seconds: number; running: boolean; draft: Draft; net: number; journal: JournalView }
const choices = [
  ['earnings', 'Net silver, silver per hour and junk count'],
  ['spot', 'Grind spot name'],
  ['drops', 'Last eight item names and counts'],
  ['goal', 'Silver goal'],
  ['goals', 'All goals, item names and progress'],
  ['combat', 'Level, EXP and kills'],
  ['summary', 'Recent earnings, top drops and tracked item counts'],
  ['boss', 'Next scheduled boss'],
  ['world', 'Game time and day or night countdown'],
  ['league', 'Published rank and silver to the next player'],
  ['chase', 'League chase projection and silver to pass'],
] as const
const defaults = {
  earnings: true,
  spot: false,
  drops: false,
  goal: false,
  goals: false,
  combat: false,
  summary: false,
  boss: false,
  world: false,
  league: false,
  chase: false,
}
const displays = [
  'all',
  'timer',
  'earnings',
  'drops',
  'goal',
  'goals',
  'combat',
  'summary',
  'boss',
  'world',
  'league',
  'chase',
] as const
const widgetTitles = {
  all: 'All selected metrics',
  timer: 'Timer and spot',
  earnings: 'Earnings',
  drops: 'Recent drops',
  goal: 'Silver goal',
  goals: 'Grind goals',
  combat: 'Combat & EXP',
  summary: 'Recent summary',
  boss: 'Next boss',
  world: 'Game time',
  league: 'League rank',
  chase: 'League chase',
}
type Display = (typeof displays)[number]
async function stopRequest(channel: Channel) {
  const { id, write } = channel
  await api('/api/broadcast/stop', { method: 'POST', body: JSON.stringify({ id, write }), keepalive: true })
}
export function StreamControls({ seconds, running, draft, net, journal }: Props) {
  const [display, pickDisplay] = useState<Display>('all')
  const [transparent, clearBackground] = useState(false)
  const [open, show] = useState(false)
  const [channel, setChannel] = useState<Channel>()
  const [settings, setSettings] = useState(defaults)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [raw] = useSaved('companion.overlay', defaultOverlay)
  const appearance = overlaySchema.safeParse(raw).data ?? defaultOverlay
  const alive = useRef(true)
  const closing = useRef<string | null>(null)
  const shareLeague = settings.league && (!appearance.inSession || running)
  const shareSummary = settings.summary && (!appearance.summaryInSession || running)
  const shareChase = settings.chase && (!appearance.chaseInSession || running)
  const { standing, chase } = useRace((shareLeague || shareChase) && (open || !!channel), appearance, journal.now, net)
  const [boss] = useBossSlots(journal.now, appearance.followedBosses, settings.boss)
  const bossStyle = appearance.bossStyle === 'ledger' ? 'panel' : appearance.bossStyle
  const stats = combatStats(draft.combat, seconds)
  const recent = summaryWindow(journal.now, appearance)
  const goals = settings.goals
    ? goalProgress({ draft, net, seconds, spot: journal.spots.get(draft.spot) }).rows
    : undefined
  const frame = useRef<Frame>(null!)
  frame.current = {
    elapsed: seconds,
    running,
    accent: appearance.color ?? appearance.accent,
    fullSilver: appearance.fullSilver,
    ...(settings.earnings ? { amounts: { net, trash: draft.trash } } : {}),
    ...(settings.spot && draft.spot ? { spot: draft.spot } : {}),
    ...(settings.drops
      ? {
          drops: draft.loot
            .filter((r) => r.channel !== 'cost' && r.quantity > 0 && r.item.trim())
            .slice(-8)
            .map(({ item, quantity }) => ({ item, quantity })),
        }
      : {}),
    ...(settings.goal && draft.goal ? { goal: draft.goal } : {}),
    ...(goals
      ? {
          goals: goals.map(({ label, kind, value, amount, completed }) => ({
            label,
            kind,
            value,
            target: amount,
            completed: Math.min(1e9, completed),
          })),
        }
      : {}),
    ...(settings.combat
      ? { combat: { level: stats.level, gained: stats.exp, current: stats.current, kills: stats.kills } }
      : {}),
    ...(shareSummary ? { summary: summarize({ ...journal, period: appearance.period, since: appearance.since }) } : {}),
    ...(settings.boss && boss
      ? {
          boss: {
            names: boss.names,
            style: bossStyle,
            inSeconds: Math.max(0, Math.ceil((boss.at - Date.now()) / 1000)),
          },
        }
      : {}),
    ...(settings.world ? { world: { format: appearance.clockFormat, style: appearance.clockStyle } } : {}),
    ...(shareLeague && standing
      ? {
          league: {
            rank: standing.rank,
            players: standing.players,
            gap: standing.rival?.gap,
            period: appearance.rankPeriod,
          },
        }
      : {}),
    ...(shareChase && chase ? { chase: chaseFrame(chase, appearance.rankPeriod) } : {}),
  }
  const presentation = new URLSearchParams()
  if (display !== 'all') presentation.set('widget', display)
  if (transparent) presentation.set('background', 'clear')
  const query = presentation.size ? '?' + presentation.toString() : ''
  const url = channel ? location.origin + '/overlay' + query + '#' + channel.id : ''
  const displayOptions = displays
    .filter((v) => v === 'timer' || v === 'all' || settings[v])
    .map((value) => ({ value, label: widgetTitles[value] }))
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(() => {
    if (!channel) return
    let active = true
    let sequence = 0
    function stop() {
      if (!active) return
      active = false
      clearInterval(timer)
      if (closing.current !== channel!.id) void stopRequest(channel!).catch(() => {})
    }
    async function update() {
      if (!active) return
      try {
        await json('/api/broadcast/update', {
          id: channel!.id,
          write: channel!.write,
          sequence: ++sequence,
          frame: frame.current,
        })
        if (active) setError('')
      } catch (e) {
        if (!active) return
        if (e instanceof ApiError && e.status === 404) {
          setChannel(undefined)
          toast.info('The OBS source expired. Create a new link to resume.')
        } else setError('Updates paused. The link expires after three minutes without a new reading.')
      }
    }
    const timer = setInterval(update, 4000)
    const hide = () => {
      stop()
      setChannel(undefined)
    }
    window.addEventListener('pagehide', hide)
    return () => {
      window.removeEventListener('pagehide', hide)
      stop()
    }
  }, [channel])
  async function start() {
    setBusy(true)
    setError('')
    try {
      const value = await json<Channel>('/api/broadcast/start', { frame: frame.current })
      if (alive.current) {
        pickDisplay('all')
        setChannel(value)
      } else void stopRequest(value).catch(() => {})
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      if (alive.current) setBusy(false)
    }
  }
  async function finish() {
    if (!channel) return
    setBusy(true)
    closing.current = channel.id
    try {
      await stopRequest(channel)
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404))
        toast.warning('Disconnected. The last update will expire within three minutes.')
    } finally {
      setChannel(undefined)
      setError('')
      setBusy(false)
      show(false)
    }
  }
  return (
    <>
      <Button onClick={() => show(true)} className={channel ? 'cr-stream-active' : ''}>
        <Radio size={16} />
        {channel ? (error ? 'OBS paused' : 'OBS live') : 'OBS source'}
      </Button>
      <Modal
        open={open}
        onOpenChange={(v) => {
          if (!busy) show(v)
        }}
        title="OBS browser source"
        description={
          channel
            ? 'Paste this private link into a browser source in OBS Studio. A width of 360 pixels works well.'
            : 'Choose what to show on stream. The timer is always included. Anyone with the link can see the selected metrics.'
        }
      >
        <div className="stack">
          {!channel ? (
            <>
              {choices.map(([key, label]) => (
                <Check
                  key={key}
                  label={label}
                  checked={settings[key]}
                  onChange={(next) => setSettings((prev) => ({ ...prev, [key]: next }))}
                />
              ))}
              {settings.boss && (
                <p className="cc-note">
                  {boss
                    ? 'Next group only · ' + boss.names.join(' · ')
                    : 'Choose a followed boss in Boss Timer to show a countdown.'}
                </p>
              )}
              {settings.summary && (
                <p className="cc-note">
                  Summary · {recent.period}. Includes saved regional grind sessions and this draft. Adjust the period in
                  the floating overlay.
                </p>
              )}
              {settings.chase && (
                <p className="cc-note">
                  Includes this draft in your projected {rankPeriods[appearance.rankPeriod].toLowerCase()} rank. Your
                  opponent’s name and followed players stay private.
                </p>
              )}
              {((settings.league && appearance.inSession) ||
                (settings.chase && appearance.chaseInSession) ||
                (settings.summary && appearance.summaryInSession)) && (
                <p className="cc-note">
                  Widgets marked for play only in the overlay are hidden while the timer is stopped.
                </p>
              )}
              <p className="cc-note">
                Creating a link sends only the selected readings to this server every few seconds. Screenshots, private
                notes and login details stay out of the stream.
              </p>
            </>
          ) : (
            <>
              <Select
                label="Source layout"
                value={display}
                onChange={(v) => pickDisplay(v as Display)}
                options={displayOptions}
              />
              <Check label="Transparent background" checked={transparent} onChange={clearBackground} />
              <Input label="Private OBS URL" readOnly value={url} onFocus={(e) => e.target.select()} />
              <Button onClick={() => void copyText(url, 'OBS URL copied')}>
                <Copy size={15} />
                Copy OBS URL
              </Button>
              <p className="cc-note">
                Sharing the timer
                {choices
                  .filter(([k]) => settings[k])
                  .map(([, label]) => ', ' + label.toLowerCase())
                  .join('')}
                . Each layout link grants access to all these readings. Stop sharing to change the selection.
              </p>
            </>
          )}
          <p className="cc-note">
            Keep this tab on the Companion. Leaving the page or clearing the session ends sharing. Links expire after
            three minutes without an update or after 12 hours.
          </p>
          {error && (
            <p role="alert" className="cc-error">
              {error}
            </p>
          )}
          <div className="row cc-actions-end">
            <Button disabled={busy} onClick={() => show(false)}>
              {channel ? 'Done' : 'Cancel'}
            </Button>
            {channel ? (
              <Button variant="danger" loading={busy} onClick={finish}>
                <Square size={14} />
                Stop sharing
              </Button>
            ) : (
              <Button variant="primary" loading={busy} onClick={start}>
                <Radio size={15} />
                Create private link
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </>
  )
}
type State = { frame: Frame | WorkshopFrame; received: number; age: number }
export function BrowserSource() {
  const [data, setData] = useState<State>()
  const [offline, setOffline] = useState(false)
  const [ended, setEnded] = useState(false)
  const now = useNow()
  useEffect(() => {
    document.title = 'ChronicallyCronline · OBS'
    const workshop = new URLSearchParams(location.search).get('widget') === 'workshop'
    const key = location.hash.slice(1)
    if (!readId.test(key)) {
      setEnded(true)
      return
    }
    let active = true
    let timer = 0
    async function update() {
      try {
        const result = await api<{ frame: unknown; age: number }>(workshop ? streamApi : '/api/broadcast', {
          credentials: 'omit',
          headers: { 'x-overlay-source': key },
          cache: 'no-store',
          signal: AbortSignal.timeout(7000),
        })
        if (!active) return
        setData({
          frame: workshop ? workshopFrame.parse(result.frame) : frameSchema.parse(result.frame),
          age: result.age,
          received: Date.now(),
        })
        setOffline(false)
      } catch (error) {
        if (!active) return
        if (error instanceof ApiError && error.status === 404) {
          setData(undefined)
          setEnded(true)
          return
        }
        setOffline(true)
      }
      if (active) timer = window.setTimeout(update, 3000)
    }
    void update()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [])
  const age = data ? data.age + Math.max(0, now - data.received) : 0
  if (ended || age >= maxAge)
    return (
      <span className="sr-only" role="status">
        Broadcast ended
      </span>
    )
  if (!data)
    return (
      <span className="sr-only" role="status">
        {offline ? 'Source unavailable' : 'Connecting to source'}
      </span>
    )
  const v = data.frame
  if (!('elapsed' in v)) return <WorkshopReadout frame={v} />
  const params = new URLSearchParams(location.search)
  const widget = params.get('widget') ?? 'all'
  const show = (key: Display) => widget === 'all' || widget === key
  const summary = show('summary') ? v.summary : undefined
  const combat = show('combat') ? v.combat : undefined
  const seconds = v.elapsed + (v.running ? Math.floor(age / 1000) : 0)
  const fmt = (n: number) => silver(n, !v.fullSilver)
  const untilNext = combat?.gained && seconds ? ((100 - combat.current) * seconds) / combat.gained : null
  if (
    widget !== 'all' &&
    widget !== 'timer' &&
    !(
      {
        earnings: v.amounts,
        drops: v.drops?.length,
        goals: v.goals?.length,
        goal: v.goal,
        boss: v.boss,
        world: v.world,
        league: v.league,
        chase: v.chase,
        combat,
        summary,
      } as Record<string, unknown>
    )[widget]
  )
    return (
      <span className="sr-only" role="status">
        Waiting for widget
      </span>
    )
  return (
    <main
      className={'cr-source-screen' + (params.get('background') === 'clear' ? ' clear' : '')}
      style={{ '--gold': accents[v.accent as keyof typeof accents] ?? v.accent } as React.CSSProperties}
    >
      {show('timer') && (
        <div className="cr-source-clock">
          <h1>{v.spot || 'Grind timer'}</h1>
          <strong role="timer">{countdown(seconds * 1000)}</strong>
        </div>
      )}
      {show('earnings') && v.amounts && (
        <>
          <div>
            Net silver<b>{fmt(v.amounts.net)}</b>
          </div>
          <div>
            Silver / hour<b>{seconds ? fmt((v.amounts.net * 3600) / seconds) : '—'}</b>
          </div>
          <div>
            Junk loot<b>{silver(v.amounts.trash)}</b>
          </div>
        </>
      )}
      {show('goal') && !!v.goal && (
        <div>
          Goal<b>{fmt(v.goal)}</b>
        </div>
      )}
      {show('goals') &&
        v.goals?.map((row, i) => (
          <div key={'goal' + i}>
            <span>
              {row.label}
              {row.completed ? ' · ×' + row.completed : ''}
            </span>
            <b>
              {goalNumber(row.kind, row.value, !v.fullSilver)} / {goalNumber(row.kind, row.target, !v.fullSilver)}
            </b>
          </div>
        ))}
      {combat && (
        <>
          <div>
            Level {combat.level} · +{percent(combat.gained)}
            <b>{seconds ? percent((combat.gained * 3600) / seconds) + ' / h' : '—'}</b>
          </div>
          <div>
            Next level
            <b>{combat.current >= 100 ? 'Reached' : untilNext === null ? '—' : countdown(untilNext * 1000)}</b>
          </div>
          <div>
            {silver(combat.kills)} kills<b>{seconds ? silver((combat.kills * 3600) / seconds) + ' / h' : '—'}</b>
          </div>
        </>
      )}
      {summary && (
        <>
          <div>
            <span>
              {summary.period} · {summary.runs} {summary.runs === 1 ? 'run' : 'runs'}
            </span>
            <b>{fmt(summary.net)}</b>
          </div>
          <div>
            Grind time<b>{countdown((summary.seconds + (seconds - v.elapsed)) * 1000)}</b>
          </div>
          {summary.top.map((row) => (
            <div key={'top' + row.name}>
              <span>{row.name}</span>
              <b>{fmt(row.value)}</b>
            </div>
          ))}
          {summary.tracked.map((row) => (
            <div key={'track' + row.name}>
              <span>{row.name}</span>
              <b>×{silver(row.value)}</b>
            </div>
          ))}
        </>
      )}
      {show('drops') &&
        v.drops?.map((row, i) => (
          <div key={i}>
            <span>{row.item}</span>
            <b>×{silver(row.quantity)}</b>
          </div>
        ))}
      {show('boss') && v.boss && (
        <BossReadout names={v.boss.names} remaining={v.boss.inSeconds * 1000 - age} style={v.boss.style} />
      )}
      {show('world') && v.world && <GameWidget now={now} format={v.world.format} style={v.world.style} />}
      {show('league') && v.league && (
        <>
          <div>
            {rankPeriods[v.league.period ?? 'season']} rank
            <b>
              #{v.league.rank} / {v.league.players}
            </b>
          </div>
          {v.league.gap !== undefined && (
            <div>
              To next rank<b>{fmt(v.league.gap)}</b>
            </div>
          )}
        </>
      )}
      {show('chase') && v.chase && (
        <>
          <div>
            <span>
              Projected · {rankPeriods[v.chase.period]} {v.chase.board === 'rivals' ? 'rivals' : ''}
            </span>
            <b>
              #{v.chase.rank} → #{v.chase.projected} / {v.chase.players}
            </b>
          </div>
          <div>
            {v.chase.gap === undefined ? 'Leading this board' : 'To pass'}
            <b>{v.chase.gap === undefined ? '#1' : fmt(v.chase.gap)}</b>
          </div>
        </>
      )}
      {(offline || age > 70000) && <small>Waiting for an update…</small>}
    </main>
  )
}
