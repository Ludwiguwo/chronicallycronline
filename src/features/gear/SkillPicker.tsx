import { useState, type ReactNode } from 'react'
import { Command } from 'cmdk'
import { ArrowUpRight, Check as CheckIcon, Clock3, CornerDownLeft, Search } from 'lucide-react'
import { Button, Check, Modal, Tabs } from '@/components/ui'
import { suggestedTier } from './addons'
import {
  findSkill,
  hasSkillTiming,
  matchesStyle,
  searchSkills,
  skillSourceURL,
  skillSources,
  skillStyle,
  type SkillChoice,
  type SkillSource,
} from './skillCatalog'
import { usePlanner } from './shared'
import { SkillIcon } from './LoadoutIcons'
import { patchSkillForName, skillForName, skillKey } from './loadoutArtwork'
import './addon-picker.css'

export function SkillReference({ id, children }: { id: SkillSource; children?: ReactNode }) {
  return (
    <a
      className="gear-source"
      href={skillSourceURL(id)}
      target="_blank"
      rel="noopener noreferrer"
      title={'Pearl Abyss PC Asia · ' + skillSources[id]}
    >
      {children ?? skillSources[id]} <ArrowUpRight size={13} aria-hidden />
    </a>
  )
}

function timingText(skill: SkillChoice) {
  const values = []
  if (skill.seconds !== undefined) {
    values.push(skill.seconds === 0 ? 'No cooldown' : skill.seconds + 's cooldown')
  }
  if (skill.reusable === true) values.push('Usable during cooldown')
  if (skill.reusable === false) values.push('Locked during cooldown')
  const tier = suggestedTier(skill)
  if (tier) values.push((skill.tier ? 'Tier ' : 'Est. tier ') + tier)
  else if (skill.seconds !== undefined && skill.seconds >= 13) values.push('Tier 2 if reusable, else 3')
  return values.join(' · ')
}

// The editable name, tier and effects remain the complete saved state. Do not
// mutate a preset because new timing evidence or a different spec is displayed.
export function SkillEvidence({ index, setTier }: { index: number; setTier: (tier: number) => void }) {
  const { b } = usePlanner()
  const current = b.addons[index]
  const skill = findSkill(b.cls, current.skill)
  const known = skillForName(b.cls, current.skill)
  const artwork = patchSkillForName(b.cls, current.skill)
  if (!skill && known)
    return (
      <div className="gear-skill-evidence">
        <span className="muted">Skill catalog · Tier {known[1]}</span>
        {known[1] !== current.tier && (
          <Button
            size="sm"
            onClick={() => setTier(known[1])}
            aria-label={'Use tier ' + known[1] + ' for skill ' + (index + 1)}
          >
            Use tier {known[1]}
          </Button>
        )}
      </div>
    )
  if (!skill) return current.skill.trim() ? <small className="muted">Custom name · Check tier in game.</small> : null
  const tier = suggestedTier(skill)
  const compatible = matchesStyle(skill, b.cls, b.spec)
  return (
    <div className="gear-skill-evidence">
      <span className={compatible ? 'muted' : 'gear-highlight'}>
        {skill.style}
        {!compatible && ' · Different specialization'}
      </span>
      {hasSkillTiming(skill) && (
        <span className="gear-skill-time">
          <Clock3 size={13} aria-hidden />
          {skill.rank && 'Rank ' + skill.rank + ' · '}
          {timingText(skill)}
        </span>
      )}
      <SkillReference id={skill.source} />
      {artwork && (
        <a
          className="gear-source"
          href={'https://bdocodex.com/us/skill/' + artwork.id + '/'}
          target="_blank"
          rel="noopener noreferrer"
          title="Skill artwork and description"
        >
          BDO Codex <ArrowUpRight size={13} aria-hidden />
        </a>
      )}
      {compatible && tier !== undefined && current.tier !== tier && (
        <Button size="sm" onClick={() => setTier(tier)} aria-label={'Use tier ' + tier + ' for skill ' + (index + 1)}>
          Use tier {tier}
        </Button>
      )}
    </div>
  )
}

type PickerProps = {
  index: number
  onPick: (name: string) => void
  initialQuery: string
  close: () => void
}

