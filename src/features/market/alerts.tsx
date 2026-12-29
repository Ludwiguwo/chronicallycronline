import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { BellPlus, BellRing, CheckCheck, Monitor, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useMatchDelivery } from './notifications'
import { ReminderMenu } from './ReminderMenu'
import { DiscordAlerts } from './DiscordAlerts'
import { useNavigationLanguage } from '@/lib/navigation'
import { alertMessage, marketText } from './messages'
import { Button, Empty, ItemIcon, Modal, Select, Switch } from '@/components/ui'
import { useRegion, useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import type { ItemIdentity } from '@/lib/marketDirectory'
import { Amount, Finder, ItemLink, MarketLoading, SourceNote, useFilters, useMarket, useMarketRequest } from './common'
import {
  latestMatch,
  scheduledReminder,
  clearMatch,
  sameRule,
  conditions,
  marketOwnsAlerts,
  thresholdRule,
  type Alert,
  type Condition,
} from './conditions'
import {
  dateTime,
  enhance,
  isWatch,
  keyFor,
  matches,
  timestamp,
  variantName,
  type Registration,
  type Source,
  type Variant,
  type WatchItem,
} from './model'

const noAlerts: Alert[] = []
const maxRules = 40
const options = Object.entries(conditions).map(([value, label]) => ({ value, label }))
const conditionText = (v: Alert) => conditions[v.kind] + (thresholdRule(v.kind) ? ' ' + silver(v.target) : '')
const currentText = (kind: Condition, value: number) => {
  if (kind === 'queue') return value ? 'Scheduled for ' + timestamp(value) : 'Outside queue'
  if (kind === 'sold') return silver(value) + ' sold'
  if (kind.startsWith('price')) return silver(value) + ' silver'
  return silver(value) + ' in stock'
}

/** Mount once inside the app router. MarketSuite already monitors its own
 * routes, so the global instance stays unmounted while those pages are active. */
export function MarketAlarms() {
  const { pathname } = useLocation()
  return marketOwnsAlerts(pathname) ? null : <BackgroundAlarms />
}
function BackgroundAlarms() {
  const region = useRegion()
  useMarketAlerts(region, 0)
  return null
}

export function useMarketAlerts(region: string, refresh: number) {
  const [stored, setRules] = useSaved<Alert[]>('market.alerts.' + region, noAlerts)
  const [desktop, setDesktop] = useSaved<boolean>('market.notifications', false)
  const rules = useMemo(
    () =>
      Array.isArray(stored)
        ? stored
            .filter(
              (a) =>
                isWatch(a) &&
                typeof a.uid === 'string' &&
                a.uid &&
                typeof a.enabled === 'boolean' &&
                Object.hasOwn(conditions, a.kind) &&
                Number.isFinite(a.target),
            )
            .slice(0, maxRules)
        : [],
    [stored],
  )
  const active = rules.filter((rule) => rule.enabled)
  const ids = [...new Set(active.filter((a) => a.kind !== 'queue').map((a) => a.id))].sort((a, b) => a - b)
  const queued = active.some((a) => a.kind === 'queue')
  const quotes = useMarketRequest<Source<Variant[]>>(
    ids.length ? 'variants?ids=' + ids.join(',') : null,
    refresh,
    120000,
  )
  const queue = useMarketRequest<Source<Registration[]>>(queued ? 'queue' : null, refresh, 60000)
  const supported = typeof Notification !== 'undefined' && window.isSecureContext
  const allowed = supported && Notification.permission === 'granted'
  const { remind, names } = useMatchDelivery({
    region,
    rules,
    setRules,
    quotes: quotes.error ? undefined : quotes.data,
    queue: queue.error ? undefined : queue.data,
    desktop: desktop && allowed,
  })
  function save(rule: Alert) {
    const exists = rules.some((v) => v.uid === rule.uid)
    const duplicate = rules.find((v) => v.uid !== rule.uid && sameRule(v, rule))
    if (duplicate) {
      toast.error(
        duplicate.enabled ? 'This alert is already active.' : 'This alert is paused. Resume it in Market Alerts.',
      )
      return false
    }
    if (!exists && rules.length >= maxRules) {
      toast.error('You can save up to ' + maxRules + ' alerts per region.')
      return false
    }
    setRules(exists ? rules.map((v) => (v.uid === rule.uid && !sameRule(v, rule) ? rule : v)) : [rule, ...rules])
    toast.success(exists ? 'Alert updated' : 'Alert created for ' + (names?.[rule.id] ?? rule.name))
    return true
  }
  async function toggleDesktop() {
    if (desktop && allowed) {
      setDesktop(false)
      return
    }
    if (!supported) return
    try {
      if ((await Notification.requestPermission()) === 'granted') {
        setDesktop(true)
        toast.success('Desktop notifications enabled')
      } else toast.info('Notifications are blocked. You’ll still see in-page alerts.')
    } catch {
      toast.error('The browser couldn’t enable desktop notifications.')
    }
  }
  return {
    rules,
    active,
    save,
    names,
    remind,
    setRules,
    supported,
    desktop: desktop && allowed,
    toggleDesktop,
    paused: !!(quotes.data?.stale || queue.data?.stale || quotes.error || queue.error),
    loading: quotes.loading || queue.loading,
    check: () => {
      quotes.reload()
      queue.reload()
    },
  }
}
export type AlertManager = ReturnType<typeof useMarketAlerts>
export type AlertSeed = { item?: WatchItem; edit?: Alert; kind?: Condition }

export function ItemChoice({ onSelect }: { onSelect: (v: ItemIdentity) => void }) {
  const { identities, byId, starred } = useMarket()
  const items = useMemo(() => Array.from(identities.values()), [identities])
  const [query, setQuery] = useState('')
  const choices = useMemo(
    () =>
      items
        .filter((v) => matches(v, query))
        .sort(
          (a, b) =>
            Number(String(b.id) === query) - Number(String(a.id) === query) ||
            Number(starred.has(keyFor(b))) - Number(starred.has(keyFor(a))) ||
            (byId.get(b.id)?.totalTrades ?? 0) - (byId.get(a.id)?.totalTrades ?? 0),
        )
        .slice(0, 14),
    [items, query, starred, byId],
  )
  return (
    <div className="stack">
      <Finder query={query} onChange={setQuery} />
      {choices.length ? (
        <div className="mk-choices">
          {choices.map((v) => (
            <Button key={v.id} variant="ghost" onClick={() => onSelect(v)}>
              <ItemIcon id={v.id} size={29} />
              <span title={v.name}>{v.localName ?? v.name}</span>
              <small>{byId.has(v.id) ? silver(byId.get(v.id)!.basePrice) : '#' + v.id}</small>
            </Button>
          ))}
        </div>
      ) : (
        <Empty title={items.length ? 'No matching items' : 'No catalog available yet'} />
      )}
    </div>
  )
}
export function AlertEditor({ seed, close, manager }: { seed: AlertSeed; close: () => void; manager: AlertManager }) {
  const { region, byId, identities } = useMarket()
  const [item, select] = useState<WatchItem | undefined>(seed.item)
  const [kind, setKind] = useState<Condition>(seed.edit?.kind ?? seed.kind ?? 'priceBelow')
  const [target, setTarget] = useState<number | undefined>(seed.edit?.target)
  const variants = useMarketRequest<Source<Variant[]>>(item ? 'variants?ids=' + item.id : null)
  const base = item ? byId.get(item.id) : undefined
  const quote = variants.data?.data.find((v) => v.sid === item?.sid) ?? (!item?.sid ? base : undefined)
  const defaultValue = kind.startsWith('price') ? quote?.basePrice : kind === 'stockAbove' ? 1 : 0
  const amount = target ?? defaultValue ?? 0
  const min = kind.startsWith('price') || kind === 'stockAbove' ? 1 : 0
  const submit = () => {
    if (!item || (thresholdRule(kind) && amount < min)) return
    if (
      manager.save({
        id: item.id,
        sid: item.sid,
        name: item.name,
        uid: seed.edit?.uid ?? crypto.getRandomValues(new Uint32Array(4)).join('-'),
        kind,
        target: thresholdRule(kind) ? amount : 0,
        enabled: seed.edit?.enabled ?? true,
      })
    )
      close()
  }
  return (
    <Modal
      title={seed.edit ? 'Edit market alert' : 'New market alert'}
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      className="mk-dialog"
      description={'PC ' + region + ' · Alerts run while this site is open.'}
    >
      {!item ? (
        <ItemChoice onSelect={(v) => select({ id: v.id, name: v.name, sid: 0 })} />
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <div className="mk-selected">
            <ItemIcon id={item.id} size={44} />
            <div>
              <strong title={item.name}>
                {identities.get(item.id)?.localName ?? manager.names?.[item.id] ?? item.name}
              </strong>
              <small>
                {quote
                  ? silver(quote.basePrice) + ' silver · ' + silver(quote.currentStock) + ' in stock'
                  : 'Waiting for a quote'}
              </small>
            </div>
            {!seed.edit && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  select(undefined)
                  setTarget(undefined)
                }}
              >
                Change
              </Button>
            )}
          </div>
          {variants.loading && !variants.data ? (
            <MarketLoading label="Checking variants…" />
          ) : variants.data && variants.data.data.length > 1 ? (
            <Select
              label="Enhancement"
              value={String(item.sid)}
              onChange={(sid) => {
                select({ ...item, sid: Number(sid) })
                setTarget(undefined)
              }}
              options={variants.data.data.map((v) => ({
                value: String(v.sid),
                label: variantName(v, base?.mainCategory) + ' · ' + silver(v.basePrice),
              }))}
            />
          ) : item.sid ? (
            <small>Enhancement {enhance(item.sid, base?.mainCategory, item.name)}</small>
          ) : null}
          {variants.data?.stale && <SourceNote source={variants.data} />}
          {variants.error && (
            <p className="mk-note">Current quotes unavailable. Monitoring will start on the next successful check.</p>
          )}
          <Select
            label="Notify me when"
            value={kind}
            options={options}
            onChange={(next) => {
              setKind(next as Condition)
              setTarget(undefined)
            }}
          />
          {thresholdRule(kind) && (
            <Amount
              label={kind.startsWith('price') ? 'Price in silver' : 'Quantity in stock'}
              value={target ?? defaultValue}
              onChange={setTarget}
              min={min}
              max={kind.startsWith('price') ? 1e13 : 1e10}
            />
          )}
          <p className="mk-note">
            {thresholdRule(kind)
              ? 'You’ll be notified once when the target is met, including on the first check. It resets when the price or stock moves outside the target.'
              : kind === 'queue'
                ? 'Queue alerts apply to upcoming listings that the market publishes.'
                : 'The first successful check sets a baseline. Later changes trigger an alert.'}
          </p>
          <div className="mk-actions">
            <Button onClick={close}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={thresholdRule(kind) && amount < min}>
              {seed.edit ? 'Save changes' : 'Create alert'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export function Alerts({ manager, add }: { manager: AlertManager; add: () => void }) {
  const { region, alert, identities } = useMarket()
  const { locale } = useNavigationLanguage()
  const words = marketText(locale)
  const localTime = (time: number) => new Date(time).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })
  const identity = (a: Alert) => ({ ...a, localName: identities.get(a.id)?.localName ?? manager.names?.[a.id] })
  const { rules, setRules } = manager
  const { params, set, clear } = useFilters()
  const query = params.get('q') ?? ''
  const states = [
    { value: 'all', label: 'All alerts' },
    { value: 'active', label: 'Active' },
    { value: 'paused', label: 'Paused' },
    { value: 'matched', label: 'Matched' },
    { value: 'reminder', label: 'Reminders' },
  ]
  const state = states.find((v) => v.value === params.get('state'))?.value ?? 'all'
  const condition = options.find((v) => v.value === params.get('kind'))?.value ?? 'all'
  const visible = rules.filter(
    (rule) =>
      matches(identity(rule), query) &&
      (condition === 'all' || rule.kind === condition) &&
      (state === 'all' ||
        (state === 'active'
          ? rule.enabled
          : state === 'paused'
            ? !rule.enabled
            : state === 'reminder'
              ? !!scheduledReminder(rule)
              : !!latestMatch(rule))),
  )
  const hits = visible.filter((v) => !!latestMatch(v)).sort((a, b) => (b.firedAt ?? 0) - (a.firedAt ?? 0))
  function remove(rule: Alert) {
    setRules(rules.filter((v) => v.uid !== rule.uid))
    toast('Alert removed', {
      action: {
        label: 'Undo',
        onClick: () =>
          setRules((old) => (old.some((v) => v.uid === rule.uid) || old.length >= maxRules ? old : [rule, ...old])),
      },
    })
  }
  return (
    <div className="stack">
      <div className="panel mk-alert-status">
        <BellRing size={24} />
        <div>
          <h2>
            {manager.active.length} active in {region}
          </h2>
          <p className="mk-note">
            Prices and stock are checked every two minutes while this site is open in the selected region. Queue checks
            run every minute. Arsha can lag by 30 minutes, and browsers may slow background checks.
          </p>
          {manager.paused && (
            <p className="mk-warning">Some feeds are unavailable. Saved quotes won’t trigger alerts.</p>
          )}
        </div>
        <div className="row">
          <DiscordAlerts />
          {manager.supported && (
            <Button onClick={manager.toggleDesktop} aria-pressed={manager.desktop}>
              <Monitor size={16} /> {manager.desktop ? 'Desktop alerts on' : 'Enable desktop alerts'}
            </Button>
          )}
          <Button onClick={manager.check} loading={manager.loading} disabled={!manager.active.length}>
            <RefreshCw size={15} /> Check now
          </Button>
          <Button variant="primary" onClick={add}>
            <BellPlus size={16} /> New alert
          </Button>
        </div>
      </div>
      {!!rules.length && (
        <div className="panel mk-filters">
          <Finder query={query} onChange={(q) => set({ q })} shortcut placeholder="Find an alert by item or ID" />
          <Select
            aria-label="Alert type"
            options={[{ value: 'all', label: 'All conditions' }, ...options]}
            value={condition}
            onChange={(v) => set({ kind: v === 'all' ? '' : v })}
          />
          <Select
            aria-label="Alert status"
            options={states}
            value={state}
            onChange={(v) => set({ state: v === 'all' ? '' : v })}
          />
          <span className="mk-note" aria-live="polite">
            {visible.length} of {rules.length}
          </span>
          {!!params.size && (
            <Button variant="ghost" size="sm" onClick={clear}>
              Reset filters
            </Button>
          )}
        </div>
      )}
      {!!hits.length && (
        <section className="panel mk-pad">
          <div className="mk-between">
            <h2>Latest matches</h2>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setRules(
                  rules.map((rule) => {
                    if (!hits.includes(rule)) return rule
                    return clearMatch(rule)
                  }),
                )
              }
            >
              <CheckCheck size={16} /> {visible.length === rules.length ? 'Clear matches' : 'Clear shown matches'}
            </Button>
          </div>
          <p className="mk-note">
            Reminders repeat a saved observation in this region. Pausing an alert or clearing its match cancels its
            reminder.
          </p>
          {hits.map((a) => {
            const match = latestMatch(a)!
            const text = alertMessage(a, match, locale)
            const item = identity(a)
            const reminder = scheduledReminder(a)
            return (
              <div className="mk-hit" key={a.uid}>
                <ItemLink item={item} sub={text.condition} />
                <div className="mk-observation">
                  <strong className="mk-up">{text.result}</strong>
                  <time dateTime={new Date(match.at).toISOString()}>{text.observed}</time>
                  {text.sale && <small>{text.sale}</small>}
                </div>
                <div className="mk-reminder">
                  {a.enabled && (
                    <ReminderMenu
                      item={item.localName ?? item.name}
                      dueAt={reminder?.dueAt}
                      schedule={(minutes) => manager.remind(a, minutes)}
                    />
                  )}
                  {reminder && (
                    <time
                      dateTime={new Date(reminder.dueAt).toISOString()}
                      title={alertMessage(a, reminder, locale).body}
                    >
                      {words.reminder} · {localTime(reminder.dueAt)}
                    </time>
                  )}
                </div>
              </div>
            )
          })}
        </section>
      )}
      {!rules.length ? (
        <Empty
          className="panel"
          title="No alerts in this region"
          description="Track a price, a restock or a sale on a specific enhancement level."
        >
          <Button onClick={add}>
            <BellPlus size={16} /> Choose item
          </Button>
        </Empty>
      ) : !visible.length ? (
        <Empty className="panel" title="No matching alerts" description="Try another item, condition or alert status.">
          <Button onClick={clear}>Clear filters</Button>
        </Empty>
      ) : (
        <section className="panel mk-rules">
          {visible.map((rule) => (
            <div key={rule.uid} className="mk-rule">
              <ItemLink item={identity(rule)} sub={conditionText(rule)} />
              <div>
                <strong>{rule.last !== undefined ? currentText(rule.kind, rule.last) : 'Awaiting quote'}</strong>
                <small>
                  {!rule.enabled
                    ? 'Paused'
                    : rule.checkedAt
                      ? 'Checked ' + dateTime(rule.checkedAt)
                      : 'Waiting for first check'}
                </small>
                {rule.lastSoldTime && (
                  <small>
                    {words.lastSale} {localTime(rule.lastSoldTime)}
                  </small>
                )}
              </div>
              <div className="row">
                <Switch
                  aria-label={'Monitor ' + rule.name}
                  checked={rule.enabled}
                  onChange={(enabled) =>
                    setRules(
                      rules.map((v) =>
                        v.uid === rule.uid
                          ? {
                              ...v,
                              enabled,
                              last: undefined,
                              checkedAt: undefined,
                              reminder: undefined,
                              lastSoldTime: undefined,
                            }
                          : v,
                      ),
                    )
                  }
                />
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={'Edit alert for ' + rule.name}
                  onClick={() => alert(rule, rule)}
                >
                  <Pencil size={16} />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={'Remove alert for ' + rule.name}
                  onClick={() => remove(rule)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
