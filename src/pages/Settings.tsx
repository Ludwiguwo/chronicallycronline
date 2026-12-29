import { useNavigationLanguage } from '@/lib/navigation'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Avatar } from 'radix-ui'
import {
  Bell,
  Check,
  ChevronRight,
  CloudCheck,
  CloudOff,
  Copy,
  Database,
  ExternalLink,
  IdCard,
  KeyRound,
  Link2,
  LogIn,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { DropSounds } from '@/companion/DropSounds'
import { Auth } from '@/components/Auth'
import { PlayerSettings } from '@/components/PlayerSettings'
import { featuredPath } from '@/lib/player'
import { DesktopSetup } from '@/components/DesktopSetup'
import { OfflineTools } from '@/components/OfflineTools'
import { Diagnostics } from '@/components/Diagnostics'
import { ConflictReview } from '@/components/ConflictReview'
import { PreviousSaves } from '@/components/PreviousSaves'
import { Backups } from '@/components/Backups'
import { worldOptions, useWorldSettings } from '@/lib/world'
import { AccentEditor } from '@/components/AccentEditor'
import { ScreenAwake } from '@/components/Display'
import { ClockStatus } from '@/components/ClockStatus'
import { NavigationLanguage } from '@/components/NavigationLanguage'
import { PublisherLanguage } from '@/components/PublisherLanguage'
import { Button, Empty, Input, Modal, PageTitle, Select, Switch, Tabs, Check as Checkbox } from '@/components/ui'
import { useClock } from '@/features/boss/ui'
import { useAlarmSettings } from '@/features/boss/alarms'
import { api, errorMessage, json } from '@/lib/api'
import { copyText } from '@/lib/clipboard'
import { shortDate } from '@/lib/format'
import {
  clearGuest,
  logout,
  regionNames,
  regions,
  removeAccount,
  setSaved,
  syncAccount,
  updateName,
  useAuth,
  useProfile,
  useRegion,
  useSaved,
} from '@/lib/state'
import '@/styles/settings.css'

type VisibilityItem = {
  id: string
  kind: string
  created: number
  region?: string
  part?: string
  title?: string
  parentId?: string
  parentKind?: string
}
type Confirm = { type: 'clear' | 'delete' | 'post' | 'share' | 'logout'; item?: VisibilityItem }
const actions = {
  clear: [
    'Clear guest data?',
    'This removes all guest builds, checklists, timers, sessions and preferences from this browser. Download a backup first to keep a copy. Guest links stay active until revoked.',
    'Clear guest data',
  ],
  delete: [
    'Delete account?',
    'This permanently deletes your account, cloud saves, public profile, shares, posts and likes. A separate guest profile on this device is preserved.',
    'Delete account',
  ],
  share: [
    'Revoke this link?',
    'Anyone with this link will lose access. Copies that someone already imported are unaffected.',
    'Revoke link',
  ],
  post: [
    'Remove your public post?',
    'The post and its likes will be deleted. Removing a guide, tier list or album post also removes its discussion.',
    'Remove post',
  ],
  logout: [
    'Log out other devices?',
    'You’ll stay signed in on this device. All other sessions will need to sign in again.',
    'Log out other devices',
  ],
}
function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="st-section panel">
      <h2>
        <Icon size={18} />
        {title}
      </h2>
      {children}
    </section>
  )
}
function Setting({ title, detail, children }: { title: string; detail?: ReactNode; children?: ReactNode }) {
  return (
    <div className="st-row">
      <div>
        <h3>{title}</h3>
        {detail && <div className="cc-note">{detail}</div>}
      </div>
      {children}
    </div>
  )
}
function ChangePassword({ close }: { close: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const current = values.get('current'),
      password = values.get('password')
    if (password !== values.get('repeat')) {
      setError('The new passwords don’t match.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await json('/api/account/password', { current, password }, 'PUT')
      toast.success('Password changed. Other devices are signed out.')
      close()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      onOpenChange={(v) => !v && !busy && close()}
      title="Change password"
      description="Choose a unique site password of at least ten characters. You’ll be logged out on other devices."
    >
      <form onSubmit={submit} className="cc-form-box">
        <Input
          label="Current password"
          name="current"
          type="password"
          autoComplete="current-password"
          required
          maxLength={256}
        />
        <Input
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={256}
        />
        <Input
          label="Repeat new password"
          name="repeat"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={256}
        />
        {error && (
          <p className="cc-error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" loading={busy}>
          Save password
        </Button>
      </form>
    </Modal>
  )
}
function Account({ confirm }: { confirm: (action: Confirm) => void }) {
  const { profile, offline, pending, conflict } = useAuth()
  const [login, setLogin] = useState(false)
  const [password, setPassword] = useState(false)
  const [name, setName] = useState(profile?.name ?? '')
  useEffect(() => setName(profile?.name ?? ''), [profile?.name])
  const [busy, setBusy] = useState('')
  async function run(key: string, fn: () => Promise<unknown>, message: string) {
    if (busy) return
    setBusy(key)
    try {
      await fn()
      toast.success(message)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy('')
    }
  }
  return (
    <>
      <Section title="Account" icon={UserRound}>
        <div className="st-identity">
          <Avatar.Root className="cc-avatar">
            <Avatar.Image src={profile?.avatar} alt="" />
            <Avatar.Fallback>
              {profile ? profile.name.charAt(0).toUpperCase() : <UserRound size={23} />}
            </Avatar.Fallback>
          </Avatar.Root>
          <div>
            <h3>{profile?.name ?? 'Guest adventurer'}</h3>
            <div className="cc-note">
              {profile
                ? profile.discord
                  ? 'Signed in with Discord'
                  : 'ChronicallyCronline account'
                : 'Your progress is saved in this browser.'}
            </div>
          </div>
          {profile ? (
            <Button disabled={!!busy} loading={busy === 'out'} onClick={() => void run('out', logout, 'Logged out')}>
              <LogOut size={15} />
              Log out
            </Button>
          ) : (
            <Button variant="primary" onClick={() => setLogin(true)}>
              <LogIn size={15} />
              Log in or register
            </Button>
          )}
        </div>
        {profile && (
          <Setting title="Family name" detail="Used for sign-in and displayed on your posts and public profile.">
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault()
                void run('rename', () => updateName(name.trim()), 'Name updated')
              }}
            >
              <Input
                aria-label="Family name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={2}
                maxLength={32}
                required
              />
              <Button
                type="submit"
                variant="primary"
                loading={busy === 'rename'}
                disabled={!!busy || name.trim() === profile.name}
              >
                Save
              </Button>
            </form>
          </Setting>
        )}
        <Setting
          title="Device sync"
          detail={
            !profile
              ? 'Log in to copy guest progress and sync new changes across devices.'
              : conflict
                ? 'Sync paused. Choose which changes to keep before saving to this account.'
                : offline
                  ? 'Sync paused. Your latest changes are still on this device.'
                  : pending
                    ? pending + ' pending changes'
                    : 'All changes are synced.'
          }
        >
          {conflict ? (
            <ConflictReview conflict={conflict} />
          ) : profile ? (
            <Button
              onClick={() => void run('sync', syncAccount, 'Account synced')}
              disabled={!!busy}
              loading={busy === 'sync'}
            >
              <RefreshCw size={15} />
              Sync now
            </Button>
          ) : (
            <span className="st-status">{offline ? <CloudOff size={16} /> : <Database size={16} />}Local only</span>
          )}
        </Setting>
        {profile && !profile.discord && (
          <Setting title="Password">
            <Button onClick={() => setPassword(true)}>
              <KeyRound size={15} />
              Change password
            </Button>
          </Setting>
        )}
        {profile && (
          <Setting title="Active sessions" detail="End all other sessions for this account.">
            <Button onClick={() => confirm({ type: 'logout' })}>Log out other devices</Button>
          </Setting>
        )}
      </Section>
      <Section title="Saved data" icon={Database}>
        <Setting title="Desktop window" detail="Install the app on this device or choose which tool opens first.">
          <DesktopSetup />
        </Setting>
        <OfflineTools />
        <Setting
          title="Backup and restore"
          detail="Export personal records as JSON or review a backup before restoring. Passwords and public links are excluded."
        >
          <Backups key={profile?.id ?? 'guest'} />
        </Setting>
        <PreviousSaves />
        {profile ? (
          <Setting title="Delete account" detail="Permanently remove this account and its content.">
            <Button variant="danger" onClick={() => confirm({ type: 'delete' })}>
              <Trash2 size={15} />
              Delete account
            </Button>
          </Setting>
        ) : (
          <Setting title="Clear this browser" detail="Reset local guest preferences and progress.">
            <Button variant="danger" onClick={() => confirm({ type: 'clear' })}>
              <Trash2 size={15} />
              Clear guest data
            </Button>
          </Setting>
        )}
      </Section>
      <Auth open={login} onOpenChange={setLogin} />
      {password && <ChangePassword close={() => setPassword(false)} />}
    </>
  )
}
function Preferences() {
  const { t: labelFor } = useNavigationLanguage()
  const region = useRegion()
  const clock = useClock()
  const { settings } = useAlarmSettings()
  const [widgets, setWidgets] = useWorldSettings()
  const [worldBar, showWorldBar] = useSaved('header.world', true)
  const [rules] = useSaved<{ enabled: boolean }[]>('market.alerts.' + region, [])
  const notices = [
    [
      'World bosses',
      settings.on
        ? settings.selected.length + ' selected · ' + settings.leads.join(', ') + ' min lead times'
        : 'No scheduled boss reminders',
      '/boss-timer',
    ],
    ['Market alerts', rules.filter((r) => r.enabled).length + ' active for PC ' + region, '/market-alerts'],
    ['Session alerts', 'Check crafting progress, loot gauge, buffs and goal reminders.', '/app#session-alerts'],
    ['Consumable timers', 'Adjust the grind timer and recurring buff reminders.', '/grind-timer'],
    ['Daily checklist', 'Set recurring objectives and reset preferences.', '/checklist'],
  ]
  return (
    <>
      <Section title={labelFor('Game preferences')} icon={Monitor}>
        <Setting title="PC region" detail="Drives market prices, boss schedules and regional community reports.">
          <Select
            aria-label="PC region"
            value={region}
            options={regions.map((r) => ({ value: r, label: 'PC · ' + regionNames[r] }))}
            onChange={(value) => setSaved('region', value)}
          />
        </Setting>
        <Setting
          title={labelFor('Navigation language')}
          detail="Applies to navigation, tool names, search, homepage labels and market items. Guide text and detailed tool controls are in English."
        >
          <NavigationLanguage setting />
        </Setting>
        <Setting
          title={labelFor('Publisher language')}
          detail="Choose the language for official NA/EU news, event notices and video listings."
        >
          <PublisherLanguage />
        </Setting>
        <Setting title="Site accent" detail="Adjust highlighted controls, active pages and links.">
          <AccentEditor />
        </Setting>
        <ScreenAwake />
        <Setting
          title="Desktop timer bar"
          detail="Show the game clock, upcoming bosses and active timer above the navigation."
        >
          <Switch aria-label="Show desktop timer bar" checked={worldBar} onChange={showWorldBar} />
        </Setting>
        {worldBar && (
          <div className="st-widgets row">
            {worldOptions.map(([key, label]) => (
              <Checkbox
                key={key}
                checked={widgets[key]}
                onChange={(value) => setWidgets({ ...widgets, [key]: value })}
                label={label}
              />
            ))}
          </div>
        )}
        <Setting title="Boss time zone" detail="Applies to the homepage and the full boss schedule.">
          <Select aria-label="Boss time zone" value={clock.mode} options={clock.options} onChange={clock.setMode} />
        </Setting>
        <Setting title="Clock format">
          <Select
            aria-label="Clock format"
            value={clock.format}
            onChange={clock.setFormat}
            options={[
              { label: '24 hour', value: '24' },
              { label: '12 hour', value: '12' },
            ]}
          />
        </Setting>
        <ClockStatus />
      </Section>
      <Section title="Alerts and reminders" icon={Bell}>
        <p className="cc-note st-help">
          Keep a ChronicallyCronline tab open. Your browser may delay background timers or require permission for
          desktop notifications.
        </p>
        <Setting
          title="Loot alerts and sound library"
          detail="Choose rules for valuable drops and manage local audio clips."
        >
          <DropSounds />
        </Setting>
        {notices.map(([title, detail, path]) => (
          <Link className="st-alert" key={path} to={path}>
            <span>
              {title}
              <small>{detail}</small>
            </span>
            <ChevronRight size={17} />
          </Link>
        ))}
      </Section>
    </>
  )
}
function sharePath(item: VisibilityItem) {
  if (item.kind === 'gear') {
    const paths: Record<string, string> = {
      artifacts: '/artifacts/combat/lightstone/sets',
      crystals: '/crystal-planner/user',
      consumables: '/consumable-planner/user',
      addons: '/skill-addon-planner/user',
    }
    return (
      (item.part && Object.hasOwn(paths, item.part) ? paths[item.part] : '/character/default') + '?share=' + item.id
    )
  }
  if (item.kind === 'enhance-plan') return '/enhancing-simulator?share=' + item.id
  if (item.kind === 'class-tiers') return '/tier-list?share=' + item.id
  if (item.kind === 'beauty-album') return '/beauty-album/presets?share=' + item.id
  return null
}
function publicPath(item: VisibilityItem) {
  const link = featuredPath(item)
  if (link) return link
  if (item.kind.startsWith('guide-')) return '/guides/post/' + item.kind.slice(6) + '#discussion'
  if (item.kind.startsWith('looks-chat-') && item.parentId) {
    if (item.parentKind === 'class-tiers') return '/tier-list/view/' + item.parentId + '#discussion'
    if (item.parentKind === 'beauty-album') return '/beauty-album/preset/post-' + item.parentId + '#discussion'
  }
  if (item.kind === 'grind') return '/grind-tracker/league'
  if (item.kind === 'field-reports') return '/boss-timer#field-reports'
  if (item.kind === 'edana-ledger') return '/server-buffs#edana-ledger'
  if (item.kind === 'boss-health') return '/boss-timer#boss-health'
  if (item.kind === 'edana-rulers') return '/server-buffs#edana-rulers'
  if (item.kind === 'videos') return '/videos'
  if (item.kind === 'coupons') return '/coupons'
  if (item.kind === 'golden-pig') return '/golden-pig-cave-tracker'
  if (item.kind === 'server-buffs') return '/server-buffs'
  if (item.kind === 'greater-bosses') return '/greater-world-bosses'
  return null
}
function SharedContent({
  posts,
  confirm,
  revision,
}: {
  posts: boolean
  confirm: (v: Confirm) => void
  revision: number
}) {
  const profile = useProfile()
  const [items, setItems] = useState<VisibilityItem[]>()
  const [failed, setFailure] = useState(false)
  const [refresh, reload] = useState(0)
  useEffect(() => {
    let active = true
    setFailure(false)
    if (posts && !profile) return
    api<{ items: VisibilityItem[] }>(posts ? '/api/posts' : '/api/shares')
      .then((r) => {
        if (active) setItems(r.items)
      })
      .catch(() => {
        if (active) setFailure(true)
      })
    return () => {
      active = false
    }
  }, [posts, profile, revision, refresh])
  if (posts && !profile) return null
  return (
    <Section title={posts ? 'Public contributions' : 'Shared links'} icon={posts ? ShieldCheck : Link2}>
      <p className="cc-note st-help">
        {posts
          ? 'Remove a regional report, comment, ranking or other post you published on this site.'
          : 'Anyone with a link can view its snapshot. Revoking a link leaves your saved original intact.'}
        {!profile && ' Guest links can be managed while the ownership cookie remains in this browser.'}
      </p>
      {failed ? (
        <Empty title="Unable to load records">
          <Button onClick={() => reload((v) => v + 1)}>Try again</Button>
        </Empty>
      ) : !items ? (
        <div className="cc-loading">
          <span />
          <span />
        </div>
      ) : items.length === 0 ? (
        <Empty
          title={posts ? 'No public posts' : 'No shared links'}
          description={
            posts
              ? 'Your contributions will appear here.'
              : 'Create a link for a gear build, enhancement plan, tier list or look.'
          }
        />
      ) : (
        items.map((item) => {
          const path = posts ? publicPath(item) : sharePath(item)
          return (
            <Setting
              key={item.id}
              title={
                (item.title ||
                  (item.kind.startsWith('guide-')
                    ? 'Guide comment'
                    : item.kind.startsWith('looks-chat-')
                      ? 'Album or tier list comment'
                      : item.kind.replaceAll('-', ' '))) + (item.region ? ' · ' + item.region : '')
              }
              detail={shortDate(item.created, true) + ' · ' + item.id.slice(0, 8)}
            >
              <div className="row">
                {path && (
                  <>
                    <Button asChild size="sm">
                      <Link to={path}>
                        <ExternalLink size={14} />
                        Open
                      </Link>
                    </Button>
                    <Button size="sm" onClick={() => void copyText(location.origin + path, 'Link copied')}>
                      <Copy size={14} />
                      Copy
                    </Button>
                  </>
                )}
                <Button size="sm" variant="danger" onClick={() => confirm({ type: posts ? 'post' : 'share', item })}>
                  <Trash2 size={14} />
                  {posts ? 'Delete' : 'Revoke'}
                </Button>
              </div>
            </Setting>
          )
        })
      )}
    </Section>
  )
}
export default function Settings() {
  const { t: labelFor } = useNavigationLanguage()
  const profile = useProfile()
  const [params, change] = useSearchParams()
  const tab =
    ['account', 'preferences', 'sharing', 'profile', 'diagnostics'].find((t) => t === params.get('tab')) ?? 'account'
  const [action, confirm] = useState<Confirm>()
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, update] = useState(0)
  const close = () => {
    confirm(undefined)
    setValue('')
  }
  async function perform() {
    if (!action || busy) return
    const { type, item } = action
    setBusy(true)
    try {
      if (type === 'delete') await removeAccount()
      if (type === 'logout') await json('/api/account/logout-others', {})
      if (type === 'clear') clearGuest()
      if (type === 'share' && item) await json('/api/share/' + item.id, {}, 'DELETE')
      if (type === 'post' && item) await json('/api/board/' + item.kind + '/' + item.id, {}, 'DELETE')
      toast.success(
        {
          clear: 'Guest progress cleared',
          delete: 'Account deleted',
          logout: 'Other devices signed out',
          share: 'Link revoked',
          post: 'Post deleted',
        }[type],
      )
      update((x) => x + 1)
      close()
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  const auth = params.get('auth')
  return (
    <div className="st-page cc-doc-column">
      <PageTitle title="Settings" description="Manage your account, game preferences and shared content.">
        <Button asChild variant="ghost">
          <Link to="/privacy">
            <ShieldCheck size={16} />
            {labelFor('Privacy & terms')}
          </Link>
        </Button>
      </PageTitle>
      {auth && auth !== 'ok' && (
        <p className="cc-error" role="alert">
          Discord sign-in {auth === 'cancelled' ? 'was cancelled' : 'couldn’t finish'}. Try again from Log in.
        </p>
      )}
      <Tabs
        value={tab}
        onChange={(tab) => change({ tab })}
        aria-label="Settings"
        options={[
          {
            value: 'account',
            label: (
              <>
                <UserRound size={15} />
                {labelFor('Account & data')}
              </>
            ),
          },
          {
            value: 'preferences',
            label: (
              <>
                <Monitor size={15} />
                {labelFor('Preferences')}
              </>
            ),
          },
          {
            value: 'sharing',
            label: (
              <>
                <Link2 size={15} />
                {labelFor('Sharing & posts')}
              </>
            ),
          },
          {
            value: 'profile',
            label: (
              <>
                <IdCard size={15} />
                {labelFor('Public profile')}
              </>
            ),
          },
          {
            value: 'diagnostics',
            label: (
              <>
                <Monitor size={15} />
                {labelFor('Diagnostics')}
              </>
            ),
          },
        ]}
      />
      <div className="stack st-body" key={profile?.id ?? 'guest'}>
        {tab === 'account' ? (
          <Account confirm={confirm} />
        ) : tab === 'preferences' ? (
          <Preferences />
        ) : tab === 'profile' ? (
          <PlayerSettings />
        ) : tab === 'diagnostics' ? (
          <Diagnostics />
        ) : (
          <>
            <SharedContent posts={false} revision={revision} confirm={confirm} />
            <SharedContent posts revision={revision} confirm={confirm} />
          </>
        )}
      </div>
      {action && (
        <Modal
          open
          onOpenChange={(v) => !v && !busy && close()}
          title={actions[action.type][0]}
          description={actions[action.type][1]}
        >
          <div className="stack">
            {action.type === 'delete' && (
              <Input
                label="Type DELETE to confirm"
                autoComplete="off"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            )}
            <div className="row cc-actions-end">
              <Button onClick={close} disabled={busy}>
                Cancel
              </Button>
              <Button
                loading={busy}
                onClick={perform}
                variant="danger"
                disabled={action.type === 'delete' && value !== 'DELETE'}
              >
                {actions[action.type][2]}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
