import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, NotebookPen } from 'lucide-react'
import { Collapsible } from 'radix-ui'
import { Button, Input, Select, Switch } from '@/components/ui'
import { combatProfile, levelBonus, trades } from './character'
import { fitnessBonuses, lifeGrade, lifeGrades, masteryIcons, updateLifeRank } from './characterProgress'
import { describe } from './stats'
import { masteryBonus } from './lifeGear'
import { Numeric, Source, route, usePlanner } from './shared'
import { CharacterClassPicker, SpecializationTabs } from './CharacterControls'
import { JournalPanel } from './CharacterJournalsPanel'
import { CharacterPassivesPanel } from './CharacterPassivesPanel'
import { CharacterTreasuresPanel } from './CharacterTreasuresPanel'
import {characterBuilds} from './characterBuilds'
import './character.css'

export { JournalPanel }

function Fitness() {
  const { b, change } = usePlanner()
  const enabled = b.fitnessOn ?? b.fitness.every((rank) => !rank)
  const gains = describe(fitnessBonuses(b.fitness))
  return (
    <section className="char-settings-group char-fitness">
      <div className="char-group-title">
        <h3>Fitness</h3>
        <Switch label="Apply bonuses" checked={enabled} onChange={(fitnessOn) => change({ fitnessOn })} />
      </div>
      <div>
        {['Breath', 'Strength', 'Health'].map((name, i) => (
          <Numeric
            key={name}
            value={b.fitness[i]}
            label={name}
            max={Math.max(50, b.fitness[i])}
            onChange={(n) => {
              const fitness: [number, number, number] = [...b.fitness]
              fitness[i] = n
              change({ fitness, fitnessOn: enabled })
            }}
          />
        ))}
      </div>
      {gains && (
        <small>{enabled ? gains : 'Saved for reference. Review manual bonuses before enabling fitness.'}</small>
      )}
      {enabled && b.fitness[1] >= 50 && <small>Strength uses the last verified weight bonus of 40 LT.</small>}
    </section>
  )
}

const gradeOptions = [
  ...lifeGrades.map((g) => ({ label: g.name, value: g.name })),
  { label: 'Manual', value: 'manual' },
]
function MasteryField({ trade, index }: { trade: string; index: number }) {
  const { b, summary, change } = usePlanner()
  const [manual, setManual] = useState(false)
  const base = b.life[index]
  const savedLevel = b.lifeRanks?.[index]
  const match = lifeGrade(base, savedLevel)
  const grade = manual || (base && (!match || match.start + match.level !== savedLevel)) ? undefined : match
  const label = trade === 'Barter' ? 'Bartering' : trade
  const total = base + masteryBonus(summary.stats, trade)
  const applyLevel = (level: number) => change(updateLifeRank(b.life, b.lifeRanks, index, level))
  return (
    <div className="char-mastery-field">
      <img alt="" src={'/gear/mastery/mast' + masteryIcons[index] + '.png'} width={56} height={56} />
      <Select
        label={label}
        aria-label={label + ' rank'}
        options={gradeOptions}
        value={grade?.name ?? 'manual'}
        onChange={(value) => {
          const selected = lifeGrades.find((g) => g.name === value)
          setManual(!selected)
          if (selected) applyLevel(selected.start + Math.min(selected.max, Math.max(1, grade?.level ?? 1)))
        }}
      />
      <div className="char-mastery-amount">
        <div>
          <span>{grade ? 'Lv.' : 'Base mastery'}</span>
          {(base !== 0 || total !== 0) && (
            <small title={'Base mastery ' + base + ' · Total with this build ' + total}>
              {base.toLocaleString('en-US')} <span aria-hidden>→</span> <b>{total.toLocaleString('en-US')}</b>
            </small>
          )}
        </div>
        {grade ? (
          <Numeric
            key={grade.name}
            aria={label + ' level'}
            min={grade.start ? 1 : 0}
            max={grade.max}
            value={grade.level}
            onChange={(n) => applyLevel(grade.start + n)}
          />
        ) : (
          <Numeric
            aria={label + ' base mastery'}
            value={base}
            max={5000}
            onChange={(n) =>
              change({ life: b.life.toSpliced(index, 1, n), lifeRanks: b.lifeRanks?.toSpliced(index, 1, 0) })
            }
          />
        )}
      </div>
    </div>
  )
}

