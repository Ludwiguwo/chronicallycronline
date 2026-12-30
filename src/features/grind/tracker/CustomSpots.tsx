import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Tabs } from 'radix-ui'
import { FaCompass, FaBookmark, FaPlus, FaTrash, FaPenToSquare, FaShareNodes, FaClock } from 'react-icons/fa6'
import { moveSaved, readSaved } from '@/lib/state'
import { customSpotsKey, customSpotsSchema, type CustomSpot, type planSpot } from '../community'
import { useCustomSpots, useGrind } from '../state'
import { PublishDefinition } from '../SpotDefinition'
import { Action, Sheet, Tip } from './controls'
import { belongsTo, customRoute, modePath, spotPath, trackerRoot } from './locations'
import { runTime } from './stats'
import { importTemplate, type Template } from './discovery'
import DiscoverSpots, { TemplateCard } from './DiscoverSpots'
import CreateSpot from './CreateSpot'
import './discovery.css'

type Tab = 'discover' | 'mine' | 'create'
const labels = [
  ['discover', 'Discover', FaCompass],
  ['mine', 'My spots', FaBookmark],
  ['create', 'Create', FaPlus],
] as const
const home = modePath('life')

export default function CustomSpots() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const library = useCustomSpots()
  const { regional, region } = useGrind()
  const saved = library.spots.filter((s) => s.mode === 'life')
  const [editing, edit] = useState<CustomSpot | undefined>(() => saved.find((s) => s.id === params.get('edit')))
  const [tab, choose] = useState<Tab>(() =>
    editing || pathname.endsWith('/create') ? 'create' : pathname.endsWith('/mine') ? 'mine' : 'discover',
  )
  const [dirty, mark] = useState(false)
  const [discard, ask] = useState<Tab | 'close'>()
  const [removing, remove] = useState<CustomSpot>()
  const [sharing, publish] = useState<CustomSpot>()
  function open(next: Tab | 'close') {
    if (next === 'close') {
      navigate(home, { replace: true })
      return
    }
    choose(next)
    mark(false)
    ask(undefined)
    if (next !== 'create') edit(undefined)
  }
  function change(next: Tab | 'close') {
    if (dirty) {
      ask(next)
      return
    }
    open(next)
  }
  function write(next: CustomSpot[]) {
    const current = customSpotsSchema.safeParse(readSaved(customSpotsKey, []))
    if (!current.success || JSON.stringify(current.data) !== JSON.stringify(library.all)) {
      toast.error('The library changed. Reopen this view to save your spot.')
      return false
    }
    const result = customSpotsSchema.safeParse(next)
    if (!result.success) {
      toast.error(result.error.issues[0].message)
      return false
    }
    return moveSaved([[customSpotsKey, result.data]], 'Could not save your library.')
  }
  function commit(result: ReturnType<typeof planSpot>, stay = false) {
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    if (!write(result.spots)) return
    toast.success((stay ? 'Added to My spots · ' : 'Saved · ') + result.item.name)
    if (!stay) open('mine')
  }
  function add(row: Template) {
    commit(importTemplate(library.all, region, row), true)
  }
  return (
    <Sheet
      title="Custom spots"
      hideTitle
      className="gt-custom-spots"
      overlay="gt-custom-overlay"
      close={() => change('close')}
    >
      <Tabs.Root value={tab} onValueChange={(v) => change(v as Tab)}>
        <header>
          <h2>Custom spots</h2>
          <Tabs.List className="gt-switcher" aria-label="Custom spots">
            {labels.map(([key, title, Icon]) => (
              <Tabs.Trigger value={key} key={key}>
                <Icon />
                {key === 'create' && editing ? 'Edit' : title}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </header>
        {library.corrupt && (
          <p role="alert" className="gt-bad">
            Your custom spots could not be read. Back up your journal before making changes.
          </p>
        )}
        <Tabs.Content value="discover">
          <DiscoverSpots library={saved} add={add} />
        </Tabs.Content>
        <Tabs.Content value="mine">
          {!saved.length ? (
            <div className="gt-my-empty">
              <p>You have no custom spots yet.</p>
              <div className="gt-inline">
                <Action onClick={() => open('discover')}>Discover</Action>
                <Action tone="green" onClick={() => open('create')}>
                  Create Spot
                </Action>
              </div>
            </div>
          ) : (
            <div className="gt-template-list gt-my-list">
              {saved.map((spot) => {
                const ref = customRoute(spot)
                const runs = regional.filter((row) => belongsTo(row, ref))
                const time = runs.reduce((n, r) => n + r.seconds, 0)
                const path = spotPath(ref.id)
                const help = spot.publicationId
                  ? 'Published'
                  : spot.sourceId
                    ? 'Imported'
                    : spot.offerDiscovery && runs.length < 2
                      ? 'Discover · ' + runs.length + '/2'
                      : 'Private'
                return (
                  <TemplateCard
                    key={spot.id}
                    row={{
                      key: spot.id,
                      name: spot.name,
                      category: spot.territory,
                      items: ref.drops,
                      hours: time / 3600,
                      downloads: 0,
                      author: help,
                      active: '',
                      index: -1,
                    }}
                    shown={9}
                  >
                    <Tip text={runs.length + ' sessions'}>
                      <span className="gt-template-hours">
                        {runTime(time)}
                        <FaClock />
                      </span>
                    </Tip>
                    <Action asChild small>
                      <Link to={path}>Open</Link>
                    </Action>
                    <Action asChild small tone="green">
                      <Link to={path + '?add=1'}>Add</Link>
                    </Action>
                    {!spot.sourceId && !spot.publicationId && spot.offerDiscovery && runs.length >= 2 && (
                      <Action
                        small
                        square
                        aria-label={'Review for Discover · ' + spot.name}
                        onClick={() => publish(spot)}
                      >
                        <FaShareNodes />
                      </Action>
                    )}
                    <Action
                      small
                      square
                      aria-label={'Edit ' + spot.name}
                      onClick={() => {
                        edit(spot)
                        open('create')
                      }}
                    >
                      <FaPenToSquare />
                    </Action>
                    <Action small square aria-label={'Remove ' + spot.name} onClick={() => remove(spot)}>
                      <FaTrash />
                    </Action>
                  </TemplateCard>
                )
              })}
              <Link className="gt-old-link" to={trackerRoot + '/discover?view=library'}>
                Manage community posts and custom spots ↗
              </Link>
            </div>
          )}
        </Tabs.Content>
        <Tabs.Content value="create">
          <CreateSpot
            library={library.all}
            edit={editing}
            dirty={mark}
            commit={(r) => commit(r)}
            cancel={() => change('mine')}
          />
        </Tabs.Content>
      </Tabs.Root>
      {discard && (
        <Sheet title="Discard this custom spot?" close={() => ask(undefined)}>
          <p className="gt-sheet-inner">You have unsaved changes.</p>
          <div className="gt-sheet-actions">
            <Action onClick={() => ask(undefined)}>Keep editing</Action>
            <Action tone="red" onClick={() => open(discard)}>
              Discard
            </Action>
          </div>
        </Sheet>
      )}
      {removing && (
        <Sheet title="Remove custom spot?" close={() => remove(undefined)}>
          <p className="gt-sheet-inner">
            {removing.name} will be removed from My spots. Previously recorded sessions stay in your history. Existing
            public copies are unaffected.
          </p>
          <div className="gt-sheet-actions">
            <Action onClick={() => remove(undefined)}>Cancel</Action>
            <Action
              tone="red"
              onClick={() => {
                if (write(library.all.filter((s) => s.id !== removing.id))) remove(undefined)
              }}
            >
              Remove
            </Action>
          </div>
        </Sheet>
      )}
      {sharing && (
        <PublishDefinition
          spot={sharing}
          close={() => publish(undefined)}
          published={(id) => {
            if (!write(library.all.map((s) => (s.id === sharing.id ? { ...s, publicationId: id } : s))))
              toast.info('Manage this post in My posts.')
            publish(undefined)
          }}
        />
      )}
    </Sheet>
  )
}
