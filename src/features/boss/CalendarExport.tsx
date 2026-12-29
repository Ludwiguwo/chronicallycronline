import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'
import { Button, Check, Modal, Select } from '@/components/ui'
import { toggleValue, useAlarmSettings } from './alarms'
import { bossCalendar, selectedSchedule, utcStamp, type ExportRange } from './calendar'
import { alarmMinutes, bossNames, day, type Spawn } from './schedule'
import { BossFace, places, type Clock } from './ui'

const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' })

export function downloadCalendar(spawns: Spawn[], region: string, leads: number[] = []) {
  if (!spawns.length) return false
  try {
    const calendar = bossCalendar(region, spawns, places, leads, Date.now())
    const url = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'bdo-' + region + '-' + utcStamp(spawns[0].at) + '.ics'
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    link.click()
    return true
  } catch {
    toast.error('The calendar could not be downloaded in this browser.')
    return false
  }
}

export default function CalendarExport({
  clock,
  monday,
  now,
  shownWeek,
  filter,
  close,
}: {
  clock: Clock
  monday: number
  now: number
  shownWeek: boolean
  filter: string
  close: () => void
}) {
  const { settings } = useAlarmSettings()
  const [range, setRange] = useState<ExportRange>(shownWeek ? 'week' : '7')
  const [selected, setSelected] = useState<string[]>(() =>
    filter === 'all' ? bossNames : filter === 'alerts' ? settings.selected : [filter],
  )
  const [leads, setLeads] = useState<number[]>([])
  const { region, zone } = clock
  const result = useMemo(
    () => selectedSchedule({ region, zone, monday, now, range, selected }),
    [region, zone, monday, now, range, selected],
  )
  const last = result.spawns.at(-1)
  const all = selected.length === bossNames.length
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      title="Export boss schedule"
      className="bo-wide-modal bo-export"
      description={
        'PC ' + region + ' · Calendar apps convert spawn times to your time zone. Simultaneous bosses share one event.'
      }
    >
      <div className="stack">
        <Select
          label="Date range"
          value={range}
          onChange={(v) => setRange(v as ExportRange)}
          options={[
            {
              value: 'week',
              label: 'Displayed week · ' + date.format(monday) + ' – ' + date.format(monday + 6 * day),
            },
            { value: '7', label: 'Next 7 days' },
            { value: '28', label: 'Next 4 weeks' },
            { value: '84', label: 'Next 12 weeks' },
          ]}
        />
        <div>
          <div className="bo-between bo-subheading">
            <span>
              Bosses · {selected.length}/{bossNames.length}
            </span>
            <div className="row">
              <Button
                size="sm"
                variant="ghost"
                className="bo-link"
                disabled={!settings.selected.length}
                onClick={() => setSelected(settings.selected)}
              >
                Use alert selection
              </Button>
              <Button size="sm" variant="ghost" className="bo-link" onClick={() => setSelected(all ? [] : bossNames)}>
                {all ? 'Clear all' : 'Select all'}
              </Button>
            </div>
          </div>
          <div className="bo-export-names">
            {bossNames.map((name) => (
              <Check
                key={name}
                checked={selected.includes(name)}
                onChange={() => setSelected(toggleValue(selected, name))}
                label={
                  <span className="bo-line">
                    <BossFace name={name} size={23} />
                    {name}
                  </span>
                }
              />
            ))}
          </div>
        </div>
        <div>
          <div className="bo-between bo-subheading">
            <span>Calendar reminders · {leads.length || 'Off'}</span>
            <Button
              size="sm"
              variant="ghost"
              className="bo-link"
              onClick={() => setLeads(leads.length ? [] : settings.leads)}
            >
              {leads.length ? 'Clear reminders' : 'Use alert times'}
            </Button>
          </div>
          <div className="bo-leads">
            {alarmMinutes.map((n) => (
              <Button
                size="sm"
                key={n}
                className={clsx(leads.includes(n) && 'bo-picked')}
                aria-pressed={leads.includes(n)}
                onClick={() => setLeads(toggleValue(leads, n))}
              >
                {n === 0 ? 'On spawn' : n + ' min'}
              </Button>
            ))}
          </div>
        </div>
        <div className="bo-note">
          This file is a snapshot. Re-export after schedule changes. Some calendar apps may ignore reminders.
        </div>
        <div className="bo-between bo-export-foot">
          <div role="status">
            <strong>{result.count === 1 ? '1 event' : result.count + ' events'}</strong>
            <span className="bo-note">
              {last
                ? clock.stamp(result.spawns[0].at) + ' – ' + clock.stamp(last.at)
                : 'Select at least one boss with a scheduled spawn.'}
            </span>
          </div>
          <Button
            variant="primary"
            disabled={!result.count}
            onClick={() => {
              if (downloadCalendar(result.spawns, region, leads)) close()
            }}
          >
            <Download size={15} />
            Download .ics
          </Button>
        </div>
      </div>
    </Modal>
  )
}