function CombatDetails() {
  const { b } = usePlanner()
  const profile = combatProfile(b.cls, b.spec)
  return (
    <Collapsible.Root className="char-more">
      <Collapsible.Trigger asChild>
        <Button size="sm" variant="ghost">
          Combat details <ChevronDown size={14} />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content className="char-more-content">
        <div className="gear-stat-rows">
          <div>
            <span>Combat type</span>
            <strong>{profile.type ?? 'Unlisted'}</strong>
          </div>
          <div>
            <span>Class group</span>
            <strong>{profile.role ?? 'Unlisted'}</strong>
          </div>
          <div>
            <span>Super Armor reduction</span>
            <strong>{profile.armor === undefined ? 'Unlisted' : profile.armor + '%'}</strong>
          </div>
          <div>
            <span>Level bonuses</span>
            <strong>{describe(levelBonus(b.level)) || 'From Lv. 70'}</strong>
          </div>
        </div>
        <div className="row">
          <Source id={225}>Class groups</Source>
          {b.cls === 'Agent' && <Source id={10401}>Agent · Succession</Source>}
          <Source id={481}>Level bonuses</Source>
          <Source id={8}>Fitness</Source>
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  )
}

function CharacterSettings() {
  const { b, change,library,separateCharacter } = usePlanner()
  const siblings=library?characterBuilds(library,b.id):[]
  return (
    <section className="char-panel">
      <header className="char-panel-header">
        <h2>Character Settings</h2>
      </header>
      <div className="char-panel-body char-settings">
        {siblings.length>1&&separateCharacter&&<div className="char-linked-builds">
          <small>Character progress shared by {siblings.length} builds</small>
          <Button size="sm" variant="ghost" onClick={separateCharacter}>Separate this build</Button>
        </div>}
        <Input
          label="Character Name"
          maxLength={40}
          placeholder="User"
          value={b.character}
          onChange={(e) => change({ character: e.target.value })}
        />
        <Numeric
          label="Character Level"
          aria="Character level"
          value={b.level}
          min={1}
          max={75}
          onChange={(level) => change({ level })}
        />
        <section className="char-settings-group char-class">
          <h3>
            Class &amp; Spec <span>({b.spec})</span>
          </h3>
          <CharacterClassPicker />
          <SpecializationTabs />
        </section>
        <Fitness />
        <section className="char-settings-group char-mastery" aria-label="Life skill mastery">
          <div className="char-group-title">
            <h3>Mastery</h3>
            <Link to={route('life-gear')} className="gear-source">
              Life gear
            </Link>
          </div>
          {trades.map((trade, index) => (
            <MasteryField key={b.id + trade} trade={trade} index={index} />
          ))}
          <small>Base mastery → total with this build. Choose Manual to enter an exact baseline.</small>
        </section>
        <CombatDetails />
      </div>
    </section>
  )
}

function Notes() {
  const { b, change } = usePlanner()
  return (
    <Collapsible.Root className="char-panel char-more char-notes" defaultOpen={!!b.notes}>
      <Collapsible.Trigger asChild>
        <Button variant="ghost">
          <NotebookPen size={15} /> Build notes <ChevronDown size={14} />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content className="char-more-content">
        <textarea
          className="ui-input"
          aria-label="Build notes"
          maxLength={Math.max(500,b.notes.length)}
          rows={5}
          value={b.notes}
          onChange={(e) => change({ notes: e.target.value })}
          placeholder="Upgrades, rotation or reminders"
        />
        <small>Included in full build shares · {b.notes.length}/{Math.max(500,b.notes.length)}</small>
      </Collapsible.Content>
    </Collapsible.Root>
  )
}

function Journals() {
  return (
    <section className="char-panel">
      <header className="char-panel-header">
        <h2>Journals</h2>
      </header>
      <div className="char-panel-body">
        <JournalPanel />
      </div>
    </section>
  )
}

export default function CharacterPage({ view }: { view: string }) {
  return (
    <div className="char-workspace">
      {view === 'character-info' ? (
        <div className="char-info">
          <CharacterSettings />
          <div>
            <Journals />
            <Notes />
          </div>
        </div>
      ) : view === 'journals' ? (
        <div className="char-journal-route">
          <Journals />
        </div>
      ) : view === 'skill-passives' ? (
        <CharacterPassivesPanel />
      ) : (
        <CharacterTreasuresPanel />
      )}
    </div>
  )
}
