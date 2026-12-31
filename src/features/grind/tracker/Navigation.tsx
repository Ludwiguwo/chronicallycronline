import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Collapsible, Tooltip } from 'radix-ui'
import { Drawer } from 'vaul'
import { Command } from 'cmdk'
import { type IconType } from 'react-icons'
import { PiKnifeFill } from 'react-icons/pi'
import {
  FaChevronDown,
  FaCow,
  FaDiamond,
  FaDroplet,
  FaEarthAmericas,
  FaFlag,
  FaLeaf,
  FaLocationDot,
  FaMagnifyingGlass,
  FaMountain,
  FaPersonRifle,
  FaPlus,
  FaScroll,
  FaShip,
  FaStar,
  FaSyringe,
  FaTree,
  FaXmark,
  FaCompass,
  FaBox,
} from 'react-icons/fa6'
import { Axe, Castle, MapPinned, ScrollText, Skull, Swords, X } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { useCustomSpots, useGrind } from '../state'
import { activeActivity, type Activity, type Session } from '../session'
import {
  customRoute,
  favoriteKey,
  icons,
  isAmbiguous,
  matchesSpot,
  modeLabels,
  modePath,
  modes,
  recentSpots,
  spotGroups,
  spotOrder,
  spotPath,
  trackerRoot,
  type TrackerGroup,
  type TrackerSpot,
} from './locations'
import { Action, Sheet, Tip } from './controls'

