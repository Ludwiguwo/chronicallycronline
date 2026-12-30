import { useMemo, useState } from 'react'
import { Command } from 'cmdk'
import { FaMagnifyingGlass, FaPlus } from 'react-icons/fa6'
import { Action, ItemArt, Sheet } from './controls'
import { dropByKey, searchText, unknownDrop, type TrackerDrop } from './locations'
import type { PriceContext } from './usePrices'
import { concisePrice } from './economy'
import catalog from './data/choices.json'

export const dropChoices = catalog.choices.map((key) => dropByKey.get(key)!).filter(Boolean)
export function matchDrop(drop: TrackerDrop, query: string) {
  const key = searchText(drop.name)
  return query
    .trim()
    .split(/\s+/)
    .every((word) => key.includes(searchText(word)) || word === String(drop.marketId))
}
export function SearchDrops({
  choose,
  prices,
  exclude,
  placeholder = 'Search for item',
  manual = false,
  choices = dropChoices,
  limit = 75,
}: {
  choose: (item: TrackerDrop) => void
  prices?: PriceContext
  exclude?: Set<string>
  placeholder?: string
  manual?: boolean
  choices?: TrackerDrop[]
  limit?: number
}) {
  const [query, search] = useState('')
  const [page, show] = useState(1)
  const items = useMemo(
    () => choices.filter((d) => !exclude?.has(d.key) && matchDrop(d, query)),
    [choices, exclude, query],
  )
  const text = query.trim()
  return (
    <Command className="gt-drop-search" shouldFilter={false} loop label="Items">
      <div>
        <FaMagnifyingGlass />
        <Command.Input
          autoFocus
          placeholder={placeholder}
          value={query}
          onValueChange={(v) => {
            search(v)
            show(1)
          }}
          maxLength={96}
        />
      </div>
      <Command.List>
        <Command.Empty>No items found</Command.Empty>
        {items.slice(0, page * limit).map((drop) => {
          const price = prices?.book.priceFor(drop)
          return (
            <Command.Item value={drop.key} key={drop.key} onSelect={() => choose(drop)}>
              <ItemArt item={drop} size={32} tip={false} />
              <span data-grade={drop.grade}>{drop.name}</span>
              {price && <small>{price.price ? concisePrice(price.price) : '—'}</small>}
            </Command.Item>
          )
        })}
        {manual && text && items.every((item) => searchText(item.name) !== searchText(text)) && (
          <Command.Item value="manual" onSelect={() => choose(unknownDrop(text, 'manual-' + crypto.randomUUID()))}>
            <FaPlus />
            Add “{text}”
          </Command.Item>
        )}
        {items.length > page * limit && <Action onClick={() => show((n) => n + 1)}>Show more</Action>}
      </Command.List>
    </Command>
  )
}
export function DropDialog({
  close,
  title = 'Add item',
  ...props
}: Parameters<typeof SearchDrops>[0] & { title?: string; close: () => void }) {
  return (
    <Sheet title={title} icon={<FaPlus />} initialFocus className="gt-drop-dialog" close={close}>
      <SearchDrops {...props} />
    </Sheet>
  )
}
