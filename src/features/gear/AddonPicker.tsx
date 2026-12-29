import { useState } from 'react'
import { Command } from 'cmdk'
import { Check, ChevronRight, Plus, Search, Trash2, X } from 'lucide-react'
import clsx from 'clsx'
import { Button, Input, Modal, Select, Tabs } from '@/components/ui'
import { type Addon, byEffect, blankAddon, effectDuration, effects, legacyEffects } from './addons'
import { describe, matches } from './stats'
import { skillGroups, skillKey } from './loadoutArtwork'
import { SkillIcon } from './LoadoutIcons'
import { usePlanner } from './shared'
import type { AddonSkillStyle } from './loadoutSkills'

// Rate-based choices remain available to old builds in the standalone editor.
// Only present verified current choices in the compact picker.
const retired = new Set([...legacyEffects, 'accuracy', 'evasion', 'targetEva', 'targetAccuracy'])
const catalog = effects.filter((e) => !retired.has(e.key))
export function effectText(key: string, tier: number) {
  const definition = byEffect.get(key)
  if (!definition) return ''
  const duration = effectDuration(key, tier)
  const timing = duration
    ? ' for ' + duration + 's'
    : key === 'bleeding'
      ? ' · check duration'
      : retired.has(key)
        ? ' · legacy'
        : ' on hit'
  return describe(definition.stats) + (key === 'bleeding' ? ' every 3s' : '') + timing
}

