import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Copy, MonitorPlay, Radio, Square } from 'lucide-react'
import { toast } from 'sonner'
import { Auth } from '@/components/Auth'
import { Button, Check, Empty, Select, Switch } from '@/components/ui'
import { useProfile, useSaved } from '@/lib/state'
import { api, json, ApiError, errorMessage } from '@/lib/api'
import { copyText } from '@/lib/clipboard'
import { accents } from '@/lib/display'
import { WorkshopReadout } from '@/companion/WorkshopReadout'
import {
  streamApi,
  fieldNames,
  fields,
  streamDefault,
  workshopFrame,
  type Preferences,
  type WorkshopFrame,
} from '@/companion/workshop'
import { Workbench } from '../Workbench'
import { workshopPath } from './journal'
import { luckLabel } from './luck'
import { Bench } from './Bench'
import { useJournal } from './Workshop'
import type { Ledger, LedgerRow } from './ledger'
import { toOpts } from './Controls'

function makeFrame(record: Ledger, row: LedgerRow, settings: Preferences) {
  const { fields: show, ...style } = settings
  const { totals } = record
  const frame: WorkshopFrame = { ...style }
  if (show.includes('item')) frame.item = record.item.name
  if (show.includes('grade')) frame.grade = row.grade
  if (show.includes('attempts')) frame.attempts = { count: row.attempts, state: row.result.state }
  if (show.includes('pity') && row.pity && row.result.state !== 'repeat')
    frame.pity = { failed: row.result.failures, limit: row.pity }
  if (show.includes('odds') && row.recorded) frame.odds = row.odds.chance
  if (show.includes('stack') && row.result.fs != null) frame.stack = row.result.fs
  if (show.includes('spend') && !row.spent.missing.length) frame.spend = row.spent.total
  if (show.includes('luck') && row.luck) frame.luck = luckLabel(row.luck)
  if (show.includes('total'))
    frame.total = {
      attempts: totals.attempts,
      pities: totals.pities,
      savings: show.includes('spend') && totals.compared ? totals.saved : undefined,
    }
  return workshopFrame.safeParse(frame).data
}

type Channel = { id: string; write: string; expires: number }
const stops = new WeakMap<Channel, Promise<void>>()
function stopRequest(channel: Channel) {
  const pending = stops.get(channel)
  if (pending) return pending
  const { id, write } = channel
  const request = api(streamApi + '/stop', { method: 'POST', body: JSON.stringify({ id, write }), keepalive: true })
    .then(() => {})
    .catch((e) => {
      if (e instanceof ApiError && e.status === 404) return
      stops.delete(channel)
      throw e
    })
  stops.set(channel, request)
  return request
}
function Broadcast({ frame, user, lock }: { frame?: WorkshopFrame; user: string; lock: (value: boolean) => void }) {
  const [channel, set] = useState<Channel>()
  const latest = useRef(frame),
    alive = useRef(true)
  const [pending, busy] = useState(false),
    [error, fail] = useState('')
  useEffect(() => {
    latest.current = frame
  }, [frame])
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      lock(false)
    }
  }, [])
  useEffect(() => {
    lock(!!channel || pending)
  }, [channel, pending])
  useEffect(() => {
    if (!channel) return
    let active = true,
      sequence = 0
    const current = channel
    function end() {
      if (!active) return
      active = false
      clearInterval(timer)
      void stopRequest(current).catch(() => {})
    }
    function hide() {
      end()
      set(undefined)
    }
    async function send() {
      if (!active || stops.has(current)) return
      if (!latest.current) {
        hide()
        return
      }
      try {
        await json(streamApi + '/update', {
          id: current.id,
          write: current.write,
          sequence: ++sequence,
          frame: latest.current,
        })
        if (active) fail('')
      } catch (e) {
        if (!active) return
        if (e instanceof ApiError && [401, 404].includes(e.status)) {
          set(undefined)
          fail('The source has expired. Start a new link to resume.')
        } else fail('Updates paused. The source expires after three minutes without an update.')
      }
    }
    const timer = setInterval(send, 4000)
    window.addEventListener('pagehide', hide)
    return () => {
      window.removeEventListener('pagehide', hide)
      end()
    }
  }, [channel])
  async function toggle() {
    busy(true)
    fail('')
    try {
      if (channel) {
        await stopRequest(channel)
        set(undefined)
        toast.success('OBS link revoked')
      } else if (frame) {
        const result = await json<Channel>(streamApi + '/start', { userId: user, frame })
        if (alive.current) set(result)
        else await stopRequest(result)
      }
    } catch (e) {
      fail(errorMessage(e))
    } finally {
      busy(false)
    }
  }
  return (
    <section className="panel enh-section">
      <h2>
        <MonitorPlay size={17} />
        OBS preview
      </h2>
      <div className="ws-stage">
        {frame ? (
          <WorkshopReadout frame={frame} />
        ) : (
          <p className="enh-hint">Choose a field with recorded data to preview your overlay.</p>
        )}
      </div>
      {channel ? (
        <div className="stack">
          <strong className="lab-good" role="status">
            Broadcasting · until {new Date(channel.expires).toLocaleTimeString()}
          </strong>
          <p className="enh-hint">
            Add a Browser Source in OBS, set it to 480 × 425 and paste the viewing link. Allow a few seconds for
            changes.
          </p>
          <div className="row">
            <Button
              onClick={() => copyText(location.origin + '/overlay?widget=workshop#' + channel.id, 'OBS link copied')}
            >
              <Copy size={15} />
              Copy viewing link
            </Button>
            <Button disabled={pending} loading={pending} variant="danger" onClick={toggle}>
              <Square size={14} />
              Stop sharing
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="primary" loading={pending} disabled={!frame || pending} onClick={toggle}>
          <Radio size={16} />
          Create OBS link
        </Button>
      )}
      {error && (
        <p role="alert" className="lab-warning">
          {error}
        </p>
      )}
      <p className="enh-hint">
        Anyone with the viewing link sees this preview. Keep this page open while streaming. Log attempts below or in
        another tab on this device. Leaving the setup or signing out ends sharing. Links expire after three minutes of
        inactivity or 12 hours.
      </p>
    </section>
  )
}

