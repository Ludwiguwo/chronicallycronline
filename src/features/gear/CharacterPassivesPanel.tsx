import { ChevronDown, Minus, Plus, Trash2 } from 'lucide-react'
import { Collapsible, Toolbar } from 'radix-ui'
import { Button } from '@/components/ui'
import { guildFame } from './character'
import {
  classPassives,
  commonPassives,
  describePassive,
  guildPassives,
  learnableRanks,
  learnedRank,
  passiveEffects,
  passiveIcon,
  rankBonuses,
  setRanks,
  type Passive,
} from './characterPassives'
import { SpecializationTabs } from './CharacterControls'
import { StatEditor } from './EquipmentAdjustments'
import { Numeric, Source, Tip, usePlanner } from './shared'
import type { Stats } from './stats'

function PassiveTip({ stats, level, blocked }: { stats: Stats; level?: number; blocked?: boolean }) {
  const effects = passiveEffects(stats)
  return (
    <div className="char-passive-tip">
      {level !== undefined && (
        <div className="char-passive-level">
          Lv. Required:<b>{level}</b>
        </div>
      )}
      {effects.map(({ label, value, suffix }) => (
        <div key={label}>
          {label}:<b>{value}</b>
          {suffix}
        </div>
      ))}
      {!effects.length && !blocked && 'None'}
      {blocked && <div>Requires Succession</div>}
    </div>
  )
}

function PassiveHeader({ name, skills }: { name: string; skills: Passive[] }) {
  const { b, change } = usePlanner()
  const clearable = skills.some((p) => b.passives?.[p.key])
  const full = skills.every((p) => {
    const cap = learnableRanks(b, p)
    return !cap || learnedRank(b, p) === cap
  })
  return (
    <header className="char-panel-header">
      <h2>{name}</h2>
      <div>
        {clearable && (
          <Tip text={'Clear ' + name}>
            <Button
              className="char-action char-action-icon"
              size="icon"
              aria-label={'Clear ' + name}
              onClick={() => change({ passives: setRanks(b, skills, 0) })}
            >
              <Trash2 size={16} aria-hidden />
            </Button>
          </Tip>
        )}
        <Button
          size="sm"
          className="char-action"
          aria-label={'Enable all ' + name}
          disabled={full}
          onClick={() => change({ passives: setRanks(b, skills, 'max') })}
        >
          Enable All
        </Button>
      </div>
    </header>
  )
}

function GuildSkills() {
  const { b, change } = usePlanner()
  return (
    <section className="char-panel">
      <PassiveHeader name="Guild Passives" skills={guildPassives} />
      <div className="char-panel-body char-guild-skills">
        {guildPassives.map((p) => {
          const rank = learnedRank(b, p)
          return (
            <Toolbar.Root className="char-guild-skill" key={p.key} aria-label={p.name}>
              <Tip text={'Clear ' + p.name}>
                <Toolbar.Button asChild>
                  <Button
                    className="char-guild-clear"
                    size="icon"
                    aria-label={'Clear ' + p.name}
                    aria-pressed={!rank}
                    onClick={() => change({ passives: setRanks(b, [p], 0) })}
                  >
                    <Trash2 size={12} aria-hidden />
                  </Button>
                </Toolbar.Button>
              </Tip>
              {p.ranks.map((_, i) => {
                const label = p.name + ' ' + (i + 1)
                const total = rankBonuses(p, i + 1)
                const reward = describePassive(total)
                return (
                  <Tip key={i} text={describePassive(total, ': ')}>
                    <Toolbar.Button asChild>
                      <Button
                        className="char-guild-rank"
                        aria-pressed={i < rank}
                        aria-label={label + ' · ' + reward}
                        onClick={() => change({ passives: setRanks(b, [p], i + 1) })}
                      >
                        <img src={passiveIcon(p)} width={40} height={40} alt={p.name} />
                      </Button>
                    </Toolbar.Button>
                  </Tip>
                )
              })}
            </Toolbar.Root>
          )
        })}
      </div>
    </section>
  )
}

function GuildFame() {
  const { b, change } = usePlanner()
  const maximum = guildFame.at(-1)!.min
  return (
    <section className="char-panel" aria-label="Guild fame">
      <header className="char-panel-header">
        <h2>Guild Fame</h2>
        <div>
          <Tip text="Clear guild fame">
            <Button
              size="icon"
              className="char-action char-action-icon"
              aria-label="Clear guild fame"
              onClick={() => change({ fame: 0 })}
            >
              <Trash2 size={16} aria-hidden />
            </Button>
          </Tip>
          <Button
            size="sm"
            className="char-action"
            aria-label="Enable all guild fame"
            disabled={b.fame >= maximum}
            onClick={() => change({ fame: maximum })}
          >
            Enable All
          </Button>
        </div>
      </header>
      <div className="char-panel-body char-fame">
        {guildFame.map((f) => (
          <Button
            key={f.min}
            className="char-fame-row"
            aria-pressed={b.fame >= f.min}
            onClick={() => change({ fame: b.fame === f.min ? 0 : f.min })}
          >
            <span>{f.min / 1000}K</span>
            <span>{f.name}</span>
            <strong data-bonus={!!describePassive(f.stats)}>{describePassive(f.stats) || 'None'}</strong>
          </Button>
        ))}
        <div className="char-fame-manual">
          <Numeric
            label="Current fame"
            value={b.fame}
            min={-2000000}
            max={100000000}
            onChange={(fame) => change({ fame })}
          />
          <Source id={59}>Guild guide</Source>
        </div>
      </div>
    </section>
  )
}

