import { Link } from 'react-router-dom'
import { BookMarked, Check, ChevronDown, Info, Trash2 } from 'lucide-react'
import { Checkbox, Collapsible, Toggle, Toolbar } from 'radix-ui'
import { Button } from '@/components/ui'
import {
  activeJournalPages,
  bartaliChapters,
  bartaliPages,
  journalPages,
  journalTotals,
  journals,
  questPages,
  questRows,
  selectJournalPages,
  type JournalPage,
  type JournalReward,
  type JournalRow,
} from './characterJournals'
import { Source, Tip, route, usePlanner } from './shared'

const rewardLabels = [
  ['hp', 'Health Points'],
  ['stamina', 'Stamina'],
  ['sheet', 'AP'],
  ['accuracy', 'All Accuracy'],
  ['inventory', 'Inventory Slots'],
  ['dp', 'DP'],
  ['dr', 'Damage Reduction'],
  ['eva', 'Evasion'],
  ['weight', 'Weight Limit'],
] as const

function rewards(stats: JournalReward) {
  return rewardLabels.flatMap(([key, label]) => {
    const value = stats[key]
    return value ? [{ label, value }] : []
  })
}
function rewardText(stats: JournalReward) {
  return rewards(stats)
    .map(({ label, value }) => label + ' +' + value)
    .join(' · ')
}

type JournalSelection = {
  active: Set<string>
  select: (pages: JournalPage[], checked: boolean) => void
}
function selectionState(pages: JournalPage[], active: Set<string>) {
  const count = pages.filter((page) => active.has(page.key)).length
  const state = count === pages.length ? 'complete' : count ? 'partial' : 'empty'
  return { count, state }
}

function JournalCheck({ name, pages, active, select }: JournalRow & JournalSelection) {
  const { state } = selectionState(pages, active)
  const tip = pages.length === 1 ? rewardText(pages[0].reward) : (state === 'complete' ? 'Clear ' : 'Complete ') + name
  return (
    <Tip text={tip}>
      <Checkbox.Root
        className="char-journal-check"
        aria-label={name}
        checked={state === 'partial' ? 'indeterminate' : state === 'complete'}
        onCheckedChange={(checked) => select(pages, checked === true)}
      >
        <Check aria-hidden size={14} strokeWidth={2.8} />
      </Checkbox.Root>
    </Tip>
  )
}

function JournalSection({
  rows,
  pages,
  active,
  select,
  quests = false,
}: JournalSelection & {
  rows: JournalRow[]
  pages: JournalPage[]
  quests?: boolean
}) {
  const { state, count } = selectionState(pages, active)
  const name = quests ? 'Quests' : 'Igor Bartali’s Adventure Log'
  return (
    <section className="char-journal-section" aria-label={name} data-completion={state}>
      <header>
        {quests ? (
          <b className="char-quest-icon" aria-hidden>
            !
          </b>
        ) : (
          <BookMarked aria-hidden size={16} />
        )}
        <strong>{name}</strong>
        <small>
          {count}/{pages.length}
        </small>
        <JournalCheck name={name} pages={pages} active={active} select={select} />
      </header>
      <div className={quests ? 'char-quest-list' : 'char-chapter-list'}>
        {rows.map((row) => {
          const progress = selectionState(row.pages, active)
          return (
            <div className="char-journal-row" key={row.name} data-completion={progress.state}>
              <span>{row.name}</span>
              {row.pages.length > 1 ? (
                <Toolbar.Root className="char-journal-pages" aria-label={row.name + ' pages'}>
                  {row.pages.map((page, i) => {
                    const label = row.name + ' · Page ' + (i + 1)
                    const reward = rewardText(page.reward)
                    return (
                      <Tip
                        text={
                          <>
                            <b>{label}</b>
                            <br />
                            {reward}
                          </>
                        }
                        key={page.key}
                      >
                        <Toolbar.Button asChild>
                          <Toggle.Root
                            className="char-journal-page"
                            aria-label={label + ' · ' + reward}
                            pressed={active.has(page.key)}
                            onPressedChange={(v) => select([page], v)}
                          >
                            {i + 1}
                          </Toggle.Root>
                        </Toolbar.Button>
                      </Tip>
                    )
                  })}
                </Toolbar.Root>
              ) : (
                <div className="char-journal-pages" />
              )}
              <small>
                {progress.count}/{row.pages.length}
              </small>
              <JournalCheck {...row} active={active} select={select} />
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** Shared by the Gear Builder tab, Character Info and the direct journals route. */
export function JournalPanel() {
  const { b, change } = usePlanner()
  const active = activeJournalPages(b.journal)
  const legacy = journals.filter((j) => b.journal.includes(j.key))
  const totals = rewards(journalTotals(b.journal))
  const select = (pages: JournalPage[], checked: boolean) =>
    change({ journal: selectJournalPages(b.journal, pages, checked) })
  return (
    <div className="char-journal" aria-label="Family rewards" role="group">
      <div className="char-journal-actions">
        {active.size > 0 && (
          <Tip text="Clear all journals and quests">
            <Button
              size="icon"
              className="char-action char-action-icon"
              aria-label="Clear all journals and quests"
              onClick={() => change({ journal: [] })}
            >
              <Trash2 size={16} />
            </Button>
          </Tip>
        )}
        <Button
          size="sm"
          className="char-action"
          disabled={active.size === journalPages.length && !legacy.length}
          onClick={() => select(journalPages, true)}
        >
          Enable All
        </Button>
      </div>
      <JournalSection rows={bartaliChapters} pages={bartaliPages} active={active} select={select} />
      <JournalSection quests rows={questRows} pages={questPages} active={active} select={select} />
      <div className="char-journal-rewards" aria-live="polite">
        {totals.length ? (
          totals.map(({ label, value }) => (
            <span key={label}>
              {label} <b>{value}</b>
            </span>
          ))
        ) : (
          <small>No Journals Selected</small>
        )}
      </div>
      {legacy.length > 0 && (
        <div className="char-legacy">
          <Info size={14} aria-hidden />
          <div>
            This build uses earlier totals for {legacy.map((j) => j.name).join(', ')}. Editing a series switches it to
            individual page bonuses. Check any{' '}
            <Link className="gear-source" to={route('skill-passives')}>
              manual adjustments
            </Link>
            .
          </div>
        </div>
      )}
      <Collapsible.Root className="char-more">
        <Collapsible.Trigger asChild>
          <Button size="sm" variant="ghost">
            Family rewards <ChevronDown size={14} />
          </Button>
        </Collapsible.Trigger>
        <Collapsible.Content className="char-more-content">
          <p>
            The Olvia Academy combat course now grants the four regional quest rewards. Select A Gift for Papu, Mother’s
            Warning and both Land of the Morning Light quests here if you earned the replacement rewards. Count each
            reward once.
          </p>
          <p>
            Set the two Vial of Battle Fortune unlocks separately in the{' '}
            <Link className="gear-source" to="/crystal-planner/user">
              crystal planner
            </Link>
            . Inventory slots are shown here only. Use{' '}
            <Link className="gear-source" to={route('skill-passives')}>
              manual adjustments
            </Link>{' '}
            for other rewards.
          </p>
          <div className="row">
            <Source id={262}>Family progression</Source>
            <Source id={10989}>Olvia Academy update</Source>
            <Source id={328}>Adventure logs</Source>
          </div>
        </Collapsible.Content>
      </Collapsible.Root>
    </div>
  )
}
