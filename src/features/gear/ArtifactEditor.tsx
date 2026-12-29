import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Command } from 'cmdk'
import { Popover } from 'radix-ui'
import { Check, ChevronDown, ExternalLink, Plus, Search, Star, X } from 'lucide-react'
import clsx from 'clsx'
import { Button, Empty, ItemIcon, Modal, Select, Switch, Tabs } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { partPaths, socketedStones, withArtifact } from './build'
import { emptySlotUrl } from './itemArtwork'
import { combinations, type Combination } from './combinations'
import {
  artifactByKey,
  artifacts,
  artifactSortValue,
  findSet,
  stoneById,
  stoneEffects,
  stoneTier,
  stones,
  type Artifact,
  type Lightstone,
} from './lightstones'
import { describe, matches, type Stat, type Stats } from './stats'
import { Hint, SearchBox, StatRows, Tip, route, usePlanner } from './shared'
import './loadouts/gear.css'

export function ArtifactIcon({ a, size = 38 }: { a?: Artifact; size?: number }) {
  const id = a?.id ?? a?.icon
  return id ? (
    <ItemIcon
      id={id}
      size={size}
      name={a?.name}
      className={'gl-item gl-rarity-' + (a?.key.endsWith('-h') ? 6 : a?.id ? 5 : 4)}
    />
  ) : (
    <span className="gl-empty-artifact" style={{ width: size, height: size }}>
      <img src={emptySlotUrl('artifact1')} alt="" />
    </span>
  )
}
export function StoneIcon({ id, size = 34 }: { id: number; size?: number }) {
  const stone = stoneById[id]
  if (!stone)
    return (
      <span className="gl-empty-stone" style={{ width: size, height: size }}>
        <Plus size={16} />
      </span>
    )
  return (
    <span className={clsx('gear-stone', stone.amplified && 'gear-amplified')}>
      <ItemIcon id={id} size={size} name={stone.name} className={'gl-item gl-rarity-' + (stone.amplified ? 5 : 4)} />
    </span>
  )
}

const favoritesKey = 'gear.lightstone-favorites.v1'
export function useFavoriteSets(recipes: readonly Combination[] = combinations) {
  const [values, set] = useSaved<unknown>(favoritesKey, [])
  const setNames = new Set([...combinations, ...recipes].map((s) => s.name))
  const favorites = new Set<string>(
    Array.isArray(values) ? values.filter((v) => typeof v === 'string' && setNames.has(v)) : [],
  )
  const toggle = (name: string) =>
    set(favorites.has(name) ? [...favorites].filter((v) => v !== name) : [...favorites, name])
  return { favorites, toggle }
}

export function FavoriteSet({
  name,
  active,
  toggle,
}: {
  name: string
  active: boolean
  toggle: (name: string) => void
}) {
  return (
    <Button
      className="gl-star"
      size="icon"
      variant="ghost"
      aria-pressed={active}
      aria-label={'Favorite ' + name}
      onClick={() => toggle(name)}
    >
      <Star size={16} fill={active ? 'currentColor' : 'none'} />
    </Button>
  )
}

export function setStones(combo: Combination, amp = false) {
  const ids = combo.ids.map((id) => stoneTier(id, amp))
  while (ids.length < 4) ids.push(0)
  return ids
}