type Step = 'skill' | 0 | 1
type PickerProps = { index: number; close: () => void }
export function AddonPicker({ index, close }: PickerProps) {
  const { b, change } = usePlanner()
  const initial = b.addons[index]
  const [draft, setDraft] = useState(initial)
  const [step, setStep] = useState<Step>('skill')
  const [query, search] = useState('')
  const groups = skillGroups(b.cls, b.spec)
  const original = groups.find((g) => g.skills.some((s) => skillKey(s[0]) === skillKey(initial.skill)))
  const [style, setStyle] = useState<AddonSkillStyle>(original?.style ?? groups[0]?.style ?? 'Main')
  const names = b.addons.map((row, i) => (i === index ? '' : skillKey(row.skill)))
  const skills = groups.find((g) => g.style === style)?.skills ?? []
  const duplicate = !!draft.skill.trim() && names.includes(skillKey(draft.skill))
  const custom = query.trim()
  const isSkill = step === 'skill'
  const edit = (patch: Partial<Addon>) => setDraft({ ...draft, ...patch })
  const go = (s: Step) => {
    setStep(s)
    search('')
  }
  const choose = (skill: string, tier: number) => {
    edit({ skill, tier })
    go(!draft.effects[0] ? 0 : !draft.effects[1] ? 1 : 0)
  }
  const assign = (slot: 0 | 1, key: string) => {
    const selected: [string, string] = [...draft.effects]
    selected[slot] = key
    edit({ effects: selected })
    if (key && !selected[1 - slot]) go(slot === 0 ? 1 : 0)
  }
  const save = (value: Addon) => {
    if (change({ addons: b.addons.toSpliced(index, 1, value) })) close()
  }
  const items = skills.filter(([name, tier]) => matches(query, name, 'Tier ' + tier))
  const choices = catalog.filter((effect) => matches(query, effect.label, effectText(effect.key, draft.tier)))
  const useCustom =
    !!custom &&
    !items.length &&
    !names.includes(skillKey(custom)) &&
    !groups.some((g) => g.skills.some((s) => skillKey(s[0]) === skillKey(custom)))
  return (
    <Modal open onOpenChange={(v) => !v && close()} className="gl-addon-picker" title={'Skill Add-on · ' + (index + 1)}>
      <div className="gl-skill-picker-grid">
        <section className="gl-skill-plan">
          <div className="gl-caption">Selected skill</div>
          <Button className="gl-skill-step" variant="ghost" aria-pressed={isSkill} onClick={() => go('skill')}>
            {draft.skill ? <SkillIcon cls={b.cls} skill={draft.skill} size={40} /> : <Plus size={19} />}
            <span className="gl-choice-title">
              <strong>{draft.skill || 'Select skill'}</strong>
              <small>
                {b.cls}
                {draft.skill ? ' · Tier ' + draft.tier : ''}
              </small>
            </span>
            <ChevronRight size={15} />
          </Button>
          {duplicate && <small className="gear-negative">This skill is already in your rotation.</small>}
          <div className="gl-caption">Skill effects</div>
          {([0, 1] as const).map((slot) => (
            <div className="gl-skill-effect" key={slot}>
              <Button
                className="gl-skill-step"
                variant="ghost"
                aria-pressed={step === slot}
                disabled={!draft.skill.trim()}
                onClick={() => go(slot)}
              >
                <span className="gl-step-no">{slot + 1}</span>
                <span>{effectText(draft.effects[slot], draft.tier) || 'Select effect'}</span>
                <ChevronRight size={15} />
              </Button>
              {draft.effects[slot] && (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={'Remove effect ' + (slot + 1)}
                  onClick={() => assign(slot, '')}
                >
                  <X size={14} />
                </Button>
              )}
            </div>
          ))}
          <Select
            label="Skill tier"
            value={String(draft.tier)}
            options={[1, 2, 3].map((v) => ({ label: 'Tier ' + v, value: String(v) }))}
            onChange={(v) => edit({ tier: +v })}
          />
          <Input
            label="Rotation note"
            value={draft.note}
            maxLength={150}
            onChange={(e) => edit({ note: e.target.value })}
            placeholder="Timing or combo"
          />
          <div className="gl-between gl-skill-save">
            <Button
              size="sm"
              variant="ghost"
              className="gear-negative"
              onClick={() => save(blankAddon())}
              disabled={!initial.skill && !initial.effects.some(Boolean) && !initial.note}
            >
              <Trash2 size={14} />
              Remove
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!draft.skill.trim() || duplicate}
              onClick={() => save({ ...draft, skill: draft.skill.trim() })}
            >
              Save &amp; Close
            </Button>
          </div>
        </section>
        <section className="gl-candidates">
          {isSkill && groups.length > 1 ? (
            <Tabs
              value={style}
              onChange={(v) => {
                setStyle(v as AddonSkillStyle)
                search('')
              }}
              aria-label="Skill type"
              options={groups.map((g) => ({ label: g.style, value: g.style }))}
            />
          ) : (
            <div className="gl-picker-title">
              {isSkill
                ? (style === 'All' ? b.cls : style) + ' skills'
                : 'Select effect ' + (Number(step) + 1) + ' · Tier ' + draft.tier}
            </div>
          )}
          <Command
            className="gl-command"
            label={isSkill ? 'Pick a skill' : 'Pick an effect'}
            key={style + step}
            loop
            shouldFilter={false}
          >
            <div className="gear-search">
              <Search size={16} aria-hidden />
              <Command.Input
                className="ui-input"
                value={query}
                onValueChange={search}
                maxLength={80}
                placeholder={isSkill ? 'Search skills' : 'Search effects'}
                aria-label={isSkill ? 'Search skills' : 'Search effects'}
                autoFocus
              />
            </div>
            <Command.List label={isSkill ? 'Available skills' : 'Available effects'}>
              {isSkill
                ? items.map(([skill, tier]) => {
                    const used = names.indexOf(skillKey(skill))
                    const active = skillKey(skill) === skillKey(draft.skill)
                    return (
                      <Command.Item
                        key={skill}
                        value={skill}
                        disabled={used >= 0}
                        onSelect={() => choose(skill, tier)}
                        className={clsx(active && 'is-selected')}
                      >
                        <SkillIcon cls={b.cls} skill={skill} size={36} />
                        <span className="gl-choice-title">
                          <strong>{skill}</strong>
                          {used >= 0 && <small>In slot {used + 1}</small>}
                        </span>
                        {active && <Check size={15} />}
                        <span className="gl-tier">Tier {tier}</span>
                      </Command.Item>
                    )
                  })
                : choices.map((effect) => {
                    const used = b.addons.filter(
                      (row, i) => i !== index && row.skill.trim() && row.effects.includes(effect.key),
                    )
                    const selected = draft.effects[step] === effect.key
                    const other = draft.effects[1 - step] === effect.key
                    return (
                      <Command.Item
                        key={effect.key}
                        value={effect.key}
                        disabled={other}
                        className={clsx(selected && 'is-selected')}
                        onSelect={() => assign(step, effect.key)}
                      >
                        <span className="gl-choice-title">
                          <strong>{effectText(effect.key, draft.tier)}</strong>
                          {other && <small>Selected in effect {2 - step}</small>}
                        </span>
                        {used.map((r, i) => (
                          <SkillIcon cls={b.cls} skill={r.skill} size={22} key={i} />
                        ))}
                        {selected && <Check size={15} />}
                      </Command.Item>
                    )
                  })}
              {isSkill &&
                !items.length &&
                (useCustom ? (
                  <Command.Item value={custom} onSelect={() => choose(custom, draft.tier)}>
                    <Plus size={16} />
                    Use custom name “{custom}”
                  </Command.Item>
                ) : (
                  <span className="gl-preview-empty">No matching skills in this list.</span>
                ))}
              {!isSkill && !choices.length && <span className="gl-preview-empty">No matching effects.</span>}
            </Command.List>
          </Command>
        </section>
      </div>
    </Modal>
  )
}
