import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { readSaved, useAuth, useProfile } from '@/lib/state'
import { useNavigationLanguage } from '@/lib/navigation'
import { useItemLabels } from '@/lib/itemLabels'
import { runAlertOnce } from '../boss/receipts'
import { alertMessage, marketText } from './messages'
import { enhance, itemPath, registrationPath, type Registration, type Source, type Variant } from './model'
import {
  latestMatch,
  marketReadings,
  sameRule,
  scheduledReminder,
  scheduleReminder,
  type Alert,
  type MarketMatch,
} from './conditions'

export function useMatchDelivery({
  region,
  rules,
  setRules,
  quotes,
  queue,
  desktop,
}: {
  region: string
  rules: Alert[]
  setRules: Dispatch<SetStateAction<Alert[]>>
  quotes?: Source<Variant[]>
  queue?: Source<Registration[]>
  desktop: boolean
}) {
  const navigate = useNavigate()
  const owner = useProfile()?.id
  const { locale } = useNavigationLanguage()
  const { names, loading } = useItemLabels(rules.some((a) => a.enabled))
  const [wake, checkTime] = useState(0)
  const remind = useCallback(
    (rule: Alert, minutes: number) => {
      if (useAuth.getState().profile?.id !== owner) return
      let changed = false
      setRules((previous) => {
        const next = previous.map((current) => {
          if (current.uid !== rule.uid || current.firedAt !== rule.firedAt || !sameRule(current, rule)) return current
          const update = scheduleReminder(current, minutes)
          changed = changed || update !== current
          return update
        })
        return changed ? next : previous
      })
      if (changed) toast.success(minutes ? 'Reminder set' : 'Reminder cancelled')
      else toast.info('That match has changed. Check the latest alerts.')
    },
    [owner, setRules],
  )
  useEffect(() => {
    if (!rules.length || loading) return
    const now = Date.now()
    const readings = marketReadings(quotes, queue, now)
    const words = marketText(locale)
    const show = (a: Alert, match: MarketMatch, due?: number) => {
      const tag = ['market', region, a.uid, match.at, due ?? 'match'].join(':')
      void runAlertOnce(tag, () => {
        if (useAuth.getState().profile?.id !== owner) return
        const list = readSaved<Alert[]>('market.alerts.' + region, [])
        if (!Array.isArray(list) || !list.some((r) => r?.enabled && r.uid === a.uid && r.firedAt && sameRule(a, r)))
          return
        const name = names?.[a.id] ?? a.name
        const label = (a.sid ? enhance(a.sid, undefined, a.name) + ' ' : '') + name
        const title = (due ? words.reminder + ' · ' : '') + region + ' · ' + label
        const { body } = alertMessage(a, match, locale)
        const destination = a.kind === 'queue' ? registrationPath(a.id, a.sid) : itemPath(a.id, a.sid)
        const go = () => {
          if (readSaved('region', 'EU') !== region) {
            toast.info('Select PC ' + region + ' to view this match.')
            return
          }
          navigate(destination)
        }
        toast(title, {
          description: body,
          className: 'cc-market-toast',
          id: tag,
          duration: 12_000,
          action: { label: a.kind === 'queue' ? words.viewQueue : words.item, onClick: go },
          ...(!due ? { cancel: { label: words.remind + ' · 15 min', onClick: () => remind(a, 15) } } : {}),
        })
        if (desktop)
          try {
            const message = new Notification(title, { body, tag })
            message.onclick = () => {
              window.focus()
              go()
              message.close()
            }
          } catch {
            toast.warning('This browser only supports in-page alerts.', { id: 'mk-notifications' })
          }
      })
    }
    let soonest = Infinity
    const next = rules.map((a) => {
      let updated = readings(a)
      const match = latestMatch(updated)
      if (match && match.at !== a.firedAt) show(updated, match)
      const reminder = scheduledReminder(updated)
      if (reminder) {
        if (reminder.dueAt <= now) {
          show(updated, reminder, reminder.dueAt)
          updated = scheduleReminder(updated, 0)
        } else soonest = Math.min(soonest, reminder.dueAt)
      }
      return updated
    })
    if (next.some((rule, i) => rule !== rules[i])) setRules(next)
    if (!Number.isFinite(soonest)) return
    const wakeUp = () => checkTime((n) => n + 1)
    const timeout = window.setTimeout(wakeUp, Math.min(60_000, Math.max(1, soonest - now)))
    document.addEventListener('visibilitychange', wakeUp)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', wakeUp)
    }
  }, [rules, quotes, queue, region, owner, desktop, setRules, locale, names, loading, wake, remind, navigate])
  return { remind, names }
}