export type SetPickerProps = {
  close: () => void
  life: boolean
  recipes?: readonly Combination[]
  effects?: (ids: number[]) => Stats
  selectedSet?: (ids: number[]) => Combination | undefined
}
export function SetPicker({
  close,
  life,
  recipes = combinations,
  effects = stoneEffects,
  selectedSet = findSet,
}: SetPickerProps) {
  const { b, change } = usePlanner()
  const [view, setView] = useState(life ? 'life' : 'combat')
  const [query, search] = useState('')
  const [sum, setSum] = useState(true)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const { favorites, toggle } = useFavoriteSets(recipes)
  const selected = selectedSet(b.stones)
  const categories = recipes.some((c) => c.life) && recipes.some((c) => !c.life)
  const visible = recipes
    .filter(
      (c) =>
        (!categories || c.life === (view === 'life')) &&
        (!favoritesOnly || favorites.has(c.name)) &&
        matches(query, c.name, describe(c.stats), ...c.ids.map((id) => stoneById[id].name), describe(effects(c.ids))),
    )
    .sort((a, b) => Number(favorites.has(b.name)) - Number(favorites.has(a.name)))
  const apply = (c: Combination, amp: boolean) => {
    if (change({ stones: setStones(c, amp) }, c.name + ' loaded')) close()
  }
  return (
    <Modal open onOpenChange={(v) => !v && close()} className="gl-set-modal" title="Pick Lightstone Set">
      <div className={clsx('gl-set-filter', !categories && 'is-single')}>
        {categories && (
          <Tabs
            value={view}
            onChange={setView}
            aria-label="Set category"
            options={[
              { value: 'combat', label: 'Combat' },
              { value: 'life', label: 'Life Skill' },
            ]}
          />
        )}
        <SearchBox placeholder="Search sets, effects or lightstones" value={query} onChange={search} />
        <Button
          variant="ghost"
          size="icon"
          className="gl-star"
          aria-label="Favorites only"
          aria-pressed={favoritesOnly}
          onClick={() => setFavoritesOnly(!favoritesOnly)}
        >
          <Star size={17} fill={favoritesOnly ? 'currentColor' : 'none'} />
        </Button>
      </div>
      <div className="gl-between">
        <small className="muted">{visible.length} sets · Replaces all four slots</small>
        <Switch label="Including Lightstone Effects" checked={sum} onChange={setSum} />
      </div>
      <div className="gl-set-list" key={query + view + String(favoritesOnly)}>
        {visible.map((c) => {
          const canAmp = c.ids.some((id) => id !== stoneTier(id, true))
          const original = setStones(c)
          const amp = setStones(c, true)
          return (
            <section className={clsx('gl-set-row', selected?.name === c.name && 'is-selected')} key={c.name}>
              <div className="gl-set-name">
                <FavoriteSet name={c.name} active={favorites.has(c.name)} toggle={toggle} />
                <div className="gl-choice-title">
                  <strong>{c.name}</strong>
                  <span className="gl-row">
                    {c.ids.map((id, i) => (
                      <Tip key={i} text={stoneById[id].name}>
                        <span tabIndex={0}>
                          <StoneIcon id={id} size={28} />
                        </span>
                      </Tip>
                    ))}
                  </span>
                </div>
              </div>
              <div className="gl-set-effects">
                <span>{describe(sum ? effects(original) : c.stats)}</span>
                {sum && canAmp && <small>Amplified · {describe(effects(amp))}</small>}
              </div>
              <div className="gl-set-actions">
                <Button
                  size="sm"
                  onClick={() => apply(c, false)}
                  aria-label={'Apply original ' + c.name}
                  aria-pressed={original.every((id, i) => b.stones[i] === id)}
                >
                  Original
                </Button>
                {canAmp && (
                  <Button
                    size="sm"
                    onClick={() => apply(c, true)}
                    aria-label={'Apply amplified ' + c.name}
                    aria-pressed={amp.every((id, i) => b.stones[i] === id)}
                  >
                    Amplified
                  </Button>
                )}
              </div>
            </section>
          )
        })}
        {!visible.length && (
          <Empty title={favoritesOnly ? 'No matching favorites' : 'No matching sets'}>
            <Button
              size="sm"
              onClick={() => {
                search('')
                setFavoritesOnly(false)
              }}
            >
              Reset filters
            </Button>
          </Empty>
        )}
      </div>
    </Modal>
  )
}