function PassiveCard({ skill }: { skill: Passive }) {
  const { b, change } = usePlanner()
  const count = learnedRank(b, skill)
  const available = learnableRanks(b, skill)
  const blocked = skill.category === 'succession' && b.spec !== 'Succession'
  const next = skill.ranks[count]
  const learned = rankBonuses(skill, count)
  const summary = describePassive(learned)
  const update = (rank: number) => change({ passives: setRanks(b, [skill], rank) })
  return (
    <article className="char-passive" aria-label={skill.name}>
      <Tip item text={<PassiveTip stats={learned} blocked={blocked} />}>
        <Button
          variant="ghost"
          className="char-passive-art"
          aria-label={
            'Learn ' + skill.name + ' · ' + (summary || (blocked ? 'Requires Succession' : 'No ranks learned'))
          }
          aria-disabled={count >= available}
          onClick={() => {
            if (count < available) update(count + 1)
          }}
        >
          <img src={passiveIcon(skill)} width={42} height={42} alt={skill.name} />
        </Button>
      </Tip>
      <div>
        <h3>
          {skill.name}{' '}
          <small>
            {count} / {skill.ranks.length}
          </small>
        </h3>
        <Toolbar.Root className="char-ranks" aria-label={skill.name + ' ranks'}>
          {skill.ranks.map(({ level, reward }, i) => {
            const label = skill.name + ' ' + (i + 1) + ' · Lv. ' + level
            const gain = describePassive(reward)
            const locked = i >= available
            return (
              <Tip key={i} item text={<PassiveTip stats={reward} level={level} blocked={blocked} />}>
                <Toolbar.Button asChild>
                  <Button
                    className="char-rank"
                    aria-label={label + ' · ' + gain}
                    aria-disabled={locked}
                    aria-pressed={i < count}
                    onClick={() => {
                      if (!locked) update(i + 1)
                    }}
                  />
                </Toolbar.Button>
              </Tip>
            )
          })}
        </Toolbar.Root>
        <div className="char-rank-actions">
          <Button
            className="char-rank-minus"
            aria-label={'Decrease ' + skill.name}
            disabled={!count}
            onClick={() => update(count - 1)}
            size="icon"
          >
            <Minus size={17} strokeWidth={2.8} aria-hidden />
          </Button>
          <Button
            className="char-rank-plus"
            aria-label={'Increase ' + skill.name}
            disabled={count >= available}
            onClick={() => update(count + 1)}
            size="icon"
          >
            <Plus size={17} strokeWidth={2.8} aria-hidden />
          </Button>
          {next && !blocked && count >= available && <small>Lv. {next.level}</small>}
        </div>
      </div>
    </article>
  )
}

function ClassSkills() {
  const { b } = usePlanner()
  const skills = [...commonPassives, ...(classPassives[b.cls] ?? [])]
  return (
    <section className="char-panel">
      <PassiveHeader name="Class Passives" skills={skills} />
      <div className="char-panel-body char-class-skills">
        <SpecializationTabs />
        {(['common', 'class', 'succession'] as const).map((category) => {
          const group = skills.filter((p) => p.category === category)
          if (!group.length) return null
          return (
            <div
              className="char-passive-group"
              key={category}
              data-inactive={category === 'succession' && b.spec !== 'Succession'}
            >
              {group.map((p) => (
                <PassiveCard key={p.key} skill={p} />
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Adjustments() {
  const { b, change } = usePlanner()
  return (
    <Collapsible.Root className="char-panel char-more char-adjustments" defaultOpen={!!Object.keys(b.extra).length}>
      <Collapsible.Trigger asChild>
        <Button variant="ghost">
          Character &amp; manual bonuses <ChevronDown size={16} aria-hidden />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content className="char-more-content">
        <p>
          Record any unlisted bonuses or corrections. AP &amp; AAP changes your sheet and brackets. All AP changes
          combat totals only. Remove manual entries for skills you have already enabled above.
        </p>
        <StatEditor value={b.extra} max={100} onChange={(extra) => change({ extra })} />
      </Collapsible.Content>
    </Collapsible.Root>
  )
}

export function CharacterPassivesPanel() {
  return (
    <div className="char-passives">
      <div>
        <GuildSkills />
        <GuildFame />
      </div>
      <div>
        <ClassSkills />
        <Adjustments />
      </div>
    </div>
  )
}
