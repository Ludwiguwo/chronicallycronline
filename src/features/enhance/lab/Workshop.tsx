import { useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Archive, ChevronDown, MonitorPlay, NotebookPen, Plus, Search, Settings2 } from 'lucide-react'
import { Collapsible } from 'radix-ui'
import { toast } from 'sonner'
import { Button, ItemIcon, Modal } from '@/components/ui'
import { useProfile, useSaved } from '@/lib/state'
import { Workbench } from '../Workbench'
import { journalSchema, journalKey, emptyJournal, freshLog, MAX_ITEMS, workshopPath, type Log } from './journal'
import { itemById, lookupItem, type Item } from './items'
import { ledger, journalKeys } from './ledger'
import { useLab } from './useLab'
import { LabStatus, GlobalInputs, PricesButton } from './Controls'
import { JournalStats } from './JournalStats'
import { PickItem } from './JournalDialogs'
import { Community, ShareControl } from './Community'
import { Bench } from './Bench'

export function useJournal() {
  const [book, set] = useSaved(journalKey, emptyJournal)
  const parsed = useMemo(() => journalSchema.safeParse(book), [book])
  const entries = parsed.success ? book.entries : emptyJournal.entries
  const lab = useLab(journalKeys(entries.map((e) => itemById(e.item)!)))
  const list = useMemo(() => entries.map((e) => ledger(e, lab.ctx, lab.growth)), [entries, lab.ctx, lab.growth])
  return {
    entries,
    valid: parsed.success,
    lab,
    list,
    save: (entries: Log[]) => {
      if (parsed.success) set({ version: 1, entries })
    },
  }
}
const popular = [
  'Sovereign Longsword',
  'Blackstar Greatsword',
  'Kharazad Necklace',
  'Fallen God’s Armor',
  'Alchemy Stone of Destruction',
]
  .map(lookupItem)
  .filter((i): i is Item => !!i)
export function Workshop() {
  const profile = useProfile(),
    location = useLocation()
  return <MyWorkshop key={(profile?.id ?? 'guest') + location.search} signedIn={!!profile} />
}
function MyWorkshop({ signedIn }: { signedIn: boolean }) {
  const [params, query] = useSearchParams()
  const initial = itemById(params.get('item'))
  const [picker, show] = useState<{ item?: Item; grade?: string } | null>(
    initial ? { item: initial, grade: params.get('start') ?? undefined } : null,
  )
  const [settings, setup] = useState(false),
    [revision, refresh] = useState(0)
  const { entries, valid, lab, list, save } = useJournal()
  const active = list.filter((e) => !e.log.archived)
  const archived = list.filter((e) => e.log.archived).sort((a, b) => b.log.archived! - a.log.archived!)
  const [past, expand] = useState(!active.length)
  function closePicker() {
    show(null)
    if (params.has('item')) {
      const p = new URLSearchParams(params)
      p.delete('item')
      p.delete('start')
      query(p, { replace: true })
    }
  }
  function add(item: Item, grade: string) {
    if (entries.length >= MAX_ITEMS) {
      toast.error('Your Workshop is full. Remove an item to add another.')
      return
    }
    save([freshLog(item, grade), ...entries])
    closePicker()
    toast.success(item.name + ' added to your bench')
  }
  function card(record: (typeof list)[number]) {
    return (
      <Bench
        key={record.id}
        record={record}
        lab={lab}
        change={(log) => save(entries.map((e) => (e.id === log.id ? log : e)))}
        remove={() => {
          save(entries.filter((e) => e.id !== record.id))
          toast.success('Item removed')
        }}
      />
    )
  }
  return (
    <>
      <Workbench tab="workshop">
        <Button asChild>
          <Link to={workshopPath + '/overlay'}>
            <MonitorPlay size={16} />
            Stream overlay
          </Link>
        </Button>
        <ShareControl list={list} changed={() => refresh((n) => n + 1)} />
        <PricesButton lab={lab} />
      </Workbench>
      <div className="enh-section-head">
        <div className="row">
          <LabStatus lab={lab} />
          <Button size="sm" variant="ghost" onClick={() => setup(true)}>
            <Settings2 size={15} />
            Settings
          </Button>
        </div>
        <small className="enh-hint">
          {signedIn ? 'Saved to your journal' : 'Guest journal · saved on this device'}
        </small>
      </div>
      {!valid ? (
        <p className="lab-warning" role="alert">
          This journal could not be validated. Your saved copy has been preserved. Check your account and backup in
          Settings.
        </p>
      ) : (
        <>
          <div className="enh-section-head">
            <h2>
              <NotebookPen size={18} />
              On the bench <small className="muted">{active.length}</small>
            </h2>
            <Button variant="primary" onClick={() => show({})}>
              <Plus size={16} />
              Add item
            </Button>
          </div>
          {!active.length && (
            <section className="panel enh-section ws-empty">
              <div>
                <h2>{archived.length ? 'Ready for another upgrade?' : 'What are you enhancing?'}</h2>
                <p>
                  Choose your gear and starting grade. Log real attempts here or try the{' '}
                  <Link className="enh-source" to="/enhancing-simulator">
                    simulator
                  </Link>{' '}
                  first.
                </p>
              </div>
              <Button className="ws-search" onClick={() => show({})}>
                <Search size={16} />
                Find gear, accessories or alchemy stones
              </Button>
              <div className="ws-popular">
                {popular.map((item) => (
                  <Button key={item.id} variant="ghost" onClick={() => show({ item })}>
                    <ItemIcon id={item.icon} size={34} name={item.name} />
                    {item.name}
                  </Button>
                ))}
              </div>
            </section>
          )}
          {list.length > 0 && <JournalStats list={list} />}
          {active.map(card)}
          {!!archived.length && (
            <Collapsible.Root open={past} onOpenChange={expand} className="stack ws-past">
              <Collapsible.Trigger asChild>
                <Button variant="ghost">
                  <Archive size={16} />
                  Past enhancements ({archived.length})<ChevronDown size={16} />
                </Button>
              </Collapsible.Trigger>
              <Collapsible.Content className="stack">{archived.map(card)}</Collapsible.Content>
            </Collapsible.Root>
          )}
          {picker && <PickItem add={add} initial={picker.item} start={picker.grade} close={closePicker} />}
        </>
      )}
      <Community revision={revision} />
      {settings && (
        <Modal open onOpenChange={setup} title="Workshop settings" className="lab-detail-modal">
          <div className="stack">
            <GlobalInputs lab={lab} />
            <p className="enh-hint">
              The same recommendations and budgets apply in Costs. Actual outcomes belong to individual copies. Use the
              pencil by a grade to change its method or estimate.
            </p>
            <p className="enh-hint">
              Enter total FS before your first attempt. In progress counts failures. A success counts as a tap. Select
              Repeated to record several successes after downgrades.
            </p>
            <p className="enh-hint">
              Use the current price book to compare your spending with the average. Changing prices recalculates past
              results. Download a backup from Settings to keep a copy of your journal.
            </p>
          </div>
        </Modal>
      )}
    </>
  )
}