type Side = 0 | 1
type Socket = 0 | 1 | 2 | 3
type Pick = 'artifact' | number
type Entry = Artifact | Lightstone
function ItemChoice({
  slot,
  pick,
  sort,
  open,
  onOpen,
}: {
  slot: Side
  pick: Pick
  sort: string
  open: boolean
  onOpen: (open: boolean) => void
}) {
  const { b, change } = usePlanner()
  const [query, search] = useState('')
  const artifact = pick === 'artifact'
  const selected = artifact ? artifactByKey.get(b.artifacts[slot]) : stoneById[b.stones[pick]]
  const label = artifact ? 'Artifact ' + (slot + 1) : 'Lightstone ' + (pick + 1)
  const entries: Entry[] = artifact ? [...artifacts] : [...stones]
  const value = (e: Entry) => artifactSortValue(e, sort as Stat)
  if (sort === 'name') entries.sort((a, b) => a.name.localeCompare(b.name))
  else if (sort) entries.sort((a, b) => value(b) - value(a))
  else if (!artifact)
    entries.sort((a, b) => Number('amplified' in b && b.amplified) - Number('amplified' in a && a.amplified))
  const visible = entries.filter((item) =>
    matches(query, item.name, describe(item.stats), 'source' in item ? item.source : item.family),
  )
  const choose = (entry?: Entry) => {
    if (artifact) change(withArtifact(b, slot, entry && 'key' in entry ? entry.key : ''))
    else change({ stones: b.stones.toSpliced(pick, 1, entry?.id ?? 0) })
    onOpen(false)
  }
  const toggle = (v: boolean) => {
    if (v) search('')
    onOpen(v)
  }
  return (
    <div className="gl-equip-row">
      <Popover.Root open={open} onOpenChange={toggle}>
        <Popover.Trigger asChild>
          <Button
            className="gl-equipped"
            variant="ghost"
            aria-label={label + ' · ' + (selected?.name ?? 'Empty')}
            onKeyDown={(e) => {
              if (selected && (e.key === 'Delete' || e.key === 'Backspace')) {
                e.preventDefault()
                choose()
              }
            }}
            onContextMenu={(e) => {
              if (selected) {
                e.preventDefault()
                choose()
              }
            }}
          >
            {artifact ? (
              <ArtifactIcon a={artifactByKey.get(b.artifacts[slot])} size={46} />
            ) : (
              <StoneIcon id={b.stones[pick]} size={36} />
            )}
            <span className="gl-choice-title">
              <strong>{selected?.name ?? (artifact ? 'Select artifact' : 'Select lightstone')}</strong>
              {selected && <small>{describe(selected.stats) || 'Combination catalyst'}</small>}
            </span>
            <ChevronDown size={16} />
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className="gl-item-popover"
            align="start"
            sideOffset={4}
            collisionPadding={14}
            aria-label={label + ' choices'}
          >
            <Command className="gl-command" label={label + ' choices'} loop shouldFilter={false}>
              <div className="gear-search">
                <Search size={16} aria-hidden />
                <Command.Input
                  className="ui-input"
                  value={query}
                  onValueChange={search}
                  placeholder="Search name or effect"
                  aria-label={'Search ' + label.toLowerCase()}
                  autoFocus
                />
              </div>
              <Command.List label={label + ' choices'}>
                {visible.map((entry) => (
                  <Command.Item
                    key={entry.name}
                    value={entry.name}
                    onSelect={() => choose(entry)}
                    className={clsx(entry === selected && 'is-selected')}
                  >
                    {'key' in entry ? <ArtifactIcon a={entry} size={33} /> : <StoneIcon id={entry.id} size={33} />}
                    <span className="gl-choice-title">
                      <strong>{entry.name}</strong>
                      <small>{describe(entry.stats) || 'Combination catalyst'}</small>
                    </span>
                    {entry === selected && <Check size={14} />}
                  </Command.Item>
                ))}
                {!visible.length && <div className="gl-preview-empty">No matching items</div>}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Button
        size="icon"
        variant="ghost"
        disabled={!selected}
        aria-label={'Clear ' + label.toLowerCase()}
        onClick={() => choose()}
      >
        <X size={16} />
      </Button>
    </div>
  )
}

type ArtifactProps = { slot?: Side; socket?: Socket }
export function ArtifactPanel({ slot, socket }: ArtifactProps = {}) {
  const [selected, select] = useState<Side>(0)
  const side = slot ?? (socket !== undefined ? (socket < 2 ? 0 : 1) : selected)
  return (
    <section className="gl-artifact-editor">
      {slot === undefined && socket === undefined && (
        <Tabs
          value={String(side)}
          onChange={(v) => select(+v as Side)}
          aria-label="Artifact slot"
          options={[
            { value: '0', label: 'Left artifact' },
            { value: '1', label: 'Right artifact' },
          ]}
        />
      )}
      <ArtifactControls key={side + '-' + socket} slot={side} socket={socket} />
    </section>
  )
}

