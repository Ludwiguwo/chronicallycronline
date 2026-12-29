import { ChevronDown, ScanText, Swords } from 'lucide-react'
import { Collapsible } from 'radix-ui'
import { Input, Select } from '@/components/ui'
import { specializations } from '@/features/grind/session'
import { countdown, silver } from '@/lib/format'
import { ExpReader } from './ExpReader'
import { blankCombat, combatStats, percent, type Combat } from './combat'

const scrolls = ['Off', 'Level 1', 'Level 2'].map((label, i) => ({ label, value: String(i) }))
const specs = specializations.map((value) => ({ value, label: value || 'Unspecified' }))

export function CombatDetails({
  combat = blankCombat,
  save,
  seconds,
  startedAt,
  paused,
}: {
  combat?: Combat
  save: (v: Combat) => void
  seconds: number
  startedAt: number | null
  paused: boolean
}) {
  const { current, rate, rateKills, remaining } = combatStats(combat, seconds)
  const field = (key: Exclude<keyof Combat, 'spec' | 'scroll'>, label: string, max: number, step = 1) => {
    const min = key === 'level' ? 1 : 0
    return (
      <Input
        label={label}
        type="number"
        min={min}
        max={max}
        step={step}
        placeholder="0"
        value={combat[key] || ''}
        onChange={(e) => {
          const n = Math.max(min, Math.min(max, Number(e.target.value) || min))
          save({
            ...combat,
            ...(key === 'start' || key === 'level' || key === 'exp' ? { excluded: undefined } : {}),
            [key]: step === 1 ? Math.floor(n) : Math.round(n * 1e4) / 1e4,
          })
        }}
      />
    )
  }
  return (
    <section className="panel cr-details">
      <Collapsible.Root>
        <Collapsible.Trigger className="cr-collapsible">
          <Swords size={17} />
          Combat, EXP & drop rate
          <ChevronDown size={16} />
        </Collapsible.Trigger>
        <Collapsible.Content className="cr-more">
          <div className="cr-combat-grid">
            {field('level', 'Character level', 75)}
            {field('ap', 'AP', 9999)}
            {field('dp', 'DP', 9999)}
            <Select
              label="Specialization"
              options={specs}
              value={combat.spec}
              onChange={(v) => save({ ...combat, spec: v as Combat['spec'] })}
            />
            {field('kills', 'Monsters killed', 1e8)}
            {field('agris', 'Agris used', 1e7)}
            <Select
              label="Loot gauge"
              options={scrolls}
              value={String(combat.scroll)}
              onChange={(v) => save({ ...combat, scroll: Number(v) })}
            />
            {field('dropRate', 'Extra drop rate (%)', 10000, 0.0001)}
            {field('expBonus', 'EXP bonus (%)', 10000, 0.0001)}
            {field('start', 'Starting EXP (%)', 100, 0.0001)}
            {field('exp', 'EXP gained (%)', 100, 0.0001)}
            <div className="ui-field">
              <span>Next level</span>
              <strong>{current >= 100 ? 'Reached' : remaining === null ? '—' : countdown(remaining * 1000)}</strong>
            </div>
          </div>
          <div className="cr-combat-stats">
            <span>
              EXP / h <strong>{seconds ? percent(rate) : '—'}</strong>
            </span>
            <span>
              Kills / h <strong>{seconds ? silver(rateKills) : '—'}</strong>
            </span>
            <span>
              Level progress <strong>{percent(current)}</strong>
            </span>
          </div>
          {!!combat.excluded && (
            <p className="cc-note">
              Excluded progress · {percent(combat.excluded)}. Editing level, gain or start clears this offset.
            </p>
          )}
          <Collapsible.Root>
            <Collapsible.Trigger className="cr-collapsible cr-exp-trigger">
              <ScanText size={16} />
              EXP reader
              <ChevronDown size={16} />
            </Collapsible.Trigger>
            <Collapsible.Content>
              <ExpReader combat={combat} save={save} startedAt={startedAt} paused={paused} />
            </Collapsible.Content>
          </Collapsible.Root>
          <p className="cc-note">
            Enter percentage points gained at this level. The estimate assumes a constant rate. Starting EXP is used for
            this estimate only.
          </p>
        </Collapsible.Content>
      </Collapsible.Root>
    </section>
  )
}
