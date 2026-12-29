import { z } from 'zod'
import { marketReadings, reminderOptions } from '../../src/features/market/conditions.ts'
import { REGIONS } from './schema.mjs'
import { createDeliveryStore } from './delivery-store.mjs'
import { deliveryConfig, discordMessage, sendDiscord } from './discord.mjs'

const minute = 60_000
const key = ({ id, sid }) => id + ':' + sid
async function fresh(fetch, now) {
  try {
    const source = await fetch()
    if (
      source?.stale === false &&
      Array.isArray(source.data) &&
      Number.isSafeInteger(source.asOf) &&
      source.asOf <= now() &&
      now() - source.asOf <= 3 * minute
    )
      return source
  } catch {
    // A missed market check leaves the previous baseline untouched.
  }
}

export function createMarketDelivery({ db, market, config = deliveryConfig(), now = Date.now, request = fetch }) {
  const store = createDeliveryStore(db, now)
  let timer,
    running,
    stopping = false,
    limitedUntil = 0
  async function observeRegion(region, subscribers) {
    const rules = subscribers.flatMap((s) => s.rules)
    const ids = [...new Set(rules.filter((r) => r.kind !== 'queue').map((r) => r.id))].sort((a, b) => a - b)
    const queue = rules.some((r) => r.kind === 'queue')
      ? await fresh(() => market.feed(region, 'queue'), now)
      : undefined
    const names = new Map(queue?.data.map((v) => [key(v), v.name]))
    const registration = marketReadings(undefined, queue, now())
    const batches = new Map()
    // Deduplicate demand per PC region. The same cache and 40-ID limit also
    // serve the site, so subscribers never multiply identical market requests.
    for (let i = 0; i < ids.length && !stopping; i += 40) {
      const group = ids.slice(i, i + 40)
      const result = await fresh(() => market.variants(region, group), now)
      if (!result) continue
      const evaluate = marketReadings(result)
      const items = new Map(result.data.map((v) => [key(v), v.name]))
      for (const id of group) batches.set(id, { evaluate, items })
    }
    for (const sub of subscribers) {
      if (stopping || !store.active(sub)) continue
      // Account sync, subscription revocation or deletion can happen while
      // the regional feed is in flight.
      const current = store.reconcile(sub.user, region)
      let checkedAt = 0
      for (const rule of current) {
        const byQueue = rule.kind === 'queue'
        const batch = batches.get(rule.id)
        const evaluate = byQueue ? registration : batch?.evaluate
        if (!evaluate) continue
        const update = evaluate(rule)
        if (update === rule) continue
        store.observe(sub, rule, update, (byQueue ? names : batch.items).get(key(rule)))
        checkedAt = Math.max(checkedAt, update.checkedAt)
      }
      if (checkedAt) store.checked(sub, checkedAt)
    }
  }

  async function deliver(sub) {
    const events = store.outgoing(sub)
    if (!events.length) return
    const current = () => !stopping && store.current(sub, events)
    try {
      const message = await discordMessage({
        events,
        region: sub.region,
        locale: sub.locale,
        family: sub.family,
        origin: config.origin,
      })
      const sent = await sendDiscord({ config, recipient: sub.recipient, message, current, request })
      if (sent) store.success(sub, events)
    } catch (error) {
      const reason = ['blocked', 'configuration', 'limited'].includes(error?.reason) ? error.reason : 'retry'
      const delay = reason === 'limited' ? Math.max(minute, error.delay || minute) : 2 * minute
      if (reason === 'limited' || reason === 'configuration') limitedUntil = now() + delay
      store.failure(sub, events, reason, delay)
    }
  }
  async function run() {
    if (!config || stopping) return
    const subs = store.batches()
    for (const region of new Set(subs.map((s) => s.region))) {
      if (stopping) return
      await observeRegion(
        region,
        subs.filter((s) => s.region === region),
      )
    }
    for (const sub of subs) {
      if (stopping || now() < limitedUntil) break
      if (store.active(sub)) await deliver(sub)
    }
    store.prune()
  }
  function tick() {
    if (!running)
      running = run().finally(() => {
        running = undefined
      })
    return running
  }
  function start() {
    if (timer || stopping) return
    if (!config) {
      // Removing bot credentials stops network traffic immediately. Retention
      // still applies to any history left from a previous configuration.
      if (store.prune()) {
        timer = setInterval(() => {
          if (!store.prune()) clearInterval(timer)
        }, 60 * minute)
        timer.unref()
      }
      return
    }
    const check = () =>
      void tick().catch(() => console.warn('Market delivery check failed. The next check will retry.'))
    timer = setInterval(check, minute)
    timer.unref()
    check()
  }
  async function stop() {
    stopping = true
    clearInterval(timer)
    await running?.catch(() => {})
  }
  return { available: !!config, store, tick, start, stop }
}

const identity = z.uuid()
const optIn = z.strictObject({ userId: identity, confirm: z.literal('enable') })
const optOut = z.strictObject({ userId: identity, confirm: z.literal('disable') })
const reminder = z.strictObject({
  userId: identity,
  minutes: z.int().refine((n) => n === 0 || reminderOptions.includes(n)),
})
export function attachMarketDelivery(router, delivery, { signedIn, postLimit }) {
  const { store, available } = delivery
  const path = '/market-delivery/:region'
  const fail = (res, message, status = 400) => res.status(status).json({ message })
  const validate = (req, res, next) =>
    REGIONS.includes(req.params.region) ? next() : fail(res, 'Choose a supported PC region.')
  const read = (req, res) => {
    const userId = req.account?.id
    const linked = !!req.account?.discord_id
    const result = userId ? store.details(userId, req.params.region) : { regions: [], matches: [] }
    res.json({ available, linked, userId, ...result })
  }
  function verified(schema, requireService = true) {
    return (req, res, next) => {
      if (!schema.safeParse(req.body).success) return fail(res, 'Check your selection and confirm the change.')
      if (req.body.userId !== req.account.id) return fail(res, 'Your session changed. Refresh to continue.', 401)
      if (requireService && !available) return fail(res, 'Discord delivery is unavailable on this server.', 503)
      if (requireService && !req.account.discord_id)
        return fail(res, 'Sign in with Discord to enable direct messages.', 403)
      next()
    }
  }
  router.get(path, validate, read)
  router.put(path, signedIn, postLimit, validate, verified(optIn), (req, res) => {
    store.enable(req.account.id, req.params.region)
    read(req, res)
  })
  // Opt-out always remains available, even when a host removes its bot token.
  router.delete(path, signedIn, validate, verified(optOut, false), (req, res) => {
    store.disable(req.account.id, req.params.region)
    read(req, res)
  })
  router.put(path + '/reminders/:id', signedIn, postLimit, validate, verified(reminder), (req, res) => {
    const { region, id } = req.params
    if (!identity.safeParse(id).success || !store.schedule(req.account.id, region, id, req.body.minutes))
      return fail(res, 'That match has expired or the rule is no longer active.', 404)
    read(req, res)
  })
}
