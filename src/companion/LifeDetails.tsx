import { useState } from 'react'
import { Leaf, NotebookTabs } from 'lucide-react'
import { Button, Input, Modal, Select } from '@/components/ui'
import { useDropPrices, useLifePresets } from '@/features/grind/dropPrices'
import { skills, type Region } from '@/features/grind/session'
import { useCustomSpots } from '@/features/grind/state'
import { lifeDefaults } from '@/features/grind/journalDraft'
import { silver } from '@/lib/format'
import { emptyLife, type Life } from './activities'
import type { Draft } from './loot'

const options = skills.map((value) => ({ value, label: value }))
type Props = { draft: Draft; patch: (change: Partial<Draft>) => void; region: Region; locked: boolean }
export function LifeDetails({ draft, patch, region, locked }: Props) {
  const value = draft.life ?? emptyLife
  const { presets } = useLifePresets(region)
  const { lookup } = useDropPrices(region)
  const { spots } = useCustomSpots()
  const [selected, select] = useState('')
  const [skill, chooseSkill] = useState<Life['skill']>()
  const template = presets.find((p) => p.id === selected)
  const entry = template && lifeDefaults(template, region, spots, lookup)
  function change(skill: Life['skill']) {
    patch({ spot: '', price: 0, trash: 0, life: { ...value, skill } })
    chooseSkill(undefined)
  }
  function field(key: Exclude<keyof Life, 'skill'>, label: string, max: number) {
    return (
      <Input
        type="number"
        label={label}
        min={0}
        max={max}
        step={key === 'dropRate' ? 'any' : 1}
        value={value[key] || ''}
        placeholder="0"
        onChange={(event) => {
          const next = Math.max(0, Math.min(max, Number(event.target.value) || 0))
          patch({ life: { ...value, [key]: key === 'dropRate' ? next : Math.floor(next) } })
        }}
      />
    )
  }
  return (
    <div className="cr-life">
      <div className="cr-life-title">
        <strong>
          <Leaf size={16} />
          Life skill session
        </strong>
        {!!presets.length && (
          <Select
            aria-label="Apply a life skill preset"
            value=""
            disabled={locked}
            onChange={select}
            options={[{ value: '', label: 'Load a preset…' }, ...presets.map((p) => ({ value: p.id, label: p.name }))]}
          />
        )}
      </div>
      <div className="cr-life-fields">
        <Select
          label="Life skill"
          value={value.skill}
          options={options}
          disabled={locked}
          onChange={(s) => {
            if (s === value.skill) return
            const next = s as Life['skill']
            if (draft.trash || draft.price) chooseSkill(next)
            else change(next)
          }}
        />
        {field('mastery', 'Mastery', 9999)}
        {field('energy', 'Energy spent', 100000)}
        {field('agris', 'Agris used', 10000000)}
        {field('dropRate', 'Drop rate (%)', 10000)}
      </div>
      <Modal
        open={!!skill}
        title={'Switch to ' + skill + '?'}
        onOpenChange={(v) => {
          if (!v) chooseSkill(undefined)
        }}
        description="Changing life skill clears the route, vendor quantity and unit price. Other loot stays in this draft."
      >
        <div className="row cc-actions-end">
          <Button onClick={() => chooseSkill(undefined)}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              if (skill) change(skill)
            }}
          >
            Change life skill
          </Button>
        </div>
      </Modal>
      <Modal
        open={!!entry}
        title={'Load ' + (template?.name || 'preset') + '?'}
        onOpenChange={(v) => {
          if (!v) select('')
        }}
        description="This replaces your route, character, class, mastery and manual time. The vendor quantity resets to zero. Your other loot stays in this draft."
      >
        {entry && (
          <div className="cr-review">
            <h3>
              <NotebookTabs size={17} />
              {entry.spot}
            </h3>
            <div>
              {entry.skill}
              <strong>{silver(entry.mastery)} mastery</strong>
            </div>
            <div>
              Duration<strong>{Math.round((entry.seconds / 60) * 100) / 100} minutes</strong>
            </div>
            <div>
              Vendor price<strong>{silver(entry.price)} silver</strong>
            </div>
          </div>
        )}
        <div className="row cc-actions-end">
          <Button onClick={() => select('')}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!entry || locked}
            onClick={() => {
              if (!entry || locked) return
              const { skill, mastery, ...fields } = entry
              patch({ ...fields, trash: 0, life: { ...value, skill, mastery } })
              select('')
            }}
          >
            Apply preset
          </Button>
        </div>
      </Modal>
    </div>
  )
}