function Setup({ user }: { user: string }) {
  const { list, entries, save, lab } = useJournal()
  const [settings, change] = useSaved('enhance.lab.stream', streamDefault)
  const [id, pick] = useState<string>(),
    [grade, target] = useState<string>()
  const [locked, lock] = useState(false)
  const options = list.filter((e) => !!e.rows.length)
  const record = id ? options.find((e) => e.id === id) : (options.find((e) => !e.log.archived) ?? options[0])
  const row = grade
    ? record?.rows.find((r) => r.grade === grade)
    : (record?.rows.find((r) => !r.done) ?? record?.rows.at(-1))
  useEffect(() => {
    if (record && !id) pick(record.id)
  }, [record?.id, id])
  if (!options.length)
    return (
      <Empty
        title="Add an item to your Workshop"
        description="Choose a starting grade with at least one upgrade to show."
      >
        <Button asChild>
          <Link to={workshopPath}>Open Workshop</Link>
        </Button>
      </Empty>
    )
  const frame = record && row ? makeFrame(record, row, settings) : undefined
  return (
    <>
      <div className="enh-two">
        <section className="panel enh-section">
          <h2>
            <Radio size={16} />
            Stream settings
          </h2>
          <div className="lab-form">
            <Select
              label="Item"
              disabled={locked}
              value={record?.id ?? ''}
              options={options.map((r, i) => ({
                value: r.id,
                label: '#' + (i + 1) + ' · ' + r.item.name + ' · ' + r.log.start,
              }))}
              onChange={(v) => {
                pick(v)
                target(undefined)
              }}
            />
            {record && (
              <Select
                label="Grade"
                value={grade ?? 'next'}
                options={[{ value: 'next', label: 'Next unfinished' }, ...toOpts(record.rows.map((r) => r.grade))]}
                onChange={(v) => target(v === 'next' ? undefined : v)}
              />
            )}
          </div>
          <div className="enh-form-grid">
            {fields.map((k) => (
              <Check
                key={k}
                label={fieldNames[k]}
                checked={settings.fields.includes(k)}
                disabled={settings.fields.includes(k) && settings.fields.length === 1}
                onChange={(v) =>
                  change({ ...settings, fields: v ? [...settings.fields, k] : settings.fields.filter((o) => o !== k) })
                }
              />
            ))}
          </div>
          <p className="enh-hint">
            {locked ? 'Stop sharing to switch items. ' : ''}Fields without data stay hidden. Item totals include savings
            only when spending is visible.
          </p>
          <div className="lab-form">
            <Select
              label="Accent"
              value={settings.accent}
              options={Object.entries(accents).map(([label, value]) => ({ label, value }))}
              onChange={(accent) => change({ ...settings, accent })}
            />
            <Switch
              label="Compact"
              checked={settings.compact}
              onChange={(compact) => change({ ...settings, compact })}
            />
            <Switch
              label="Transparent"
              checked={settings.transparent}
              onChange={(transparent) => change({ ...settings, transparent })}
            />
            <Switch
              label="Full silver"
              checked={settings.fullSilver}
              onChange={(fullSilver) => change({ ...settings, fullSilver })}
            />
          </div>
        </section>
        <Broadcast key={record?.id ?? 'lost'} frame={frame} user={user} lock={lock} />
      </div>
      {record && (
        <Bench
          key={record.id}
          record={{ ...record, log: { ...record.log, collapsed: false } }}
          lab={lab}
          change={(log) =>
            save(entries.map((e) => (e.id === log.id ? { ...log, collapsed: e.collapsed, archived: e.archived } : e)))
          }
        />
      )}
    </>
  )
}
export function WorkshopStream() {
  const profile = useProfile(),
    [show, open] = useState(false)
  return (
    <>
      <Workbench
        tab="workshop"
        title="Workshop stream overlay"
        description="Create an independent browser source for one item. Your journal can stay private."
      >
        <Button asChild>
          <Link to={workshopPath}>
            <ArrowLeft size={16} />
            Workshop
          </Link>
        </Button>
      </Workbench>
      {profile ? (
        <Setup key={profile.id} user={profile.id} />
      ) : (
        <Empty
          title="Sign in to stream your enhancements"
          description="Choose a Workshop item, the details to show and the look of the overlay."
        >
          <Button variant="primary" onClick={() => open(true)}>
            Sign in
          </Button>
          {show && <Auth open onOpenChange={open} />}
        </Empty>
      )}
    </>
  )
}
