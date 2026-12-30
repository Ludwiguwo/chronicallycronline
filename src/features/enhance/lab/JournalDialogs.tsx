import { useState } from 'react'
import { Command } from 'cmdk'
import { ArrowUpRight, Check, Plus, Search, Trash2 } from 'lucide-react'
import { Auth } from '@/components/Auth'
import { Button, Input, ItemIcon, Modal, Select, Tabs } from '@/components/ui'
import { useProfile } from '@/lib/state'
import { parseClip } from './journal'
import { searchItems, stageNames, startingGrades, type Item } from './items'
import { toOpts } from './Controls'

export function PickItem({
  close,
  add,
  initial,
  start,
}: {
  close: () => void
  add: (item: Item, start: string) => void
  initial?: Item
  start?: string
}) {
  const [query, search] = useState(initial?.name ?? '')
  const [mode, tab] = useState(initial?.legacy ? 'removed' : 'current')
  const [grades, choose] = useState<Record<string, string>>(
    initial && start && startingGrades(initial).includes(start) ? { [initial.id]: start } : {},
  )
  const removed = mode === 'removed'
  const result = searchItems(query, removed)
  if (initial && query === initial.name && !result.includes(initial) && removed === !!initial.legacy)
    result.unshift(initial)
  const startAt = (item: Item) => grades[item.id] ?? stageNames(item)[0]
  return (
    <Modal
      open
      onOpenChange={close}
      title="Add item"
      className="lab-detail-modal"
      description="Select the grade you already own. Each copy keeps its own history."
    >
      <Tabs
        value={mode}
        onChange={(v) => {
          tab(v)
          search('')
        }}
        aria-label="Item availability"
        options={[
          { value: 'current', label: 'Current items' },
          { value: 'removed', label: 'Removed equipment' },
        ]}
      />
      <Command className="ws-finder" label="Find equipment" shouldFilter={false} loop>
        <div className="ws-input">
          <Search size={16} />
          <Command.Input
            autoFocus
            placeholder="Search equipment, weapon or class"
            aria-label="Search equipment"
            className="ui-input"
            value={query}
            onValueChange={search}
          />
        </div>
        <Command.List className="ws-matches">
          {!result.length && (
            <p className="enh-hint">
              {query.trim().length < 2 && !removed
                ? 'Enter at least two characters to find equipment.'
                : 'No items match this search.'}
            </p>
          )}
          {result.map((item) => (
            <div key={item.id} className="ws-match">
              <Command.Item value={item.id} onSelect={() => add(item, startAt(item))}>
                <ItemIcon id={item.icon} size={38} name={item.name} />
                <span>
                  <b>{item.name}</b>
                  <small>
                    {item.subtype} · up to {stageNames(item).at(-1)}
                  </small>
                </span>
              </Command.Item>
              <div className="row" onKeyDown={(e) => e.stopPropagation()}>
                <Select
                  aria-label={'Starting grade for ' + item.name}
                  options={toOpts(startingGrades(item))}
                  value={startAt(item)}
                  onChange={(grade) => choose({ ...grades, [item.id]: grade })}
                />
                <Button size="icon" aria-label={'Add ' + item.name} onClick={() => add(item, startAt(item))}>
                  <Plus size={17} />
                </Button>
              </div>
            </div>
          ))}
        </Command.List>
        {!!result.length && (
          <small className="enh-hint">
            {!removed && result.length === 24 ? 'First 24 results' : result.length + ' results'} · Enter adds the
            highlighted item
          </small>
        )}
      </Command>
    </Modal>
  )
}

export function ClipDialog({
  title,
  clip,
  change,
  close,
}: {
  title: string
  clip?: string
  change?: (url?: string) => void
  close: () => void
}) {
  const [draft, set] = useState(clip ?? '')
  const [auth, show] = useState(false)
  const profile = useProfile()
  const provider = parseClip(clip ?? ''),
    parsed = parseClip(draft)
  return (
    <>
      <Modal open onOpenChange={close} title={title + ' · Clip'} className="lab-detail-modal">
        <div className="stack">
          {provider && (
            <>
              {provider.embed && (
                <iframe
                  className="ws-video"
                  title={title}
                  src={provider.embed}
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              )}
              <Button asChild>
                <a href={provider.url} rel="noreferrer" target="_blank">
                  Watch on {provider.platform}
                  <ArrowUpRight size={14} />
                </a>
              </Button>
            </>
          )}
          {change &&
            (profile ? (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (parsed) {
                    change(parsed.url)
                    close()
                  }
                }}
              >
                <label className="ui-field">
                  YouTube video, Twitch clip or VOD
                  <Input placeholder="https://" value={draft} onChange={(e) => set(e.target.value)} maxLength={500} />
                </label>
                {draft && !parsed ? (
                  <p className="lab-warning">Enter a supported HTTPS video link.</p>
                ) : (
                  <small className="enh-hint">
                    Only the public video ID is kept. Clips appear on a shared page if you opt in to sharing them.
                  </small>
                )}
                <div className="row">
                  <Button type="submit" variant="primary" disabled={!parsed || parsed.url === clip}>
                    <Check size={15} />
                    Save clip
                  </Button>
                  {clip && (
                    <Button
                      variant="danger"
                      onClick={() => {
                        change()
                        close()
                      }}
                    >
                      <Trash2 size={15} />
                      Remove clip
                    </Button>
                  )}
                </div>
              </form>
            ) : (
              <>
                <p>Sign in to attach video clips to your attempts.</p>
                <Button onClick={() => show(true)}>Sign in</Button>
              </>
            ))}
        </div>
      </Modal>
      {auth && <Auth open onOpenChange={show} />}
    </>
  )
}
