import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { conditions, latestMatch, sameRule, thresholdRule } from '../../src/features/market/conditions.ts'

const ruleSpec = z.object({
  uid: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
  id: z.int().min(1).max(999999999),
  sid: z.int().min(0).max(99),
  kind: z.enum(Object.keys(conditions)),
  target: z.int().min(0).max(1e13),
  enabled: z.literal(true),
})

// Account records are client input. Only the rule definition is read here.
// Never use a browser's last reading, match, item text or reminder as evidence.
export function activeRules(input) {
  if (!Array.isArray(input) || input.length > 40) return []
  const rules = []
  for (const entry of input) {
    const checked = ruleSpec.safeParse(entry)
    if (!checked.success) continue
    const rule = checked.data
    if (!thresholdRule(rule.kind)) rule.target = 0
    else if (rule.kind !== 'stockBelow' && !rule.target) continue
    if (!rules.some((r) => r.uid === rule.uid || sameRule(r, rule))) rules.push(rule)
  }
  return rules
}

const minute = 60_000
const week = 7 * 86400000
const maxAlertDelay = 15 * minute
const maxReminderDelay = 60 * minute
const rulePrefix = 'market.alerts.'
// A reminder deliberately repeats a historical value. A new alert needs a
// recent observation, and a new registration must still be in the queue.
function timely(event, at) {
  if (event.reminder) return event.dueAt >= at - maxReminderDelay
  return event.match.at >= at - maxAlertDelay && (event.rule.kind !== 'queue' || event.match.value > at)
}
export function createDeliveryStore(db, now = Date.now) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS dm_regions (
      user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      region TEXT NOT NULL, revision TEXT NOT NULL,
      checkedAt INTEGER, lastSent INTEGER, problem TEXT, PRIMARY KEY(user,region)
    );
    CREATE TABLE IF NOT EXISTS dm_rules (
      user TEXT NOT NULL, region TEXT NOT NULL, uid TEXT NOT NULL, state TEXT NOT NULL,
      PRIMARY KEY(user,region,uid),
      FOREIGN KEY(user,region) REFERENCES dm_regions(user,region) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS dm_matches (
      eventId TEXT PRIMARY KEY, user TEXT NOT NULL, region TEXT NOT NULL, uid TEXT NOT NULL,
      observed INTEGER NOT NULL, detail TEXT NOT NULL, dispatchId TEXT NOT NULL, reminder INTEGER DEFAULT 0,
      dueAt INTEGER, sendAfter INTEGER, attempts INTEGER DEFAULT 0, sentAt INTEGER,
      FOREIGN KEY(user,region,uid) REFERENCES dm_rules(user,region,uid) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS dm_rules_events ON dm_matches(user,region,uid);
    CREATE INDEX IF NOT EXISTS dm_recent ON dm_matches(user,region,observed DESC);
    CREATE INDEX IF NOT EXISTS dm_pending ON dm_matches(sendAfter);
  `)
  const record = db.prepare('SELECT value FROM records WHERE user=? AND key=?')
  function saved(user, key) {
    const row = record.get(user, key)
    return row && JSON.parse(row.value)
  }
  const enabled = db.prepare('SELECT revision,problem FROM dm_regions WHERE user=? AND region=?')
  const registrations =
    db.prepare(`SELECT d.user,d.region,d.revision,d.problem,u.name AS family,u.discord_id AS recipient
    FROM dm_regions d JOIN users u ON u.id=d.user WHERE u.discord_id IS NOT NULL`)
  const subscriptions = db.prepare(
    'SELECT region,checkedAt,lastSent,problem FROM dm_regions WHERE user=? ORDER BY region',
  )
  const rules = db.prepare('SELECT uid,state FROM dm_rules WHERE user=? AND region=?')
  const ruleKey = db.prepare('SELECT state FROM dm_rules WHERE user=? AND region=? AND uid=?')
  const insert = db.prepare('INSERT INTO dm_rules(user,region,uid,state) VALUES(?,?,?,?)')
  const clear = db.prepare('DELETE FROM dm_rules WHERE user=? AND region=? AND uid=?')
  const persist = db.prepare('UPDATE dm_rules SET state=? WHERE user=? AND region=? AND uid=?')
  const addEvent =
    db.prepare(`INSERT INTO dm_matches(eventId,user,region,uid,observed,detail,dispatchId,dueAt,sendAfter)
    VALUES(?,?,?,?,?,?,?,?,?)`)
  const visible = db.prepare(`SELECT uid,eventId,detail,sentAt,reminder,dueAt FROM dm_matches
    WHERE user=? AND region=? AND sentAt IS NOT NULL AND (observed>=? OR dueAt>=?)
    ORDER BY dueAt IS NULL, dueAt, observed DESC LIMIT 140`)
  const pending = db.prepare(`SELECT eventId,uid,detail,dispatchId,reminder,attempts,dueAt FROM dm_matches
    WHERE user=? AND region=? AND sendAfter <= ? AND
    ((reminder=1 AND dueAt>=?) OR (reminder=0 AND observed>=?))
    ORDER BY dueAt,observed,eventId LIMIT 40`)
  const find = db.prepare(
    'SELECT uid,observed,reminder,dueAt FROM dm_matches WHERE eventId=? AND user=? AND region=? AND sentAt IS NOT NULL',
  )
  const dispatch = db.prepare(
    'SELECT dispatchId FROM dm_matches WHERE eventId=? AND user=? AND region=? AND sendAfter IS NOT NULL',
  )
  const cancel = db.prepare(
    'UPDATE dm_matches SET dueAt=NULL,sendAfter=NULL,dispatchId=? WHERE user=? AND region=? AND uid=? AND reminder=1 AND dueAt IS NOT NULL',
  )
  const reschedule = db.prepare(
    'UPDATE dm_matches SET reminder=1,dueAt=?,sendAfter=?,attempts=0,dispatchId=? WHERE eventId=?',
  )
  const complete = db.prepare(
    'UPDATE dm_matches SET sentAt=?,dueAt=NULL,sendAfter=NULL WHERE eventId=? AND dispatchId=?',
  )
  const retry = db.prepare(
    'UPDATE dm_matches SET attempts=attempts+1,sendAfter=?,dueAt=? WHERE eventId=? AND dispatchId=?',
  )
  const status = db.prepare(
    'UPDATE dm_regions SET problem=?,lastSent=coalesce(?,lastSent) WHERE user=? AND region=? AND revision=?',
  )
  const disabled = (problem) => problem === 'blocked' || problem === 'configuration'
  const active = ({ user, region, revision }) => {
    const row = enabled.get(user, region)
    return row?.revision === revision && !disabled(row?.problem)
  }
  function reconcile(user, region) {
    const current = activeRules(saved(user, rulePrefix + region))
    const result = []
    for (const entry of rules.all(user, region)) {
      const state = JSON.parse(entry.state)
      if (!current.some((r) => r.uid === entry.uid && sameRule(state, r))) clear.run(user, region, entry.uid)
      else result.push(state)
    }
    for (const rule of current) {
      if (result.some((r) => r.uid === rule.uid)) continue
      insert.run(user, region, rule.uid, JSON.stringify(rule))
      result.push(rule)
    }
    return result
  }
  // Run inside the account write transaction. Pausing and re-enabling a rule
  // between polls must not resurrect a queued message or an old reminder.
  function recordSaved(user, key) {
    if (!key.startsWith(rulePrefix)) return
    const region = key.slice(rulePrefix.length)
    if (enabled.get(user, region)) reconcile(user, region)
  }
  function enable(user, region) {
    const row = enabled.get(user, region)
    if (!row || disabled(row.problem)) {
      db.prepare('INSERT OR REPLACE INTO dm_regions(user,region,revision) VALUES(?,?,?)').run(
        user,
        region,
        randomUUID(),
      )
    }
    reconcile(user, region)
  }
  function disable(user, region) {
    db.prepare('DELETE FROM dm_regions WHERE user=? AND region=?').run(user, region)
  }
  function details(user, region) {
    const regions = subscriptions.all(user)
    if (!regions.some((row) => row.region === region)) return { regions, matches: [] }
    const current = activeRules(saved(user, rulePrefix + region))
    const at = now()
    const matches = []
    for (const row of visible.all(user, region, at - week, at - maxReminderDelay)) {
      const { uid, eventId, detail, sentAt, reminder, dueAt } = row
      const { rule, match } = JSON.parse(detail)
      if (!current.some((r) => r.uid === uid && sameRule(rule, r))) continue
      const remindAt = reminder && dueAt >= at - maxReminderDelay ? dueAt : null
      matches.push({ eventId, rule, match, sentAt, remindAt, canReschedule: match.at >= at - week })
    }
    return { regions, matches }
  }
  function schedule(user, region, eventId, minutes) {
    const row = enabled.get(user, region)
    if (!row || disabled(row.problem)) return false
    reconcile(user, region)
    const event = find.get(eventId, user, region)
    if (!event || (minutes ? event.observed < now() - week : !event.reminder || !event.dueAt)) return false
    // A replacement reminder supersedes only another one for this same rule.
    cancel.run(randomUUID(), user, region, event.uid)
    if (minutes) {
      const due = now() + minutes * minute
      reschedule.run(due, due, randomUUID(), eventId)
    }
    return true
  }
  function observe(sub, previous, next, name) {
    if (previous === next || !active(sub)) return
    const { user, region } = sub
    const snapshot = ruleKey.get(user, region, previous.uid)
    if (snapshot?.state !== JSON.stringify(previous)) return
    persist.run(JSON.stringify(next), user, region, next.uid)
    const match = latestMatch(next)
    if (!match || match.at === previous.firedAt || !name) return
    const { kind, target, id, sid } = next
    const detail = { rule: { id, sid, name, kind, target }, match }
    const at = now()
    addEvent.run(randomUUID(), user, region, next.uid, match.at, JSON.stringify(detail), randomUUID(), at, at)
  }
  function batches() {
    return registrations
      .all()
      .filter((s) => !disabled(s.problem))
      .map((s) => ({
        ...s,
        rules: reconcile(s.user, s.region),
        locale: saved(s.user, 'navigation.locale') ?? 'en-US',
      }))
  }
  function checked({ user, region, revision }, at) {
    db.prepare('UPDATE dm_regions SET checkedAt=? WHERE user=? AND region=? AND revision=?').run(
      at,
      user,
      region,
      revision,
    )
  }
  function outgoing({ user, region }) {
    const at = now()
    return pending
      .all(user, region, at, at - maxReminderDelay, at - maxAlertDelay)
      .map(({ detail, reminder, ...row }) => ({ ...row, reminder: !!reminder, ...JSON.parse(detail) }))
      .filter((e) => timely(e, at))
  }
  function current(sub, events) {
    if (!active(sub)) return false
    const { user, region } = sub
    const latest = activeRules(saved(user, rulePrefix + region))
    return events.every(
      (e) =>
        timely(e, now()) &&
        latest.some((r) => r.uid === e.uid && sameRule(r, e.rule)) &&
        dispatch.get(e.eventId, user, region)?.dispatchId === e.dispatchId,
    )
  }
  function success(sub, events) {
    for (const event of events) complete.run(now(), event.eventId, event.dispatchId)
    status.run(null, now(), sub.user, sub.region, sub.revision)
  }
  function failure(sub, events, reason, delay) {
    const temporary = !disabled(reason)
    let retrying = false
    for (const event of events) {
      const again = temporary && event.attempts < 2
      retrying ||= again
      retry.run(again ? now() + delay : null, again ? event.dueAt : null, event.eventId, event.dispatchId)
    }
    status.run(temporary ? (retrying ? 'retrying' : 'failed') : reason, null, sub.user, sub.region, sub.revision)
  }
  function prune() {
    const at = now()
    db.prepare('UPDATE dm_matches SET dueAt=NULL,sendAfter=NULL WHERE reminder=1 AND dueAt<?').run(
      at - maxReminderDelay,
    )
    db.prepare(
      `DELETE FROM dm_matches WHERE
      (sentAt IS NULL AND (sendAfter IS NULL OR observed<?)) OR (observed<? AND dueAt IS NULL)`,
    ).run(at - maxAlertDelay, at - week)
    // Keep at most one digest of unsent observations per subscription.
    // An explicitly requested reminder is held separately from either cap.
    db.exec(`DELETE FROM dm_matches WHERE eventId IN (
      SELECT eventId FROM (SELECT eventId, sentAt, ROW_NUMBER() OVER (
        PARTITION BY user,region,sentAt IS NULL ORDER BY observed DESC,eventId) AS position
      FROM dm_matches WHERE sentAt IS NULL OR dueAt IS NULL)
      WHERE position > CASE WHEN sentAt IS NULL THEN 40 ELSE 100 END);
      UPDATE dm_regions SET problem='failed' WHERE problem='retrying' AND NOT EXISTS (
        SELECT 1 FROM dm_matches m WHERE m.user=dm_regions.user AND m.region=dm_regions.region
        AND m.attempts>0 AND m.sendAfter IS NOT NULL)`)
    return !!db.prepare('SELECT 1 FROM dm_matches LIMIT 1').get()
  }
  return {
    enable,
    disable,
    details,
    schedule,
    batches,
    active,
    reconcile,
    recordSaved,
    observe,
    checked,
    outgoing,
    current,
    success,
    failure,
    prune,
  }
}