const modesArt = { pve: Swords, life: Axe, scrolls: ScrollText, dungeon: Castle, bosses: Skull }
const groupArt: Record<string, IconType> = {
  cow: FaCow,
  tree: FaTree,
  syringe: FaSyringe,
  droplet: FaDroplet,
  leaf: FaLeaf,
  mountain: FaMountain,
  'knife-fill': PiKnifeFill,
  'person-rifle': FaPersonRifle,
  ship: FaShip,
  scroll: FaScroll,
  diamond: FaDiamond,
  flag: FaFlag,
  'earth-americas': FaEarthAmericas,
  star: FaStar,
  custom: FaBox,
  tools: FaCompass,
}
const flagDescriptions: Record<string, string> = {
  [icons['tower-spot.png']]: 'Tower spot',
  [icons['group.png']]: 'Group spot',
  [icons['elvia.png']]: 'Elvia Realm',
  [icons['lantern.png']]: 'Dehkia’s Lantern',
}
const root = trackerRoot
export function useLibrary() {
  const { spots } = useCustomSpots()
  return useMemo(() => spots.map(customRoute), [spots])
}
export function ModeSelector({
  mode,
  vertical = false,
  close,
}: {
  mode: Activity
  vertical?: boolean
  close?: () => void
}) {
  return (
    <nav
      className={vertical ? 'gt-rail' : 'gt-mode-switch'}
      aria-label={vertical ? 'Tracker activities' : 'Summary activities'}
    >
      {modes
        .filter((m) => activeActivity(m) || m === mode)
        .map((m) => {
          const Icon = modesArt[m],
            label = modeLabels[m]
          const link = (
            <Link
              to={modePath(m)}
              onClick={close}
              className="gt-mode"
              aria-current={m === mode ? 'page' : undefined}
              aria-label={label}
              key={m}
            >
              <Icon size={vertical ? 19 : 15} />
              {!vertical && <span>{label}</span>}
            </Link>
          )
          return vertical ? (
            <Tip key={m} side="right" text={label}>
              {link}
            </Tip>
          ) : (
            link
          )
        })}
    </nav>
  )
}
export function GroupIcon({ glyph }: { glyph: string }) {
  const Icon = groupArt[glyph] ?? FaBox
  return <Icon size={16} />
}
// Remember which sections were opened while navigating between tracker
// routes. Searching temporarily expands matching sections without changing them.
const OpenGroups = createContext<Map<string, boolean> | null>(null)
export function TrackerNavigation({ children }: { children: ReactNode }) {
  const [groups] = useState(() => new Map<string, boolean>())
  return <OpenGroups.Provider value={groups}>{children}</OpenGroups.Provider>
}
function Group({
  group,
  mode,
  searching,
  selected,
  close,
}: {
  group: TrackerGroup
  mode: Activity
  searching: boolean
  selected: string
  close?: () => void
}) {
  const Glyph = groupArt[group.glyph]
  const memory = useContext(OpenGroups)
  const key = mode + '/' + group.label
  const defaultOpen =
    group.spots.some((spot) => spot.id === selected) ||
    group.glyph === 'star' ||
    group.glyph === 'custom' ||
    ['scrolls', 'dungeon', 'bosses'].includes(mode)
  return (
    <Collapsible.Root
      className="gt-group"
      defaultOpen={searching || (memory?.get(key) ?? defaultOpen)}
      onOpenChange={(v) => {
        if (!searching) memory?.set(key, v)
      }}
    >
      <Collapsible.Trigger className="gt-group-title">
        {group.image ? (
          <img src={group.image} alt="" />
        ) : Glyph ? (
          <Glyph className={group.glyph === 'star' ? 'gt-star' : undefined} size={14} />
        ) : null}
        <span>{group.label}</span>
        <FaChevronDown size={12} />
      </Collapsible.Trigger>
      <Collapsible.Content className="gt-location-list">
        {group.spots.map((s) => (
          <Link
            className="gt-side-spot"
            key={s.id}
            aria-current={selected === s.id ? 'page' : undefined}
            to={spotPath(s.id)}
            title={s.name}
            onClick={close}
          >
            <img src={s.icon} alt="" width={28} height={28} loading="lazy" />
            <span>{s.name}</span>
            {s.flags.map((img) => (
              <Tip text={flagDescriptions[img]} key={img}>
                <img className="gt-flag" alt="" src={img} width={18} height={18} />
              </Tip>
            ))}
          </Link>
        ))}
      </Collapsible.Content>
    </Collapsible.Root>
  )
}
function SideContents({ mode, custom, close }: { mode: Activity; custom: TrackerSpot[]; close?: () => void }) {
  const { pathname } = useLocation(),
    navigate = useNavigate()
  const { favorites, regional } = useGrind()
  const selected = pathname.match(/\/user\/spot\/([\w-]+)/)?.[1] ?? ''
  const [query, search] = useState('')
  const saved = custom.filter((s) => s.mode === mode)
  const groups = spotGroups[mode]
  const list = [...saved, ...groups.flatMap((g) => g.spots)]
  const starred = favorites.map((key) => list.find((s) => favoriteKey(s) === key)).filter(Boolean) as TrackerSpot[]
  const visible = [
    ...(starred.length && !query ? [{ label: 'FAVORITES', image: '', glyph: 'star', spots: starred }] : []),
    ...(saved.length ? [{ label: 'MY SPOTS', image: '', glyph: 'custom', spots: saved }] : []),
    ...groups,
  ]
    .map((g) => (query ? { ...g, spots: g.spots.filter((s) => matchesSpot(s, query)) } : g))
    .filter((g) => g.spots.length)
  return (
    <div className="gt-sidebar-inner">
      <ModeSelector mode={mode} vertical close={close} />
      <div className="gt-sidebar-scroll">
        <div className="gt-sidebar-head">
          <strong>{modeLabels[mode]}</strong>
          <span>{spotOrder[mode].length + saved.length} spots</span>
        </div>
        <div className="gt-side-search">
          <FaMagnifyingGlass size={14} />
          <Input
            aria-label="Search for spot"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Search for spot"
            onKeyDown={(e) => {
              if (e.key === 'Escape') search('')
              if (e.key === 'Enter' && query && visible.length) {
                navigate(spotPath(visible[0].spots[0].id))
                close?.()
              }
            }}
          />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => search('')}>
              <FaXmark />
            </button>
          )}
        </div>
        <div className="gt-groups">
          {visible.map((g) => (
            <Group
              group={g}
              key={g.label + Boolean(query) + g.spots.some((s) => s.id === selected)}
              mode={mode}
              searching={!!query}
              selected={selected}
              close={close}
            />
          ))}
          {!visible.length && <p className="gt-no-results">No spots found</p>}
          {mode === 'life' && (
            <div className="gt-life-nav">
              <Action small asChild>
                <Link to={root + '/user/life/discover'} onClick={close}>
                  <FaCompass /> Discover
                </Link>
              </Action>
              <Action small tone="green" asChild>
                <Link to={root + '/user/life/create'} onClick={close}>
                  <FaPlus /> Create Spot
                </Link>
              </Action>
            </div>
          )}
        </div>
        <Link to={root + '/user/sessions?mode=' + mode} onClick={close} className="gt-total-count">
          Total Sessions <strong>{regional.filter((s) => s.mode === mode).length}</strong>
        </Link>
      </div>
    </div>
  )
}
export function BrowseSpots({ mode, custom }: { mode: Activity; custom: TrackerSpot[] }) {
  const [open, setOpen] = useState(false)
  return (
    <Drawer.Root direction="left" open={open} onOpenChange={setOpen}>
      <Drawer.Trigger asChild>
        <Button size="sm" className="gt-browse" title="Browse spots">
          <MapPinned size={16} />
          <span>Browse spots</span>
          <span className="sr-only">Open tracker navigation</span>
        </Button>
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Overlay className="ui-overlay gt-drawer-bg" />
        <Drawer.Content className="cc-drawer gt-skin gt-drawer" aria-describedby={undefined}>
          <div className="cc-drawer-top">
            <Drawer.Title>Browse spots</Drawer.Title>
            <Drawer.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close tracker navigation">
                <X size={20} />
              </Button>
            </Drawer.Close>
          </div>
          <Tooltip.Provider skipDelayDuration={100}>
            <SideContents mode={mode} custom={custom} close={() => setOpen(false)} />
          </Tooltip.Provider>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
export function PickSpot({
  mode,
  rows,
  close,
  choose,
}: {
  mode: Activity
  rows: Session[]
  close: () => void
  choose: (s: TrackerSpot) => void
}) {
  const custom = useLibrary().filter((s) => s.mode === mode)
  const { favorites } = useGrind()
  const [query, search] = useState('')
  const all = [...custom, ...spotOrder[mode]]
  const recent = recentSpots(rows, custom)
  const sections: [string, TrackerSpot[]][] = [
    ...(!query && recent.length ? [['Recent', recent] as [string, TrackerSpot[]]] : []),
    ...(!query && favorites.length
      ? [['Favorites', all.filter((s) => favorites.includes(favoriteKey(s)))] as [string, TrackerSpot[]]]
      : []),
    ['All Spots', all.filter((s) => matchesSpot(s, query))],
  ]
  return (
    <Sheet
      title="Pick spot"
      className="gt-picker"
      icon={<FaLocationDot color="var(--green)" />}
      close={close}
      initialFocus
    >
      <Command label="Pick spot" className="gt-pick-command" shouldFilter={false} loop>
        <Command.Input
          placeholder="Search for spot"
          aria-label="Search for spot"
          value={query}
          onValueChange={search}
        />
        <Command.List className="gt-pick-list">
          <Command.Empty className="gt-no-results">No spots found</Command.Empty>
          {sections.map(([key, list]) =>
            list.length ? (
              <Command.Group heading={key} key={key}>
                {list.map((s) => (
                  <Command.Item key={s.id} value={key + '-' + s.id} onSelect={() => choose(s)}>
                    <img src={s.image} alt="" loading="lazy" width={32} height={32} />
                    <span>
                      {s.name}
                      {s.ap > 0 ? (
                        <small>
                          {s.ap} AP | {s.dr} DP
                        </small>
                      ) : isAmbiguous(s) ? (
                        <small>{s.group}</small>
                      ) : null}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null,
          )}
        </Command.List>
      </Command>
    </Sheet>
  )
}