function ArtifactControls({ slot, socket }: { slot: Side; socket?: Socket }) {
  const { b, change } = usePlanner()
  const a = artifactByKey.get(b.artifacts[slot])
  const [pick, setPick] = useState<Pick | undefined>(socket ?? (!a ? 'artifact' : undefined))
  const [sort, setSort] = useState('')
  const [picker, show] = useState(false)
  const [sum, setSum] = useState(true)
  const indices = [slot * 2, slot * 2 + 1]
  const active = socketedStones(b)
  const current = findSet(active)
  const planned = findSet(b.stones)
  const inactive = b.stones.filter((n, i) => n && !active[i]).length
  const base = a?.key.replace(/-h$/, '')
  const variants = base
    ? [artifactByKey.get(base), artifactByKey.get(base + '-h')].filter((v): v is Artifact => !!v)
    : []
  const itemChoice = (id: Pick) => (
    <ItemChoice
      key={id}
      slot={slot}
      pick={id}
      sort={id === 'artifact' ? sort : ''}
      open={pick === id}
      onOpen={(v) => setPick((prev) => (v ? id : prev === id ? undefined : prev))}
    />
  )
  return (
    <>
      <div className="gl-between">
        <strong>Item</strong>
        <Select
          aria-label="Sort artifacts"
          value={sort}
          onChange={setSort}
          options={[
            { value: '', label: 'Rarity' },
            { value: 'name', label: 'Name' },
            { value: 'ap', label: 'AP' },
            { value: 'monster', label: 'Monster AP' },
            { value: 'accuracy', label: 'Accuracy' },
            { value: 'dr', label: 'Damage reduction' },
            { value: 'monsterDr', label: 'Monster DR' },
            { value: 'eva', label: 'Evasion' },
            { value: 'hp', label: 'Max HP' },
            { value: 'mastery', label: 'Life skill mastery' },
            { value: 'lifeExp', label: 'Life EXP' },
          ]}
        />
      </div>
      {itemChoice('artifact')}
      {variants.length > 1 && (
        <div className="gl-variants">
          <strong>Variants</strong>
          <span className="gl-row">
            {variants.map((v) => (
              <Tip text={v.name + ' · ' + describe(v.stats)} key={v.key}>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-pressed={a === v}
                  onClick={() => change(withArtifact(b, slot, v.key))}
                >
                  <ArtifactIcon a={v} size={29} />
                  {v.key === base ? 'Original' : 'Heralding'}
                </Button>
              </Tip>
            ))}
          </span>
        </div>
      )}
      <div className="gl-between">
        <span className="gl-row">
          <strong>Crystal Slot</strong>
          <span className="gl-counter">{indices.filter((i) => !!b.stones[i]).length} / 2</span>
        </span>
        <Button size="sm" onClick={() => show(true)} aria-haspopup="dialog">
          Pick Set
        </Button>
      </div>
      <div className="gl-lightstone-slots">{indices.map(itemChoice)}</div>
      {!!inactive && (
        <Hint>
          {inactive} planned lightstone{inactive !== 1 ? 's are' : ' is'} inactive. Both artifacts are needed for a
          four-stone set.
        </Hint>
      )}
      {b.lifeGear?.separate && (
        <Hint>
          Separate life artifacts are active. Manage life artifacts and Flora in{' '}
          <Link className="gear-source" to={route('life-gear')}>
            Life gear
          </Link>
          .
        </Hint>
      )}
      {a && (
        <section className="gl-art-effects">
          <strong>Item Effects</strong>
          <StatRows stats={a.stats} />
        </section>
      )}
      <section className="gl-art-effects">
        <div className="gl-between">
          <strong>Lightstone Set</strong>
          <Switch label="Including Lightstone Effects" checked={sum} onChange={setSum} />
        </div>
        {(current ?? planned) && (
          <span className="gl-set-current">{current?.name ?? planned?.name + ' · inactive'}</span>
        )}
        <StatRows
          stats={sum ? stoneEffects(active) : (current?.stats ?? {})}
          empty={sum ? 'No active lightstone effects' : 'No active set'}
        />
      </section>
      <div className="gl-between">
        <Button
          size="sm"
          variant="ghost"
          disabled={!b.stones.some(Boolean)}
          onClick={() => change({ stones: [0, 0, 0, 0] })}
        >
          Clear stones
        </Button>
        <Button asChild size="sm" variant="ghost">
          <Link to={a?.life ? '/artifacts/lifeskill/lightstone/sets' : partPaths.artifacts}>
            Full planner
            <ExternalLink size={14} />
          </Link>
        </Button>
      </div>
      {picker && <SetPicker close={() => show(false)} life={!!(a?.life ?? planned?.life)} />}
    </>
  )
}
