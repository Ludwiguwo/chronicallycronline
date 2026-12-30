import { reportSchema } from '../src/features/grind/session.ts'
import { buffMap } from '../src/features/grind/tracker/rate.ts'
import { classNames } from '../src/lib/classes.ts'
import { outsideClockLimit } from '../src/lib/clockSkew.ts'
import { duringGrace } from '../src/features/grind/rounds.ts'
import locations from '../src/features/grind/tracker/data/routes.json' with { type: 'json' }

function consistentScore(data) {
  const { league } = data
  if (!league) return true
  if (!['pve', 'life'].includes(data.mode) || !league.silver) return false
  // Only public catalog codes can enter an optional breakdown. A report
  // without this opt-in contains the reviewed score and no individual drops.
  const zones = Object.values(locations.spots).filter(([mode, spot]) => mode === data.mode && spot === data.spot)
  if (!zones.length) return false
  // A custom buff ID can contain a personal label. Only the built-in choices are public.
  if (league.bonuses?.buffs.some((key) => !buffMap.has(key))) return false
  if (!league.drops) return true
  if (league.drops.some((d) => !d.value || d.value > d.quantity * 200_000_000)) return false
  if (league.drops.reduce((sum, d) => sum + d.value, 0) !== league.silver) return false
  return zones.some((zone) => league.drops.every((d) => zone[8].includes(d.key) || zone[9].includes(d.key)))
}

// Report keys are public nonces. They are intentionally independent of private journal IDs.
export function acceptReport(db, req, res, id) {
  const { userId, submittedAt, data, region, unranked = false } = req.body ?? {}
  if (userId !== req.account.id)
    return res.status(401).json({ message: 'The signed-in player changed. Reopen this report to review it.' })
  if (typeof unranked !== 'boolean')
    return res.status(400).json({ message: 'Choose whether this report counts in the league.' })
  if (!unranked && !Number.isSafeInteger(submittedAt))
    return res.status(400).json({ message: 'Reopen your report and check the time on this device.' })
  const now = Date.now()
  if (!unranked && outsideClockLimit(submittedAt - now))
    return res.status(409).json({
      code: 'clock',
      message: 'Your device and the site clock differ by more than three minutes. Check your time and try again.',
    })

  // Public reads tolerate older data. New writes must be usable by today's leaderboard.
  const report = reportSchema.safeParse(data)
  if (
    !report.success ||
    (report.data.className && !classNames.includes(report.data.className)) ||
    (data.creator !== undefined && !report.data.creator)
  )
    return res
      .status(400)
      .json({ message: 'Review the session values, class and optional creator link before publishing.' })

  if (unranked) delete report.data.league
  if (!consistentScore(report.data))
    return res.status(400).json({ message: 'Review the Grind silver value, listed drops and shared bonuses.' })
  // Never record the device time or why a player selected the ranking choice.
  const sanitized = JSON.stringify(unranked ? { ...report.data, unranked: true } : report.data)
  const previous = db
    .prepare(
      `
    SELECT id, data FROM entries
    WHERE kind='grind' AND user=? AND region=? AND json_extract(data, '$.key')=?
    ORDER BY created DESC LIMIT 1
  `,
    )
    .get(userId, region, report.data.key)
  if (previous) {
    if (previous.data === sanitized) return res.json({ id: previous.id })
    return res
      .status(409)
      .json({ message: 'You already posted this report. Remove it in My reports before changing it.' })
  }
  if (report.data.league?.priorWeek && !duringGrace(now))
    return res
      .status(409)
      .json({ message: 'The previous week has closed. Reopen this report to review the current week.' })
  // The application uses one SQLite writer. Keep the lookup and insert synchronous.
  db.prepare("INSERT INTO entries VALUES (?,?,'grind',?,?,?)").run(id, userId, region, sanitized, now)
  return res.status(201).json({ id })
}