export function SkillPicker(props: PickerProps) {
  const { b } = usePlanner()
  const { index, close } = props
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
      className="gear-skill-picker"
      title={b.cls + ' skills · Slot ' + (index + 1)}
      description="Choose a name. Your tier, effects and notes stay in place. Check add-on eligibility with a Skill Instructor."
    >
      <SkillPickerContent {...props} />
    </Modal>
  )
}

// Keep the searchable list independent of the portal and its focus trap.
export function SkillPickerContent({ index, onPick, initialQuery, close }: PickerProps) {
  const { b } = usePlanner()
  const [query, setQuery] = useState(initialQuery)
  const [allStyles, setAllStyles] = useState(false)
  const [timedOnly, setTimedOnly] = useState(false)
  const style = skillStyle(b.cls, b.spec)
  const choices = searchSkills(b.cls, b.spec, query, { allStyles, timedOnly })
  const current = findSkill(b.cls, b.addons[index].skill)
  const taken = b.addons.map((row, i) => (i === index ? undefined : findSkill(b.cls, row.skill)))
  const canSwitch = style === 'Awakening' || style === 'Succession'
  const hasTiming = searchSkills(b.cls, b.spec, '', { allStyles: true, timedOnly: true }).length > 0
  const hidden = choices.length === 0 && searchSkills(b.cls, b.spec, query, { allStyles: true }).length > 0
  const manual = query.trim()
  const repeated = b.addons.some((row, i) => i !== index && skillKey(row.skill) === skillKey(manual))
  return (
    <>
      <Command label="Search skills" loop shouldFilter={false}>
        <div className="gear-search">
          <Search size={16} aria-hidden />
          <Command.Input
            className="ui-input"
            value={query}
            onValueChange={setQuery}
            placeholder={'Search ' + b.cls + ' skills'}
            aria-label="Search skills"
            autoFocus
            maxLength={80}
          />
        </div>
        <div
          className="gear-between gear-skill-filters"
          onKeyDown={(e) => {
            // Let Radix operate the filter controls without accepting a command.
            if (e.key === 'Enter' || e.key.startsWith('Arrow')) e.stopPropagation()
          }}
        >
          {canSwitch ? (
            <Tabs
              aria-label="Skill specialization"
              value={allStyles ? 'all' : 'active'}
              onChange={(v) => setAllStyles(v === 'all')}
              options={[
                { label: style, value: 'active' },
                { label: 'All styles', value: 'all' },
              ]}
            />
          ) : (
            <b>{style}</b>
          )}
          {hasTiming && <Check label="Timing available" checked={timedOnly} onChange={setTimedOnly} />}
        </div>
        <Command.List label={b.cls + ' skill choices'}>
          {!choices.length && (
            <div className="gear-skill-empty muted" role="status">
              <b>No matching skills</b>
              <span>
                {hidden
                  ? 'Matching skills are hidden by the filters.'
                  : repeated
                    ? 'That name is already in your rotation.'
                    : 'Change the filters or type a custom name.'}
              </span>
            </div>
          )}
          {choices.map((skill) => {
            const used = taken.indexOf(skill)
            return (
              <Command.Item
                key={skill.name}
                value={skill.name}
                disabled={used >= 0}
                onSelect={() => onPick(skill.name)}
              >
                <SkillIcon cls={b.cls} skill={skill.name} size={31} />
                <span>
                  <b>{skill.name}</b>
                  <small>
                    {skill.style} · {skillSources[skill.source]}
                    {used >= 0 && ' · In slot ' + (used + 1)}
                  </small>
                </span>
                {hasSkillTiming(skill) && <small className="gear-skill-result-timing">{timingText(skill)}</small>}
                {used < 0 &&
                  (current === skill ? (
                    <CheckIcon size={16} aria-label="Selected" />
                  ) : (
                    <CornerDownLeft size={15} aria-hidden />
                  ))}
              </Command.Item>
            )
          })}
        </Command.List>
      </Command>
      <footer className="gear-between">
        <small className="muted" aria-live="polite">
          {choices.length} {choices.length === 1 ? 'match' : 'matches'} · PC Asia
        </small>
        <div className="gear-actions">
          {hidden && (
            <Button
              size="sm"
              onClick={() => {
                setAllStyles(true)
                setTimedOnly(false)
              }}
            >
              Show matches
            </Button>
          )}
          {!choices.length && !hidden && manual && !repeated && (
            <Button size="sm" onClick={() => onPick(manual)}>
              Use custom name
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={close}>
            Cancel
          </Button>
        </div>
      </footer>
    </>
  )
}
