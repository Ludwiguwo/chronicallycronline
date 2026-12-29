import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { FaDiscord } from 'react-icons/fa6'
import { toast } from 'sonner'
import { Button, Check, ItemIcon, Modal, Select } from '@/components/ui'
import { api, errorMessage, json } from '@/lib/api'
import { useNavigationLanguage } from '@/lib/navigation'
import { useItemLabels } from '@/lib/itemLabels'
import { regionNames, regions, syncAccount, useAuth, useRegion, type Region } from '@/lib/state'
import { useFilters } from './common'
import { alertMessage } from './messages'
import { ReminderMenu } from './ReminderMenu'
import { enhance, itemPath, registrationPath } from './model'
import type { Alert, MarketMatch } from './conditions'

const issues = {
  blocked:
    'Discord blocked direct messages. Check your privacy settings and whether you share a server with the bot, then enable delivery again.',
  configuration: 'The host needs to check the bot credentials. Delivery is paused.',
  retrying: 'A message was delayed. The server will try again.',
  failed: 'A message expired or couldn’t be delivered. Later matches can still be sent.',
}
type Subscription = {
  region: Region
  checkedAt: number | null
  lastSent: number | null
  problem: keyof typeof issues | null
}
type Sent = {
  eventId: string
  rule: Pick<Alert, 'id' | 'sid' | 'name' | 'target' | 'kind'>
  match: MarketMatch
  sentAt: number
  remindAt: number | null
  canReschedule: boolean
}
type Delivery = {
  available: boolean
  linked: boolean
  userId?: string
  regions: Subscription[]
  matches: Sent[]
}
const active = (sub?: Subscription) => !!sub && sub.problem !== 'blocked' && sub.problem !== 'configuration'
const address = (region: Region) => '/api/market-delivery/' + region

export function DiscordAlerts() {
  const current = useRegion()
  const { params, set } = useFilters()
  const requested = regions.find((r) => r === params.get('delivery'))
  const target = requested ?? current
  const owner = useAuth((s) => s.profile?.id)
  const [capability, setCapability] = useState<Pick<Delivery, 'available' | 'regions'>>()
  const [failed, setFailure] = useState(false)
  const [busy, setBusy] = useState(false)
  const focus = params.get('remind') ?? ''
  const open = (code: Region) => set({ delivery: code, remind: '' })
  const close = () => set({ delivery: '', remind: '' })
  useEffect(() => {
    if (requested) return
    let mounted = true
    setCapability(undefined)
    setFailure(false)
    api<Delivery>(address(current))
      .then((data) => {
        if (mounted && data.userId === owner) setCapability({ available: data.available, regions: data.regions })
      })
      .catch(() => {
        if (mounted) setFailure(true)
      })
    return () => {
      mounted = false
    }
  }, [owner, current, requested])
  const subscription = capability?.regions.find((r) => r.region === current)
  // Hide the optional delivery control on unconfigured hosts. Existing
  // subscriptions are still manageable after a host disables the bot.
  if (!requested && !capability?.available && !capability?.regions.length && !(failed && owner)) return null
  return (
    <>
      <Button onClick={() => open(current)}>
        <FaDiscord size={16} />
        Discord alerts{capability?.available && active(subscription) ? ' on' : ''}
      </Button>
      {requested && (
        <Modal
          open
          onOpenChange={(v) => !v && !busy && close()}
          className="mk-dialog mk-discord"
          title="Discord market alerts"
          description="Manage direct messages for each PC region. Browser notifications have separate settings."
        >
          <DeliveryEditor
            key={target + '-' + (owner ?? 'guest')}
            target={target}
            focus={focus}
            busy={busy}
            setBusy={setBusy}
            open={open}
          />
        </Modal>
      )}
    </>
  )
}

