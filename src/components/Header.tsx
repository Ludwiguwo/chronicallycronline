import { useNavigationLanguage } from '@/lib/navigation'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Avatar, DropdownMenu, Popover } from 'radix-ui'
import { Drawer } from 'vaul'
import { FaScaleBalanced, FaWandMagicSparkles, FaShieldHalved, FaDragon } from 'react-icons/fa6'
import {
  Bell,
  BellRing,
  BookOpen,
  Bookmark,
  ChevronDown,
  ChevronRight,
  CloudOff,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  Monitor,
  Search,
  Settings,
  UserRound,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'
import { useAuth, useProfile, useSaved, logout } from '@/lib/state'
import { errorMessage } from '@/lib/api'
import { ToolList, CommunityList } from './ToolList'
import { Button } from './ui'
import { Auth } from './Auth'
import { ClockWarning } from './ClockStatus'
import { WorldBar } from './WorldBar'
import { RegionMenu } from './RegionMenu'
import { allTools, otherPages, groups } from '@/data/tools'
import { useAlarmSettings } from '@/features/boss/alarms'
import { guideLink, guides } from '@/data/guides'
import { useRegion } from '@/lib/state'
const SiteSearch = lazy(() => import('./Search').then((m) => ({ default: m.SiteSearch })))

export function Brand() {
  return (
    <Link to="/" className="cc-brand" aria-label="ChronicallyCronline home">
      <img alt="" src="/crest.svg" width={45} height={45} />
      <span>
        Chronically<span>Cronline</span>
      </span>
    </Link>
  )
}
const primary = [
  ['Home', '/'],
  ['Central Market', '/market'],
  ['Grind Tracker', '/grind-tracker/user/summary'],
  ['Gear Planner', '/character/default'],
]
const trackerPrimary = [
  ['Central Market', '/market', FaScaleBalanced],
  ['Grind Tracker', '/grind-tracker/user/summary', FaWandMagicSparkles],
  ['Boss Timer', '/boss-timer', FaDragon],
  ['Gear Planner', '/character/default', FaShieldHalved],
] as const
function DesktopNav() {
  const { t: labelFor } = useNavigationLanguage()
  const location = useLocation()
  const query = new URLSearchParams(location.search)
  const tierDirectory = /^\/tier-list\/?$/.test(location.pathname)
    && !['view','spot','class','share'].some(k=>query.has(k))
    && !['PvE','PvP','Other'].includes(query.get('category') ?? '')
  const tracker = location.pathname.startsWith('/grind-tracker') || location.pathname === '/grind-timer'
    || tierDirectory || /^\/tier-list\/[\w]+-[\w-]+\/?$/.test(location.pathname)
  const entries = tracker ? trackerPrimary : primary.map(([label, path]) => [label, path, undefined] as const)
  const [menu, setMenu] = useState('')
  useEffect(() => setMenu(''), [location.pathname])
  return (
    <nav className="cc-main-nav" aria-label="Main navigation">
      {entries.map(([label, path, Icon]) => (
        <NavLink
          key={path}
          to={path}
          end={path === '/'}
          className={({ isActive }) =>
            clsx('cc-nav-link', {
              active:
                isActive ||
                (path.includes('character') && location.pathname.startsWith('/character/')) ||
                (path.includes('grind') && location.pathname.startsWith('/grind-tracker/')),
            })
          }
        >
          {Icon && <span className="gt-nav-icon"><Icon size={15}/></span>}
          {labelFor(label)}
        </NavLink>
      ))}
      <Popover.Root open={menu === 'tools'} onOpenChange={(v) => setMenu(v ? 'tools' : '')}>
        <Popover.Trigger className={clsx('cc-nav-link', { active: location.pathname === '/tools' })}>
          {labelFor('Tools')} <ChevronDown size={14} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            sideOffset={7}
            collisionPadding={18}
            className="cc-menu tools-popover"
            onOpenAutoFocus={(e) => e.preventDefault()}
            aria-label="All tools"
          >
            <ToolList done={() => setMenu('')} />
            <footer className="cc-menu-footer">
              <Link to="/tools" onClick={() => setMenu('')}>
                <LayoutGrid size={16} />
                {labelFor('All tools')} ({allTools.length})<ChevronRight size={16} />
              </Link>
              <Link to="/app" onClick={() => setMenu('')}>
                <Monitor size={16} />
                {labelFor('Companion')}
              </Link>
            </footer>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Popover.Root open={menu === 'guides'} onOpenChange={(v) => setMenu(v ? 'guides' : '')}>
        <Popover.Trigger className={clsx('cc-nav-link', { active: location.pathname.startsWith('/guides') })}>
          {labelFor('Guides')} <ChevronDown size={14} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            sideOffset={7}
            align="center"
            collisionPadding={18}
            className="cc-menu guides-popover"
            onOpenAutoFocus={(e) => e.preventDefault()}
            aria-label="Guides and resources"
          >
            <div>
              <h3>{labelFor('Resources')}</h3>
              <CommunityList done={() => setMenu('')} />
            </div>
            <div>
              <h3>{labelFor('Featured guides')}</h3>
              {guides.slice(0, 5).map((g) => (
                <Link className="cc-menu-guide" onClick={() => setMenu('')} key={g.slug} to={guideLink(g.slug)}>
                  <img alt="" src={'/images/art/' + g.art + '.webp'} />
                  {g.title}
                </Link>
              ))}
              <Link to="/guides" onClick={() => setMenu('')} className="cc-more-link">
                {labelFor('All guides')}
                <ChevronRight size={15} />
              </Link>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {tracker && <Link className="cc-nav-link gt-app-link" to="/app" aria-label="Companion"><Monitor size={18}/><span>Companion</span></Link>}
    </nav>
  )
}
function AlertMenu() {
  const { t: labelFor } = useNavigationLanguage()
  const { settings } = useAlarmSettings()
  const [open, setOpen] = useState(false)
  const region = useRegion()
  const [market] = useSaved<{ enabled: boolean }[]>('market.alerts.' + region, [])
  const selected = settings.on ? settings.selected : []
  const alerts = market.filter((a) => a.enabled).length
  const entries = [
    {
      icon: BellRing,
      path: '/boss-timer',
      title: 'Boss reminders',
      detail: selected.length ? selected.join(', ') : 'Choose bosses and alert times',
    },
    {
      icon: Bell,
      path: '/market-alerts',
      title: 'Market Alerts',
      detail: alerts ? alerts + ' active in ' + region : 'Watch an item’s stock or price',
    },
    { icon: Bookmark, path: '/grind-timer', title: 'Grind Timer', detail: 'Set reminders for your consumables' },
  ]
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className="cc-action cc-alerts-trigger"
        aria-label="Alerts and reminders"
        title="Alerts and reminders"
      >
        <Bell size={20} />
        {selected.length + alerts > 0 && <i />}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="cc-menu notifications-menu"
          sideOffset={13}
          align="end"
          collisionPadding={15}
          aria-label="Alert settings"
        >
          <h3>{labelFor('Alerts & reminders')}</h3>
          {entries.map((t) => (
            <Link to={t.path} key={t.path} onClick={() => setOpen(false)}>
              <t.icon size={18} />
              <span>
                {labelFor(t.title)}
                <small>{t.detail}</small>
              </span>
              <ChevronRight size={15} />
            </Link>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
function Account({ login }: { login: () => void }) {
  const { t: labelFor } = useNavigationLanguage()
  const profile = useProfile()
  const offline = useAuth((s) => s.offline)
  const pending = useAuth((s) => s.pending)
  const conflict = useAuth((s) => s.conflict)
  if (!profile)
    return (
      <Button variant="primary" className="nav-login" onClick={login}>
        <UserRound size={16} />
        {labelFor('Log in')}
      </Button>
    )
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="profile-trigger" aria-label="Your profile">
        <Avatar.Root className="cc-avatar">
          <Avatar.Image src={profile.avatar} alt="" />
          <Avatar.Fallback>{profile.name[0]?.toUpperCase()}</Avatar.Fallback>
        </Avatar.Root>
        {offline ? <CloudOff size={16} /> : <ChevronDown size={14} />}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="cc-menu profile-list" sideOffset={10} align="end">
          <DropdownMenu.Label className="profile-name">
            {profile.name}
            <small>
              {conflict
                ? 'Review sync changes'
                : offline
                  ? 'Sync paused'
                  : pending
                    ? 'Saving changes…'
                    : 'Changes synced'}
            </small>
          </DropdownMenu.Label>
          <DropdownMenu.Item asChild>
            <Link className="cc-menu-item" to="/settings">
              <Settings size={16} />
              {labelFor('Settings')}
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <Link className="cc-menu-item" to="/settings?tab=profile">
              <UserRound size={16} />
              {labelFor('Public profile')}
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <Link className="cc-menu-item" to="/guides?saved=1">
              <Bookmark size={16} />
              {labelFor('Saved guides')}
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className="cc-menu-item"
            onSelect={() =>
              void logout()
                .then(() => toast.success('Logged out'))
                .catch((e) => toast.error(errorMessage(e)))
            }
          >
            <LogOut size={16} />
            {labelFor('Log out')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
function NavigationDrawer({ login, search }: { login: () => void; search: () => void }) {
  const { t: labelFor } = useNavigationLanguage()
  const [open, setOpen] = useState(false)
  const profile = useProfile()
  const done = () => setOpen(false)
  return (
    <Drawer.Root direction="left" open={open} onOpenChange={setOpen}>
      <Drawer.Trigger className="cc-action cc-hamburger" aria-label="Open navigation">
        <Menu size={23} />
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Overlay className="ui-overlay" />
        <Drawer.Content className="cc-drawer" aria-describedby={undefined}>
          <div className="cc-drawer-top">
            <Drawer.Title>ChronicallyCronline</Drawer.Title>
            <Drawer.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close navigation">
                <X size={20} />
              </Button>
            </Drawer.Close>
          </div>
          <div className="cc-drawer-flow">
            <div className="gt-compact-tools" hidden>
              <button type="button" className="tool-menu-link" onClick={()=>{done();search()}}>
                <Search size={17}/>{labelFor('Search')}
              </button>
              <AlertMenu/>
            </div>
            {primary.map(([label, path]) => (
              <Link className="tool-menu-link" key={path} to={path} onClick={done}>
                {labelFor(label)}
              </Link>
            ))}
            <CommunityList done={done} />
            <Link to="/tools" className="tool-menu-link" onClick={done}>
              <LayoutGrid size={17} />
              {labelFor('All tools')}
            </Link>
            <Link to="/settings" className="tool-menu-link" onClick={done}>
              <Settings size={17} />
              {labelFor('Settings')}
            </Link>
            {!profile && (
              <Button
                onClick={() => {
                  done()
                  login()
                }}
                variant="primary"
              >
                <LogIn size={16} />
                {labelFor('Log in')}
              </Button>
            )}
            <ToolList done={done} />
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
export function Header() {
  const { locale } = useNavigationLanguage()
  const [searchOpen, setSearchOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (e.defaultPrevented) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((v) => !v)
      } else if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(e.target as Element)?.closest('input,textarea,select,[contenteditable],[role=dialog]')
      ) {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    document.addEventListener('keydown', keydown)
    return () => document.removeEventListener('keydown', keydown)
  }, [])
  return (
    <>
      <a href="#main" className="cc-skip">
        Skip to content
      </a>
      <header className="site-header" lang={locale}>
        <WorldBar />
        <div className="cc-header-inner">
          <NavigationDrawer login={() => setAuthOpen(true)} search={()=>setSearchOpen(true)} />
          <Brand />
          <DesktopNav />
          <div className="cc-actions">
            <button
              type="button"
              className="cc-action nav-search"
              aria-label="Search tools, guides and market items"
              title="Search (Ctrl + K)"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={20} />
              <kbd>{navigator.platform?.includes('Mac') ? '⌘ K' : 'Ctrl K'}</kbd>
            </button>
            <AlertMenu />
            <div className="cc-divider" />
            <RegionMenu />
            <Account login={() => setAuthOpen(true)} />
          </div>
        </div>
      </header>
      <ClockWarning />
      {searchOpen && (
        <Suspense fallback={null}>
          <SiteSearch open={searchOpen} onOpenChange={setSearchOpen} />
        </Suspense>
      )}
      <Auth open={authOpen} onOpenChange={setAuthOpen} />
    </>
  )
}
export function Footer() {
  const { t: labelFor } = useNavigationLanguage()
  return (
    <footer className="cc-footer">
      <div className="cc-shell">
        <div className="cc-footer-links">
          <div>
            <Brand />
            <p>Unofficial Black Desert Online companion for PC.</p>
          </div>
          <div>
            <h3>{labelFor('Tools')}</h3>
            {[...groups.slice(0, 3).map((g) => g.tools[0]), groups[4].tools[0], otherPages[0]].map((t) => (
              <Link key={t.path} to={t.path}>
                {labelFor(t.name)}
              </Link>
            ))}
          </div>
          <div>
            <h3>{labelFor('Resources')}</h3>
            {otherPages.slice(1, 6).map((t) => (
              <Link key={t.path} to={t.path}>
                {labelFor(t.name)}
              </Link>
            ))}
          </div>
          <div>
            <h3>ChronicallyCronline</h3>
            {otherPages.slice(6).map((t) => (
              <Link key={t.path} to={t.path}>
                {labelFor(t.name)}
              </Link>
            ))}
            <Link to="/privacy">{labelFor('Privacy & terms')}</Link>
          </div>
        </div>
        <div className="cc-colophon">
          <span>
            Black Desert Online and its game artwork belong to Pearl Abyss. This fan site is independent and has no
            official endorsement.
          </span>
          <a href="https://www.naeu.playblackdesert.com/en-US/Policy?policyNo=84" rel="noreferrer" target="_blank">
            <BookOpen size={14} /> Fan guidelines
          </a>
        </div>
      </div>
    </footer>
  )
}
