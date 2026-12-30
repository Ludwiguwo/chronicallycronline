import { useState } from 'react'
import { Command } from 'cmdk'
import { FaMagnifyingGlass, FaXmark } from 'react-icons/fa6'
import { Button } from '@/components/ui'
import { Action, FigureInput, Sheet, Tip } from './controls'
import { clearBest, cycle, groups, optionState, type BestFilter, type FilterOption } from './bestFilter'
import { searchItems } from './best'
import type { Benchmarks } from './BestControls'

type Props = { model: Benchmarks; filter: BestFilter }
function update(model: Benchmarks) {
  return (next: URLSearchParams) => model.set(next, { replace: true, preventScrollReset: true })
}
export function badge(value: string) {
  return (
    <span className="gt-spot-badge" data-name={value}>
      {value}
    </span>
  )
}
export function BestFilterDialog({ model, filter, close }: Props & { close: () => void }) {
  const set = update(model)
  function draw(key: keyof typeof groups) {
    return (
      <div className={'gt-best-options gt-options-' + key}>
        {groups[key].map((opt) => {
          const state = optionState(filter, opt)
          const control = (
            <Action
              small={!opt.image}
              square={!!opt.image}
              aria-label={opt.name}
              data-filter={state}
              aria-pressed={!!state}
              aria-description={state || 'All'}
              onClick={() => set(cycle(model.params, opt))}
            >
              {opt.image ? <img src={opt.image} alt="" /> : badge(opt.name)}
            </Action>
          )
          return (
            <Tip
              key={opt.id}
              text={
                <>
                  {opt.name}
                  <br />
                  {state === 'included'
                    ? 'Click to exclude'
                    : state === 'excluded'
                      ? 'Click to clear'
                      : 'Click to include'}
                </>
              }
            >
              {control}
            </Tip>
          )
        })}
      </div>
    )
  }
  function limit(name: string, key: 'maxAp' | 'maxDp', value: number, max: number) {
    return (
      <label>
        <small>Max {name}</small>
        <FigureInput
          label={'Max ' + name}
          value={value}
          max={max}
          placeholder={'Max ' + max + ' ' + name}
          onChange={(v) => {
            const next = new URLSearchParams(model.params)
            if (v) next.set(key, String(Math.min(v, max)))
            else next.delete(key)
            set(next)
          }}
        />
      </label>
    )
  }
  return (
    <Sheet title="Filter" close={close} className="gt-best-filter">
      <div>{draw('Specials')}</div>
      <div>{draw('MobTypes')}</div>
      <div>{draw('CcEffects')}</div>
      <div>
        <small>Category</small>
        {draw('Categories')}
      </div>
      <div>
        <small>Marni Realm</small>
        {draw('Marni')}
      </div>
      <div className="gt-best-limits">
        {limit('AP', 'maxAp', filter.ap, 2600)}
        {limit('DR', 'maxDp', filter.dp, 870)}
      </div>
      <div className="gt-best-reset">
        <Action onClick={() => set(clearBest(model.params))}>Reset</Action>
        <Action onClick={close}>Close</Action>
      </div>
    </Sheet>
  )
}

export function ResetFilters({ model }: { model: Benchmarks }) {
  return (
    <Action small onClick={() => update(model)(clearBest(model.params))}>
      Clear All
    </Action>
  )
}

export function BestSearch({ model, filter }: Props) {
  const set = update(model)
  const [visible, show] = useState(false)
  const matches = searchItems(filter.query).filter(
    (v) => !filter.terms.find((t) => t.kind === 'Items')?.choices.some((o) => o.id === v.id),
  )
  function search(value: string) {
    const next = new URLSearchParams(model.params)
    if (value) next.set('searchTerm', value.slice(0, 110))
    else next.delete('searchTerm')
    set(next)
  }
  function pick(id: string) {
    const opt = groups.Items.find((t) => t.id === id)
    const next = new URLSearchParams(model.params)
    next.delete('searchTerm')
    if (opt) set(cycle(next, opt))
    show(false)
  }
  function remove(opt: FilterOption) {
    set(cycle(model.params, opt, true))
  }
  function limit(name: string, key: string, value: number) {
    if (!value) return null
    return (
      <span data-filter="included">
        ≤ {value} {name}
        <Button
          variant="ghost"
          aria-label={'Remove ' + name}
          onClick={() => {
            const next = new URLSearchParams(model.params)
            next.delete(key)
            set(next)
          }}
        >
          <FaXmark />
        </Button>
      </span>
    )
  }
  return (
    <div className="gt-best-search">
      <Command
        loop
        label="Search items or spots"
        shouldFilter={false}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) show(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') show(false)
        }}
      >
        <div className="gt-best-input">
          <FaMagnifyingGlass />
          <Command.Input
            placeholder="Search items or spots..."
            value={filter.query}
            maxLength={110}
            onFocus={() => show(true)}
            onValueChange={(value) => {
              show(true)
              search(value)
            }}
          />
          {filter.query && (
            <Button variant="ghost" onClick={() => search('')} aria-label="Clear search">
              <FaXmark />
            </Button>
          )}
        </div>
        <Command.List hidden={!visible || !filter.query.trim()} onMouseDown={(e) => e.preventDefault()}>
          {visible && filter.query.trim() && (
            <>
              <Command.Empty>No results</Command.Empty>
              {matches.map(({ item, id }) => (
                <Command.Item key={id} value={id} onSelect={() => pick(id)}>
                  <img src={item.image} alt="" loading="lazy" />
                  <span>{item.name}</span>
                </Command.Item>
              ))}
            </>
          )}
        </Command.List>
      </Command>
      <div className="gt-active-filters">
        {filter.terms.flatMap((t) =>
          t.choices.map((opt) => (
            <span key={t.param + opt.id} data-filter={t.neg ? 'excluded' : 'included'}>
              {opt.image && <img src={opt.image} alt="" />}
              {opt.kind === 'Categories' ? 'Category: ' : opt.kind === 'Marni' ? 'Marni Realm: ' : ''}
              {opt.name}
              <Button variant="ghost" onClick={() => remove(opt)} aria-label={'Remove ' + opt.name}>
                <FaXmark />
              </Button>
            </span>
          )),
        )}
        {limit('AP', 'maxAp', filter.ap)}
        {limit('DR', 'maxDp', filter.dp)}
        {(filter.terms.length > 0 || !!filter.ap || !!filter.dp) && <ResetFilters model={model} />}
      </div>
    </div>
  )
}