function DeliveryEditor({
  target,
  focus,
  busy,
  setBusy,
  open,
}: {
  target: Region
  focus: string
  busy: boolean
  setBusy: (value: boolean) => void
  open: (region: Region) => void
}) {
  const current = useRegion()
  const { profile, discord } = useAuth()
  const { locale } = useNavigationLanguage()
  const [data, setData] = useState<Delivery>()
  const [error, setError] = useState('')
  const [confirm, approve] = useState(false)
  const [generation, refresh] = useState(0)
  const [loading, setLoading] = useState(false)
  const serial = useRef(0)
  const owner = profile?.id
  const { names } = useItemLabels(!!data?.matches.length)
  const format = (at: number) => new Date(at).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })
  const read = () => refresh((n) => n + 1)
  useEffect(() => {
    const request = ++serial.current
    setLoading(true)
    setError('')
    api<Delivery>(address(target))
      .then((d) => {
        if (request !== serial.current) return
        if (d.userId !== owner) {
          setError('The signed-in account changed. Reload this page.')
          return
        }
        setData(d)
      })
      .catch((e) => {
        if (request === serial.current) setError(errorMessage(e))
      })
      .finally(() => {
        if (request === serial.current) setLoading(false)
      })
    return () => {
      ++serial.current
    }
  }, [target, owner, generation])
  async function act(action: 'enable' | 'disable' | 'remind', eventId?: string, minutes = 0) {
    if (!owner || busy || loading || data?.userId !== owner) return
    setBusy(true)
    setError('')
    try {
      if (action === 'enable') await syncAccount()
      const path = address(target) + (eventId ? '/reminders/' + eventId : '')
      const body = eventId ? { userId: owner, minutes } : { userId: owner, confirm: action }
      const next = await json<Delivery>(path, body, action === 'disable' ? 'DELETE' : 'PUT')
      if (useAuth.getState().profile?.id !== owner) return
      setData(next)
      approve(false)
      toast.success(
        action === 'remind'
          ? minutes
            ? 'Discord reminder set'
            : 'Discord reminder cancelled'
          : action === 'enable'
            ? 'Discord alerts enabled for ' + target
            : 'Discord alerts disabled for ' + target,
      )
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  const subscription = data?.regions.find((s) => s.region === target)
  const live = active(subscription)
  const events = [...(data?.matches ?? [])].sort((a, b) => Number(b.eventId === focus) - Number(a.eventId === focus))
  const link = new URLSearchParams({ delivery: target })
  if (/^[a-f0-9-]{36}$/.test(focus)) link.set('remind', focus)
  const disabled = busy || loading
  return (
    <div className="stack">
      <div className="row mk-between">
        <Select
          label="Discord delivery region"
          disabled={busy}
          value={target}
          onChange={(v) => open(v as Region)}
          options={regions.map((r) => ({
            value: r,
            label:
              'PC ' + r + ' · ' + regionNames[r] + (active(data?.regions.find((s) => s.region === r)) ? ' · On' : ''),
          }))}
        />
        <Button size="sm" onClick={read} disabled={disabled}>
          <RefreshCw size={14} />
          Refresh
        </Button>
      </div>
      {error && (
        <p role="alert" className="cc-error">
          {error}
        </p>
      )}
      {loading && (
        <p className="mk-note" role="status">
          Checking delivery…
        </p>
      )}
      {data && (
        <>
          {!data.available ? (
            <p className="mk-note">
              Discord delivery is off on this server. You can still remove a subscription or use browser alerts.
            </p>
          ) : !owner ? (
            <div className="stack">
              <p>
                Sign in with the Discord account that should receive your alerts. You’ll choose whether to enable
                messages after signing in.
              </p>
              {discord && (
                <Button asChild className="cc-discord">
                  <a href={'/api/auth/discord?' + link}>
                    <FaDiscord size={16} />
                    Continue with Discord
                  </a>
                </Button>
              )}
            </div>
          ) : !data.linked ? (
            <p className="mk-note">
              Direct messages are available to accounts created with Discord sign-in. Your current site account uses a
              password.
            </p>
          ) : (
            <>
              {subscription?.problem && (
                <p className="mk-warning" role="status">
                  {issues[subscription.problem]}
                </p>
              )}
              {live && subscription ? (
                <>
                  <div className="stack mk-dm-status">
                    <strong>Delivery on · PC {target}</strong>
                    <p className="mk-note">
                      The server checks active synced rules even when this tab is closed. Leaving this market or signing
                      out keeps delivery on.
                    </p>
                    <small>
                      {subscription.checkedAt
                        ? 'Last fresh reading · ' + format(subscription.checkedAt)
                        : 'Waiting for active rules and fresh data.'}
                      {subscription.lastSent && ' · Last sent ' + format(subscription.lastSent)}
                    </small>
                  </div>
                  {focus && !events.some((e) => e.eventId === focus) && (
                    <p role="status" className="mk-warning">
                      This message has expired or its rule is no longer active.
                    </p>
                  )}
                  {events.length > 0 && (
                    <section className="stack mk-dm-matches">
                      <h3>Recent Discord messages</h3>
                      <p className="mk-note">
                        Choose one reminder per rule. It repeats the recorded value and replaces any earlier reminder
                        for that rule.
                      </p>
                      {events.map(({ eventId, rule, match, remindAt, canReschedule }) => {
                        const name =
                          (rule.sid ? enhance(rule.sid, undefined, rule.name) + ' ' : '') +
                          (names?.[rule.id] ?? rule.name)
                        const path =
                          rule.kind === 'queue' ? registrationPath(rule.id, rule.sid) : itemPath(rule.id, rule.sid)
                        return (
                          <div key={eventId} className="mk-dm-match" data-selected={eventId === focus || undefined}>
                            <ItemIcon id={rule.id} size={34} />
                            <div>
                              {current === target ? (
                                <Link className="cc-inline-link" to={path}>
                                  {name}
                                </Link>
                              ) : (
                                <strong>
                                  {name} · PC {target}
                                </strong>
                              )}
                              <p className="mk-note">{alertMessage(rule, match, locale).body}</p>
                              {remindAt && (
                                <time dateTime={new Date(remindAt).toISOString()}>
                                  Discord reminder · {format(remindAt)}
                                </time>
                              )}
                            </div>
                            {canReschedule === false ? (
                              <Button size="sm" onClick={() => void act('remind', eventId, 0)} disabled={disabled}>
                                Cancel reminder
                              </Button>
                            ) : (
                              <ReminderMenu
                                item={name}
                                dueAt={remindAt ?? undefined}
                                schedule={(minutes) => void act('remind', eventId, minutes)}
                                disabled={disabled}
                              />
                            )}
                          </div>
                        )
                      })}
                    </section>
                  )}
                </>
              ) : (
                <>
                  <p>
                    Send direct messages to the Discord account signed in as <strong>{profile?.name}</strong> for
                    current and future active market rules in PC {target}.
                  </p>
                  <p className="mk-note">
                    The server checks synced rules while you’re away. Messages include your family name, item,
                    condition, regional result and timestamps. Up to 100 recent matches are kept for seven days, plus
                    pending reminders. Unsent alerts expire after 15 minutes. Reminders expire an hour after their due
                    time. Turning delivery off removes this region’s message history here.
                  </p>
                  <Check
                    checked={confirm}
                    onChange={approve}
                    disabled={disabled}
                    label={'Send me Discord alerts for PC ' + target}
                  />
                  <Button disabled={!confirm || disabled} onClick={() => void act('enable')} variant="primary">
                    Enable Discord delivery
                  </Button>
                </>
              )}
            </>
          )}
          {subscription && (
            <div className="stack mk-dm-status">
              <p className="mk-note">
                Turning delivery off cancels Discord reminders and clears this site's delivery history for PC {target}.
                Existing messages in Discord and your browser rules stay in place.
              </p>
              <Button onClick={() => void act('disable')} disabled={disabled}>
                Turn off Discord alerts for {target}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
