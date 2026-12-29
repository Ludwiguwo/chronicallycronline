import { useState } from 'react'
import { Command } from 'cmdk'
import { Collapsible } from 'radix-ui'
import { ArrowLeftRight, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react'
import clsx from 'clsx'
import { Button, Input, Modal, Select, Tabs } from '@/components/ui'
import { type Addon, addonKey, byEffect, blankAddon, editAddon, effectTier } from './addons'
import { addonEffectKeys, effectText } from './addonEffects'
import { addonChoices, addonUsage } from './addonPopularity'
import { matches } from './stats'
import { skillForName, skillGroups, skillKey } from './loadoutArtwork'
import { SkillIcon, Usage } from './LoadoutIcons'
import { usePlanner } from './shared'
import type { AddonSkillStyle } from './loadoutSkills'

export { effectText } from './addonEffects'
export function AddonEffect({ label }: { label: string }) {
  return <span className="gl-effect-text">{label.split(/([+-]?\d+(?:%| sec)?)/g).map((token,i)=>i%2?<em key={i}>{token}</em>:token)}</span>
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
  const groupOf=(name:string)=>groups.find(g=>g.skills.some(s=>skillKey(s[0])===skillKey(name)))
  const original=groupOf(initial.skill)
  const [style, setStyle] = useState<AddonSkillStyle>(original?.style ?? groups.find(g=>g.style==='Awakening')?.style ?? groups[0]?.style ?? 'Main')
  const names = b.addons.map((row, i) => (i === index ? '' : addonKey(row)))
  const skills = groups.find((g) => g.style === style)?.skills ?? []
  const duplicate = !!draft.skill.trim() && names.includes(addonKey(draft))
  const custom = query.trim()
  const isSkill = step === 'skill'
  const edit = (patch: Partial<Addon>) => setDraft(editAddon(draft,patch))
  const go = (s: Step) => {
    setStep(s)
    search('')
  }
  const choose = (skill: string, tier: number, variant?:1) => {
    edit({ skill, tier, variant })
    go(0)
  }
  const assign = (slot: 0 | 1, key: string) => {
    const selected: [string, string] = [...draft.effects]
    selected[slot] = key
    const effectTiers: [number,number] = [effectTier(draft,0),effectTier(draft,1)]
    effectTiers[slot] = draft.tier
    const next=editAddon(draft,{ effects:selected, effectTiers })
    // Selecting the second effect finishes this skill. Changes still
    // belong to the preset draft until it is saved or equipped.
    if(key && slot===1 && !duplicate)return save(next)
    setDraft(next)
    if(key)go(1)
  }
  const save = (value: Addon) => {
    if (change({ addons: b.addons.toSpliced(index, 1, value) })) close()
  }
  const items = addonChoices(b.cls,style,skills).filter(({name,tier}) => matches(query, name, 'Tier ' + tier))
  const choices = addonEffectKeys.filter(key=>matches(query, byEffect.get(key)?.label??'', effectText(key, draft.tier)))
  const activeStyle=groupOf(draft.skill)
  const usage=activeStyle && addonUsage(b.cls,activeStyle.style,skillForName(b.cls,draft.skill)?.[0],draft.variant)
  const useCustom =
    !!custom && !items.length && !names.includes(skillKey(custom)) && !groupOf(custom)
  const canRemove=!!(initial.skill||initial.effects.some(Boolean)||initial.note)
  return (
    <Modal open onOpenChange={(v) => {
        if(v)return
        if(draft!==initial&&draft.skill.trim()&&!duplicate)save(draft)
        else close()
      }} className="gl-addon-picker" title={'Skill Add-on · ' + (index + 1)}>
      <div className="gl-skill-picker-grid">
        <section className="gl-skill-plan">
          <div className="gl-skill-card">
            <div className="gl-caption">Select skill</div>
            <Button className="gl-skill-step" variant="ghost" aria-pressed={isSkill} onClick={() => go('skill')}>
              {draft.skill ? <SkillIcon cls={b.cls} skill={draft.skill} size={36} /> : <Plus size={19} />}
              <span className="gl-choice-title">
                <strong>{draft.skill || 'Add Skill'}</strong>
                {draft.skill && <small>Tier {draft.tier}</small>}
              </span>
              <ArrowLeftRight size={14} />
            </Button>
          </div>
          {duplicate && <small className="gear-negative">This skill is already in your rotation.</small>}
          {!!draft.skill.trim() && <div className="gl-skill-card">
            <div className="gl-caption gl-between">Select effect <span className="gl-counter">{draft.effects.filter(Boolean).length} / 2</span></div>
            {([0, 1] as const).map((slot) => (
              <div className="gl-skill-effect" key={slot}>
                <Button className="gl-skill-step" variant="ghost" aria-pressed={step === slot}
                  onClick={() => go(slot)}
                  onKeyDown={e=>{if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();assign(slot,'')}}}
                  onContextMenu={e=>{e.preventDefault();assign(slot,'')}}
                >
                  <AddonEffect label={effectText(draft.effects[slot], effectTier(draft,slot)) || 'Add Addon '+(slot+1)}/>
                  <ArrowLeftRight size={14} />
                </Button>
                {draft.effects[slot] && (
                  <Button size="icon" variant="ghost" aria-label={'Remove effect ' + (slot + 1)} onClick={() => assign(slot, '')}>
                    <X size={14} />
                  </Button>
                )}
              </div>
            ))}
          </div>}
          <Collapsible.Root className="gl-skill-options">
            <Collapsible.Trigger asChild><Button size="sm" variant="ghost"><SlidersHorizontal size={13}/>Tier &amp; rotation note</Button></Collapsible.Trigger>
            <Collapsible.Content>
              <Select label="Skill tier" value={String(draft.tier)}
                options={[1, 2, 3].map((v) => ({ label: 'Tier ' + v, value: String(v) }))}
                onChange={(v) => edit({ tier: +v, effectTiers:undefined })}/>
              <Input label="Rotation note" value={draft.note} maxLength={150} onChange={(e) => edit({ note: e.target.value })} placeholder="Timing or combo"/>
            </Collapsible.Content>
          </Collapsible.Root>
          <div className="gl-skill-save gl-row">
            {canRemove && <Button size="icon" variant="ghost" className="gear-negative" aria-label="Remove skill" title="Remove skill" onClick={() => save(blankAddon())}>
              <Trash2 size={15}/>
            </Button>}
            <Button size="sm" variant="primary" disabled={!draft.skill.trim() || duplicate}
              onClick={() => save({ ...draft, skill: draft.skill.trim() })}>Save &amp; Close</Button>
          </div>
        </section>
        <section className="gl-candidates">
          {isSkill && groups.length > 1 && (
            <Tabs value={style} onChange={(v) => { setStyle(v as AddonSkillStyle);search('') }}
              aria-label="Skill type" options={groups.map((g) => ({ label: g.style, value: g.style }))}/>
          )}
          <Command className="gl-command" label={isSkill ? 'Search skills' : 'Search effects'} key={style + step} loop shouldFilter={false}>
            <div className="gear-search">
              <Search size={15} aria-hidden />
              <Command.Input className="ui-input" value={query} onValueChange={search} maxLength={80}
                placeholder={isSkill ? 'Search skills' : 'Search effects · Tier '+draft.tier}
                aria-label={isSkill ? 'Search skills' : 'Search effects'} autoFocus={typeof window !== 'undefined' && !window.matchMedia('(pointer:coarse)').matches}/>
            </div>
            <Command.List label={isSkill ? 'Available skills' : 'Available effects'}>
              {isSkill
                ? items.map(({name:skill,tier,share,variant}) => {
                    const id=addonKey({skill,variant})
                    const used = names.indexOf(id)
                    const active = id === addonKey(draft)
                    return (
                      <Command.Item key={id} value={id} disabled={used >= 0} onSelect={() => choose(skill, tier,variant)}
                        className={clsx(active && 'is-selected')}>
                        <SkillIcon cls={b.cls} skill={skill} size={32} />
                        <span className="gl-choice-title"><strong>{skill}</strong><small>Tier {tier}{used >= 0 && ' · In slot '+(used+1)}</small></span>
                        <Usage value={share}/>
                        <Plus size={16}/>
                      </Command.Item>
                    )
                  })
                : choices.map((key) => {
                    const used = b.addons.filter((row, i) => i !== index && row.skill.trim() && row.effects.includes(key))
                    const selected = draft.effects[step] === key
                    const other = draft.effects[1 - step] === key
                    return (
                      <Command.Item key={key} value={key} disabled={other}
                        className={clsx('gl-effect-option',selected && 'is-selected')}
                        onSelect={() => assign(step, key)}>
                        <span className="gl-choice-title">
                          <AddonEffect label={effectText(key,draft.tier)}/>
                          {other && <small className="gl-used-effect">Selected in effect {2 - step}</small>}
                        </span>
                        {used.map((r, i) => <SkillIcon cls={b.cls} skill={r.skill} size={20} key={i}/>)}
                        <Usage value={usage?.effects?.[addonEffectKeys.indexOf(key)]}/>
                      </Command.Item>
                    )
                  })}
              {isSkill && !items.length && (useCustom ? (
                  <Command.Item value={custom} onSelect={() => choose(custom, draft.tier)}>
                    <Plus size={16} />Use custom name “{custom}”
                  </Command.Item>
                ) : <span className="gl-preview-empty">No matching skills in this list.</span>)}
              {!isSkill && !choices.length && <span className="gl-preview-empty">No matching effects.</span>}
            </Command.List>
          </Command>
        </section>
      </div>
    </Modal>
  )
}
