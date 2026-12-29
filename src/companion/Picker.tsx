import { useMemo, useState } from 'react'
import { Command } from 'cmdk'
import { Popover } from 'radix-ui'
import { ChevronDown, MapPin, Plus, Search } from 'lucide-react'
import { ItemIcon, Button } from '@/components/ui'
import type { Destination } from './zones'
import type { LootItem } from './loot'
import { localTerms } from '@/lib/text.mjs'
import { silver } from '@/lib/format'
import { itemKey } from './loot'

export function ZonePicker({
  value,
  choose,
  zones,
  label = 'Grind spot',
}: {
  zones: Destination[]
  label?: string
  value: string
  choose: (name: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  function select(name: string) {
    choose(name)
    setOpen(false)
    setQ('')
  }
  const rows = zones.filter((s) => itemKey(s.name + ' ' + s.region).includes(itemKey(q)))
  return (
    <div className="ui-field">
      <span>{label}</span>
      <Popover.Root
        open={open}
        onOpenChange={(v) => {
          setOpen(v)
          if (!v) setQ('')
        }}
      >
        <Popover.Trigger className="ui-select cr-zone" aria-label={label}>
          <span>{value || (label === 'Grind spot' ? 'Choose or enter a zone' : 'Choose or enter a name')}</span>
          <ChevronDown size={16} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="cr-picker" align="start" sideOffset={7} collisionPadding={14}>
            <Command shouldFilter={false} label={label}>
              <label>
                <Search size={16} />
                <Command.Input
                  autoFocus
                  placeholder={label === 'Grind spot' ? 'Search or type a custom zone' : 'Search or type a name'}
                  aria-label="Find zone"
                  value={q}
                  maxLength={90}
                  onValueChange={setQ}
                />
              </label>
              <Command.List>
                {rows.map((s) => (
                  <Command.Item key={s.name} value={s.name} onSelect={() => select(s.name)}>
                    <MapPin size={14} />
                    <span>{s.name}</span>
                    <small>{s.hint ?? (s.ap ? s.ap + ' AP' : s.region)}</small>
                  </Command.Item>
                ))}
                {q.trim() && !rows.some((r) => itemKey(r.name) === itemKey(q)) && (
                  <Command.Item value="custom-zone" onSelect={() => select(q.trim())}>
                    <Plus size={14} />
                    Use “{q.trim()}”
                  </Command.Item>
                )}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
export function ItemPicker({
  items,
  add,
  custom,
}: {
  items: LootItem[]
  add: (row: LootItem) => void
  custom: (name: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  function close() {
    setOpen(false)
    setQ('')
  }
  const found = useMemo(() => {
    const term = localTerms(itemKey(q))
    if (!term)
      return items.filter((v) =>
        [16001, 16002, 44195, 44325, 752014, 16004, 820010, 721003, 15801, 16017].includes(v.id),
      )
    const terms = term.split(' ')
    return items
      .flatMap((v) => {
        const labels = [v.name, v.localName].filter(Boolean).map((name) => localTerms(itemKey(name!)))
        if (String(v.id) === term) return [{ v, rank: 3 }]
        if (!terms.every((t) => labels.some((label) => label.includes(t)))) return []
        return [{ v, rank: labels.includes(term) ? 2 : labels.some((label) => label.startsWith(term)) ? 1 : 0 }]
      })
      .sort(
        (a, b) =>
          b.rank - a.rank ||
          ('totalTrades' in b.v && 'totalTrades' in a.v ? b.v.totalTrades - a.v.totalTrades : a.v.id - b.v.id),
      )
      .slice(0, 40)
      .map(({ v }) => v)
  }, [items, q])
  return (
    <Popover.Root open={open} onOpenChange={(v) => (v ? setOpen(true) : close())}>
      <Popover.Trigger asChild>
        <Button>
          <Plus size={16} />
          Add item
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="cr-picker cr-picker-item" align="end" sideOffset={7} collisionPadding={14}>
          <Command shouldFilter={false} label="Market item">
            <label>
              <Search size={16} />
              <Command.Input
                autoFocus
                aria-label="Find loot"
                placeholder="Item name or ID"
                value={q}
                maxLength={96}
                onValueChange={setQ}
              />
            </label>
            <Command.List>
              {found.map((v) => (
                <Command.Item
                  value={String(v.id)}
                  key={v.id}
                  onSelect={() => {
                    add(v)
                    close()
                  }}
                >
                  <ItemIcon id={v.id} size={26} />
                  <span title={v.name}>{v.localName ?? v.name}</span>
                  <small>{'basePrice' in v && v.basePrice ? silver(v.basePrice) : '#' + v.id + ' · Unpriced'}</small>
                </Command.Item>
              ))}
              <Command.Item
                value="custom-item"
                onSelect={() => {
                  custom(q.trim())
                  close()
                }}
              >
                <Plus size={15} />
                {q.trim() ? 'Add “' + q.trim() + '” manually' : 'Custom item'}
              </Command.Item>
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
