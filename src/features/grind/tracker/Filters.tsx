import { useState } from 'react'
import {
  FaArrowRotateLeft,
  FaCalendar,
  FaCheck,
  FaChevronDown,
  FaFilter,
  FaFire,
  FaFlask,
  FaMagnifyingGlass,
  FaUser,
} from 'react-icons/fa6'
import { Popover, ToggleGroup } from 'radix-ui'
import { Command } from 'cmdk'
import { Input } from '@/components/ui'
import { Action, Choice, ClassArt, FigureInput, Sheet, Tip } from './controls'
import { allRuns, hasFilters, startDate, type TrackerFilters } from './stats'
import { trackerClasses } from './locations'
import type { ReactNode } from 'react'

const specOptions = [{ label: 'Unspecific Spec', value: '' }, 'Awakening', 'Succession']
const ranges: [string, number][] = [
  ['All', 0],
  ['7d', 7],
  ['14d', 14],
  ['30d', 30],
  ['90d', 90],
  ['180d', 180],
  ['1y', 365],
  ['2y', 730],
]
const spotRanges: [string, number][] = [
  ['Today', -1],
  ['7d', 7],
  ['14d', 14],
  ['30d', 30],
  ['90d', 90],
  ['6m', 182],
  ['1y', 365],
  ['All', 0],
]
export function periodChange(days: number, now = Date.now()): Partial<TrackerFilters> {
  return { days, from: days ? startDate(days < 0 ? 0 : days, now) : '2021-01-01', until: '2030-01-01' }
}
function FilterClass({ value, choose }: { value: string; choose: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen} modal>
      <Popover.Trigger asChild>
        <Action className="gt-filter-choice" small aria-label="Class">
          {value || 'Unspecific Class'}
          <FaChevronDown />
        </Action>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="gt-skin gt-class-popup" sideOffset={0} collisionPadding={8}>
          <Command label="Class" loop>
            <Command.Input placeholder={value || 'Unspecific Class'} aria-label="Find a class" autoFocus />
            <Command.List>
              <Command.Empty className="gt-no-results">No classes found</Command.Empty>
              {['', ...trackerClasses].map((name) => (
                <Command.Item
                  key={name}
                  value={name || 'Unspecific Class'}
                  onSelect={() => {
                    choose(name)
                    setOpen(false)
                  }}
                >
                  {name ? <ClassArt name={name} size={22} /> : <FaUser size={16} />}
                  {name || 'Unspecific Class'}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
export function PeriodInputs({
  value,
  onChange,
  spot = false,
}: {
  value: Pick<TrackerFilters, 'days' | 'from' | 'until'>
  onChange: (v: Partial<TrackerFilters>) => void
  spot?: boolean
}) {
  return (
    <div className="gt-period-inputs">
      <span className="gt-filter-label">
        <FaCalendar />
        Time Range
      </span>
      <ToggleGroup.Root
        type="single"
        className="gt-range-choices"
        aria-label="Time range"
        value={String(value.days)}
        onValueChange={(v) => {
          if (v)
            onChange(
              spot
                ? { ...periodChange(+v), ...(+v === 0 ? { from: '2015-01-01' } : {}), until: '2050-01-01' }
                : periodChange(+v),
            )
        }}
      >
        {(spot ? spotRanges : ranges).map(([label, days]) => (
          <ToggleGroup.Item key={label} value={String(days)}>
            {label}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
      <div className="gt-period-dates">
        {!spot && <span>Custom Range</span>}
        <div>
          <Input
            label="Start Date"
            type="date"
            min="2000-01-01"
            max="2200-01-01"
            value={value.from}
            onChange={(e) => onChange({ days: 'custom', from: e.target.value })}
          />
          <Input
            label="End Date"
            type="date"
            min="2000-01-01"
            max="2200-01-01"
            value={value.until}
            onChange={(e) => onChange({ days: 'custom', until: e.target.value })}
          />
        </div>
      </div>
    </div>
  )
}
type BuffOption = { key: string; name: string; icon: ReactNode }
export default function Filters({
  value,
  apply,
  close,
  spot = false,
  shared = false,
  buffs = [],
  played = [],
}: {
  played?: string[]
  value: TrackerFilters
  apply: (v: TrackerFilters) => void
  close: () => void
  spot?: boolean
  shared?: boolean
  buffs?: BuffOption[]
}) {
  const [draft, setDraft] = useState<TrackerFilters>(() =>
    spot && !hasFilters(value) ? { ...value, on: false } : value,
  )
  function update(patch: Partial<TrackerFilters>) {
    setDraft((v) => ({ ...v, ...patch }))
  }
  const count =
    Number(!!draft.classes.length) +
    Number(!!draft.spec) +
    Number(!!draft.days) +
    Number(draft.agris !== 'all') +
    Number(!!draft.note) +
    draft.include.length +
    draft.exclude.length
  const invalidDate = !draft.from || !draft.until || draft.from > draft.until
  const invalidAgris =
    draft.agris === 'with' &&
    ((draft.agrisMin ?? 0) > (draft.agrisMax ?? Infinity) ||
      (draft.agrisMax ?? 0) > 10000000 ||
      (draft.agrisMin ?? 0) > 10000000)
  const invalid = draft.on && (invalidDate || invalidAgris)
  const period = <PeriodInputs value={draft} onChange={update} spot={spot} />
  return (
    <Sheet
      title={spot ? 'Filter Sessions' : 'Filters'}
      className={'gt-filter-dialog ' + (spot ? 'gt-spot-filter' : '')}
      icon={<FaFilter color="var(--blue)" />}
      close={close}
      actions={
        spot ? (
          <ToggleGroup.Root
            className="gt-pair"
            type="single"
            aria-label="Use session filters"
            value={draft.on ? 'on' : 'off'}
            onValueChange={(v) => v && update({ on: v === 'on' })}
          >
            <ToggleGroup.Item value="on">ON</ToggleGroup.Item>
            <ToggleGroup.Item value="off">OFF</ToggleGroup.Item>
          </ToggleGroup.Root>
        ) : null
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (invalid) return
          apply(draft)
          close()
        }}
      >
        <div className="gt-sheet-inner">
          {spot ? (
            <fieldset disabled={!draft.on} className="gt-filter-grid">
              <div className="gt-stack">
                <span className="gt-filter-label">
                  <FaFlask />
                  Buffs
                </span>
                <div className="gt-filter-buffs">
                  <div>
                    {buffs.map((b) => {
                      const state = draft.include.includes(b.key)
                        ? 'include'
                        : draft.exclude.includes(b.key)
                          ? 'exclude'
                          : 'neutral'
                      return (
                        <Tip key={b.key} text={b.name}>
                          <button
                            type="button"
                            aria-label={b.name + ' · ' + state}
                            data-buff-state={state}
                            onClick={() => {
                              const include = draft.include.filter((id) => id !== b.key),
                                exclude = draft.exclude.filter((id) => id !== b.key)
                              if (state === 'neutral') include.push(b.key)
                              if (state === 'include') exclude.push(b.key)
                              update({ include, exclude })
                            }}
                          >
                            {b.icon}
                          </button>
                        </Tip>
                      )
                    })}
                  </div>
                  <small>
                    <span className="gt-good">Green</span> = Include, <span className="gt-bad">Red</span> = Exclude
                  </small>
                </div>
              </div>
              <div className="gt-stack">
                <span className="gt-filter-label">
                  <FaUser />
                  Class
                </span>
                <ToggleGroup.Root
                  className="gt-class-grid"
                  type="multiple"
                  value={draft.classes}
                  onValueChange={(classes) => update({ classes })}
                >
                  {trackerClasses.map((c) => (
                    <Tip text={c} key={c}>
                      <ToggleGroup.Item value={c} aria-label={c} data-played={played.includes(c)}>
                        <ClassArt name={c} size={40} />
                      </ToggleGroup.Item>
                    </Tip>
                  ))}
                </ToggleGroup.Root>
              </div>
              <div className="gt-stack">
                <span className="gt-filter-label">
                  <FaFire />
                  Agris Filter
                </span>
                <div className="gt-agris-wrap">
                  <ToggleGroup.Root
                    className="gt-range-choices gt-agris-range"
                    type="single"
                    value={draft.agris}
                    onValueChange={(v) => v && update({ agris: v as TrackerFilters['agris'] })}
                  >
                    {['All', 'With Agris', 'Without Agris'].map((l, i) => (
                      <ToggleGroup.Item value={['all', 'with', 'without'][i]} key={l}>
                        {l}
                      </ToggleGroup.Item>
                    ))}
                  </ToggleGroup.Root>
                  {draft.agris === 'with' && (
                    <div className="gt-agris-limits">
                      <label>
                        Agris Min
                        <FigureInput
                          label="Agris Min"
                          max={10000000}
                          placeholder=""
                          value={draft.agrisMin ?? 0}
                          onChange={(v) => update({ agrisMin: v || undefined })}
                        />
                      </label>
                      <label>
                        Agris Max
                        <FigureInput
                          label="Agris Max"
                          max={10000000}
                          placeholder=""
                          value={draft.agrisMax ?? 0}
                          onChange={(v) => update({ agrisMax: v || undefined })}
                        />
                      </label>
                    </div>
                  )}
                </div>
                {shared ? (
                  <p className="gt-public-context">Buff and Agris filters only match reports with shared bonuses.</p>
                ) : (
                  <>
                    <label className="gt-filter-label" htmlFor="gt-run-note">
                      <FaMagnifyingGlass />
                      Search Notes
                    </label>
                    <div className="gt-note-wrap">
                      <Input
                        id="gt-run-note"
                        value={draft.note}
                        placeholder="Search in notes..."
                        onChange={(e) => update({ note: e.target.value })}
                      />
                    </div>
                  </>
                )}
              </div>
              {period}
            </fieldset>
          ) : (
            <>
              <div className="gt-stack">
                <span className="gt-filter-label">
                  <FaUser />
                  Class
                </span>
                <FilterClass
                  value={draft.classes[0] ?? ''}
                  choose={(v) => update({ classes: v ? [v] : [], spec: v ? draft.spec : '' })}
                />
                <Choice
                  label="Specialization"
                  value={draft.spec}
                  onChange={(spec) => update({ spec })}
                  options={specOptions}
                  disabled={!draft.classes.length}
                />
              </div>
              {period}
            </>
          )}
          {!spot && !!count && (
            <div className="gt-filter-count">
              {count} filter(s) active
              <button type="button" onClick={() => setDraft(allRuns())}>
                Clear All
              </button>
            </div>
          )}
          {invalid && (
            <span className="gt-bad" role="alert">
              {invalidDate
                ? 'Choose an end date on or after the start date.'
                : 'Check the minimum and maximum Agris points.'}
            </span>
          )}
        </div>
        <div className="gt-sheet-actions">
          <Action
            small
            onClick={() =>
              setDraft(spot ? { ...allRuns(), from: '2015-01-01', until: '2050-01-01', on: draft.on } : allRuns())
            }
          >
            <FaArrowRotateLeft /> Reset
          </Action>
          <Action small tone="blue" type="submit" disabled={invalid}>
            <FaCheck /> Apply
          </Action>
        </div>
      </form>
    </Sheet>
  )
}
