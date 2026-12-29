import { reportSchema } from '../src/features/grind/session.ts'
import { classNames } from '../src/lib/classes.ts'
import { outsideClockLimit } from '../src/lib/clockSkew.ts'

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

  // Publish only the ranking choice. Never record the device time or why a player selected it.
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
  // The application uses one SQLite writer. Keep the lookup and insert synchronous.
  db.prepare("INSERT INTO entries VALUES (?,?,'grind',?,?,?)").run(id, userId, region, sanitized, now)
  return res.status(201).json({ id })
}
