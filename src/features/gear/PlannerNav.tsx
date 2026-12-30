import { useEffect, useState } from 'react'
import { Drawer } from 'vaul'
import { useCompactNavigation } from './plannerViewport'
import { Link } from 'react-router-dom'
import {
  Archive,
  ArrowUpFromLine,
  BookOpen,
  Coins,
  Ellipsis,
  Footprints,
  Info,
  Menu as PanelIcon,
  Plus,
  Redo2,
  Settings2,
  Share2,
  ShieldCheck,
  Ship,
  Sprout,
  Undo2,
} from 'lucide-react'
import {
  FaHammer,
  FaArrowTrendUp,
  FaWandMagicSparkles,
  FaUser,
  FaGraduationCap,
  FaGem,
  FaDragon,
} from 'react-icons/fa6'
import { PiChartBarBold, PiCoinsBold, PiCrosshairBold, PiSwordBold } from 'react-icons/pi'
import { MdChecklist, MdOutlineScreenshotMonitor } from 'react-icons/md'
import { Button } from '@/components/ui'
import { partPaths, maxBuilds } from './build'
import { Menu, Tip, route, usePlanner } from './shared'
import { useProfile } from '@/lib/state'

const groups = [
  {
    label: 'Build',
    links: [
      ['', 'Gear Builder', FaHammer],
      ['upgrade-path', 'Upgrade Path', FaArrowTrendUp],
      ['gear-optimizer', 'Gear Optimizer', FaWandMagicSparkles],
    ],
  },
  {
    label: 'Character',
    links: [
      ['character-info', 'Character Info', FaUser],
      ['skill-passives', 'Passives & Fame', FaGraduationCap],
      ['treasures', 'Treasure Tracker', FaGem],
    ],
  },
  {
    label: 'Compare',
    links: [
      ['compare/stats', 'Stats', PiChartBarBold],
      ['compare/silver', 'Silver', PiCoinsBold],
      ['compare/pve-damage', 'PvE Damage Calculator', PiCrosshairBold],
      ['compare/pvp-damage', 'PvP Damage Calculator', PiSwordBold],
    ],
  },
  {
    label: 'Reference',
    links: [
      ['brackets', 'Brackets', MdChecklist],
      ['pve/caps', 'Monster Zone AP Caps', FaDragon],
    ],
  },
  { label: 'More', links: [['screenshot', 'Screenshot it', MdOutlineScreenshotMonitor]] },
] as const

const moreTools = [
  ['journals', 'Adventure logs', BookOpen],
  ['node-war', 'Node War caps', ShieldCheck],
  ['silver-efficiency', 'Silver per AP & DP', Coins],
  ['life-gear', 'Life skill gear', Sprout],
  ['horse-gear', 'Horse gear', Footprints],
  ['ship-gear', 'Ship gear', Ship],
] as const

export function plannerTitle(view: string) {
  for (const g of groups) for (const [path, label] of g.links) if (path === view) return !view ? 'Gear planner' : label
  return moreTools.find(([path]) => path === view)?.[1] ?? 'Gear planner'
}

export function PlannerNav({ view }: { view: string }) {
  const { b, library, pick, open: show, undo, redo } = usePlanner()
  const compact = useCompactNavigation()
  const [expanded, expand] = useState(false)
  const open = (which: Parameters<typeof show>[0]) => {
    expand(false)
    show(which)
  }
  useEffect(() => expand(false), [view, b.id, compact])
  const profile = useProfile()
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented || document.querySelector('[role=dialog]')) return
      if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest('input,textarea,select')))
        return
      const action =
        e.key.toLowerCase() === 'z' ? (e.shiftKey ? redo : undo) : e.key.toLowerCase() === 'y' ? redo : undefined
      if (action) {
        e.preventDefault()
        action()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [undo, redo])
  const navigation = (
    <nav
      className="gp-nav"
      aria-label="Gear tools"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a[href]')) expand(false)
      }}
    >
      <div className="gp-links">
        {groups.map(({ label, links }) => (
          <div key={label} className="gp-nav-group">
            <h2>
              {label.slice(0, label === 'Reference' ? 3 : 4)}
              <span>{label.slice(label === 'Reference' ? 3 : 4)}</span>
            </h2>
            {links.map(([path, name, Icon]) => (
              <Link
                key={path}
                to={path ? route(path) : partPaths.build}
                aria-label={name}
                aria-current={view === path ? 'page' : undefined}
              >
                <Icon size={16} aria-hidden />
                <span>{name}</span>
                {path === 'gear-optimizer' && <small aria-hidden>New</small>}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="gp-nav-bottom">
        <div className="gp-nav-tools">
          <Menu
            label="More gear tools"
            iconOnly
            active={moreTools.some(([path]) => view === path)}
            items={[
              ...moreTools.map(([path, label, Icon]) => ({
                label,
                icon: <Icon size={16} />,
                to: route(path),
                active: path === view,
              })),
              { label: 'Artifacts & lightstones', to: partPaths.artifacts },
              { label: 'Crystal planner', to: partPaths.crystals },
              { label: 'Consumable planner', to: partPaths.consumables },
              { label: 'Skill add-on planner', to: partPaths.addons },
              { label: 'Data & calculations', icon: <Info size={15} />, action: () => open('about') },
            ]}
          >
            <Ellipsis size={18}>
              <title>More gear tools</title>
            </Ellipsis>
          </Menu>
        </div>
        <div className="gp-active-build">
          <Menu
            label="Active build"
            items={[
              ...library.builds.map((x) => ({
                label: x.name,
                active: x.id === b.id,
                action: () => pick(x.id),
                id: x.id,
              })),
              {
                label: 'New build',
                icon: <Plus size={16} />,
                action: () => open('new'),
                disabled: library.builds.length >= maxBuilds,
              },
              {
                label: 'Load preset from build',
                icon: <Archive size={16} />,
                action: () => open('apply'),
                disabled: library.builds.length < 2,
              },
            ]}
          >
            <PanelIcon size={17} />
            <span>{b.name}</span>
          </Menu>
        </div>
        <div className="gp-history">
          <Tip text="Undo last edit">
            <Button size="icon" variant="ghost" aria-label="Undo last edit" disabled={!undo} onClick={undo}>
              <Undo2 size={16} />
            </Button>
          </Tip>
          <Tip text="Redo edit">
            <Button size="icon" variant="ghost" aria-label="Redo edit" disabled={!redo} onClick={redo}>
              <Redo2 size={16} />
            </Button>
          </Tip>
          <small>{profile ? 'Autosave' : 'Saved locally'}</small>
        </div>
        <div className="gp-transfer">
          <Tip text="Material prices">
            <Button size={compact ? 'sm' : 'icon'} aria-label="Material prices" onClick={() => open('prices')}>
              <Settings2 size={17} />
              {compact && <span>Prices</span>}
            </Button>
          </Tip>
          <Tip text="Import">
            <Button size={compact ? 'sm' : 'icon'} aria-label="Import" onClick={() => open('import')}>
              <ArrowUpFromLine size={17} />
              {compact && <span>Import</span>}
            </Button>
          </Tip>
          <small aria-hidden>Prices / Import</small>
          <Tip text="Share">
            <Button size="sm" aria-label="Share" onClick={() => open('share')}>
              <Share2 size={16} />
              <span>Share</span>
            </Button>
          </Tip>
        </div>
      </div>
    </nav>
  )
  if (!compact) return navigation
  return (
    <Drawer.Root direction="left" open={expanded} onOpenChange={expand}>
      <Drawer.Trigger asChild>
        <Button aria-label="Open gear tools" variant="ghost" className="gp-nav-trigger">
          <PanelIcon size={20} />
        </Button>
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Overlay className="ui-overlay" />
        <Drawer.Content className="gp-shell gp-drawer" aria-describedby={undefined}>
          <Drawer.Title className="gp-sr">Gear planner navigation</Drawer.Title>
          {navigation}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
