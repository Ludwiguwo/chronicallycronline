import { characterOptions } from './character'
import { classChangeDetails, confirmClassChange } from './classChange'
import { lazy, Suspense, useMemo, useState } from 'react'
import { Loading } from '@/components/Loading'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Tooltip } from 'radix-ui'
import clsx from 'clsx'
import { toast } from 'sonner'
import {
  Archive,
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpen,
  Boxes,
  ChartNoAxesColumn,
  Check,
  Copy,
  Ellipsis,
  FlaskConical,
  Footprints,
  Gem,
  GitCompare,
  HandCoins,
  Info,
  Layers3,
  Pencil,
  Plus,
  Redo2,
  Route,
  Share2,
  Ship,
  Shield,
  ShieldCheck,
  Sparkles,
  Sprout,
  Coins,
  Swords,
  Trash2,
  Trophy,
  Undo2,
  UserRound,
  WandSparkles,
} from 'lucide-react'
import { Button, Input, Modal, PageTitle, Select } from '@/components/ui'
import { moveSaved, useProfile, useSaved } from '@/lib/state'
import { classNames } from '@/lib/classes'
import {
  calculate,
  initialLibrary,
  maxBuilds,
  partPaths,
  withClass,
  withSpecialization,
  type Build,
  type Library,
  type Part,
} from './build'
import { readLibrary, sizeOf } from './validation'
import {addBuild,characterBuilds,detachCharacter,editBuild,removeBuild,reorderBuilds,restoreRevision,revision,type Revision} from './characterBuilds'
import {changedLinks,isCurrent,reverseChanges,shelfEdit,type ShelfChange} from './loadoutHistory'
import {createPlannerSession} from './plannerSession'
import { Menu, Numeric, Planner, Tip, options, route, usePlanner, type DialogType, type PlannerContext } from './shared'
import { LibraryDialogs, downloadJSON } from './LibraryDialogs'
import { PriceButton } from './MaterialPrices'
import EquipmentPage from './EquipmentPage'
import ArtifactsPage from './ArtifactsPage'
import CrystalPage from './CrystalPage'
import ConsumablesPage from './ConsumablesPage'
import AddonsPage from './AddonsPage'
import CharacterPage from './CharacterPage'
import { ComparisonProvider } from './ComparisonWorkspace'
import {PlannerNav,plannerTitle} from './PlannerNav'
import './gear.css'
import './planner.css'

// Keep the build session and comparison provider mounted as tools load.
const ComparisonPage = lazy(() => import('./ComparisonPage'))
const ScreenshotPage = lazy(() => import('./ScreenshotPage'))
const UpgradePage = lazy(() => import('./UpgradePage'))
const TargetPage = lazy(() => import('./TargetPage'))
const NodeWarPage = lazy(() => import('./NodeWarPage'))
const SilverEfficiencyPage = lazy(() => import('./SilverEfficiencyPage'))
const LifeGearPage = lazy(() => import('./LifeGearPage'))
const VehiclePage = lazy(() => import('./VehiclePage'))

const navigation = [
  { id: 'build', label: 'Equipment', icon: Shield },
  { id: 'artifacts', label: 'Artifacts', icon: Boxes },
  { id: 'crystals', label: 'Crystals', icon: Gem },
  { id: 'consumables', label: 'Consumables', icon: FlaskConical },
  { id: 'addons', label: 'Skill add-ons', icon: Sparkles },
] as const
const titles: Record<Part, string> = {
  build: 'Gear planner',
  artifacts: 'Artifacts & lightstones',
  crystals: 'Crystal planner',
  consumables: 'Consumable planner',
  addons: 'Skill add-on planner',
}
const character = [
  { path: 'character-info', label: 'Character info', icon: UserRound },
  { path: 'journals', label: 'Adventure logs', icon: BookOpen },
  { path: 'skill-passives', label: 'Passives & guild fame', icon: Layers3 },
  { path: 'treasures', label: 'Treasure tracker', icon: Trophy },
]
const utilities = [
  { path: 'life-gear', label: 'Life skill gear', icon: Sprout },
  { path: 'horse-gear', label: 'Horse gear', icon: Footprints },
  { path: 'ship-gear', label: 'Ship gear', icon: Ship },
]
const analysis = [
  { path:'screenshot',label:'Screenshot it',icon:Share2 },
  { path: 'upgrade-path', label: 'Upgrade path', icon: Route },
  { path: 'gear-optimizer', label: 'Gear optimizer', icon: WandSparkles },
  { path: 'compare/stats', label: 'Compare stats', icon: GitCompare },
  { path: 'compare/silver', label: 'Compare silver', icon: HandCoins },
  { path: 'silver-efficiency', label: 'Silver per AP & DP', icon: Coins },
  { path: 'compare/pve-damage', label: 'PvE calculator', icon: Swords },
  { path: 'compare/pvp-damage', label: 'PvP calculator', icon: Shield },
  { path: 'pve/caps', label: 'Monster zone caps', icon: ChartNoAxesColumn },
  { path: 'node-war', label: 'Node War caps', icon: ShieldCheck },
  { path: 'brackets', label: 'AP & DP brackets', icon: Layers3 },
]
function routeInfo(path: string) {
  const part =
    (Object.keys(partPaths) as Part[]).find((k) => path.split('/')[1] === partPaths[k].split('/')[1]) ?? 'build'
  const view =
    part === 'build'
      ? ([...character, ...utilities, ...analysis].find((x) => path.endsWith('/' + x.path))?.path ?? '')
      : ''
  return { part, view }
}
function Topbar({ view, undo, redo }: { view: string; undo?: () => void; redo?: () => void }) {
  const { b, library, change, pick, open, part } = usePlanner()
  const [nextClass, setNextClass] = useState('')
  const profile = useProfile()
  const activeChar = character.find((i) => i.path === view)
  const activeCalc = analysis.find((i) => i.path === view)
  const activeUtility = utilities.find((i) => i.path === view)
  const list = (items: typeof character) =>
    items.map((i) => ({
      label: i.label,
      to: route(i.path),
      active: view === i.path,
      icon: <i.icon size={16} />,
    }))
  const inputCls = (cls: string) => {
    if (cls === b.cls) return
    if (confirmClassChange(characterBuilds(library, b.id), cls)) setNextClass(cls)
    else change(withClass(b, cls))
  }
  const full = library.builds.length >= maxBuilds
  return (
    <>
      <PageTitle
        title={activeChar?.label ?? activeCalc?.label ?? activeUtility?.label ?? titles[part]}
        actions={
          <>
            {part === 'build' && <PriceButton />}
            <Button size="sm" onClick={() => open('import')}>
              <ArrowUpFromLine size={15} />
              Import
            </Button>
            <Button size="sm" onClick={() => open('share')}>
              <Share2 size={15} />
              Share
            </Button>
            <Button size="sm" disabled={full} variant="primary" onClick={() => open('new')}>
              <Plus size={16} />
              New build
            </Button>
          </>
        }
      />
      <div className="gear-toolbar">
        <div className="gear-build-picker">
          <Select
            aria-label="Active build"
            value={b.id}
            onChange={pick}
            options={library.builds.map((o) => ({ value: o.id, label: o.name }))}
          />
          <Menu
            label="Manage build"
            iconOnly
            items={[
              { label: 'Rename', icon: <Pencil size={15} />, action: () => open('rename') },
              { label: 'Save as a copy', icon: <Copy size={15} />, action: () => open('copy'), disabled: full },
              {
                label: 'Load preset from build',
                icon: <Archive size={15} />,
                action: () => open('apply'),
                disabled: library.builds.length < 2,
              },
              { label: 'Export build', icon: <ArrowDownToLine size={15} />, action: () => open('share') },
              { label: 'Data & calculations', icon: <Info size={15} />, action: () => open('about') },
              { label: 'Delete build', icon: <Trash2 size={15} />, action: () => open('delete'), danger: true },
            ]}
          >
            <Ellipsis size={19} />
          </Menu>
        </div>
        <div className="gear-class-picker">
          <Select aria-label="Class" options={options(classNames)} value={b.cls} onChange={inputCls} />
          <Select
            aria-label="Specialization"
            value={b.spec}
            options={characterOptions(b.cls,b.spec)}
            onChange={(v) => change(withSpecialization(b, v === 'Succession' ? 'Succession' : 'Awakening'))}
          />
          <label className="gear-level">
            <span>Lv.</span>
            <Numeric
              key={b.id}
              aria="Character level"
              min={1}
              max={75}
              value={b.level}
              onChange={(level) => change({ level })}
            />
          </label>
        </div>
        <div className="gear-undo">
          <span className="gear-saved">
            <Check size={14} />
            {profile ? 'Autosave' : 'Saved locally'}
          </span>
          <Tip text="Undo last edit">
            <Button size="icon" variant="ghost" aria-label="Undo last edit" disabled={!undo} onClick={undo}>
              <Undo2 size={17} />
            </Button>
          </Tip>
          <Tip text="Redo edit">
            <Button size="icon" variant="ghost" aria-label="Redo edit" disabled={!redo} onClick={redo}>
              <Redo2 size={17} />
            </Button>
          </Tip>
        </div>
      </div>
      <nav className="gear-nav" aria-label="Gear tools">
        {navigation.map(({ id, icon: Icon, label }) => (
          <Link
            className={clsx(!view && part === id && 'gear-active')}
            key={id}
            aria-current={!view && part === id ? 'page' : undefined}
            to={partPaths[id]}
          >
            <Icon size={16} />
            {label}
          </Link>
        ))}
        <Menu label="Character and journals" active={!!activeChar} items={list(character)}>
          <UserRound size={16} />
          Character
        </Menu>
        <Menu label="Life skills and mounts" active={!!activeUtility} items={list(utilities)}>
          <Sprout size={16} />
          Life & mounts
        </Menu>
        <Menu label="Compare, optimize and calculate" active={!!activeCalc} items={list(analysis)}>
          <GitCompare size={16} />
          Analysis
        </Menu>
      </nav>
      <Modal
        open={!!nextClass}
        onOpenChange={(v) => {
          if (!v) setNextClass('')
        }}
        title={'Change class to ' + nextClass + '?'}
        description={classChangeDetails(characterBuilds(library, b.id), nextClass)}
      >
        <div className="gear-actions">
          <Button onClick={() => setNextClass('')}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              change(withClass(b, nextClass))
              setNextClass('')
            }}
          >
            Change class
          </Button>
        </div>
      </Modal>
    </>
  )
}
function Page({ part, view }: { part: Part; view: string }) {
  if (part === 'artifacts') return <ArtifactsPage />
  if (part === 'crystals') return <CrystalPage />
  if (part === 'consumables') return <ConsumablesPage />
  if (part === 'addons') return <AddonsPage />
  if (character.some((i) => i.path === view)) return <CharacterPage view={view} />
  if (view === 'compare/stats' || view === 'compare/silver')
    return <ComparisonPage silverMode={view === 'compare/silver'} />
  if (view === 'screenshot') return <ScreenshotPage />
  if (view === 'upgrade-path') return <UpgradePage />
  if (view === 'brackets') return <UpgradePage />
  if (view === 'node-war') return <NodeWarPage />
  if (view === 'silver-efficiency') return <SilverEfficiencyPage />
  if (view === 'life-gear') return <LifeGearPage />
  if (view === 'horse-gear' || view === 'ship-gear') return <VehiclePage key={view} ship={view === 'ship-gear'} />
  if (view) return <TargetPage view={view} />
  return <EquipmentPage />
}
type GearRevision = Revision & {shelves:ShelfChange[]}
function Workspace({ library, save }: { library: Library; save: (next: Library) => void }) {
  const [session] = useState(createPlannerSession)
  const b = library.builds.find((x) => x.id === library.active)!
  const path = useLocation().pathname.replace(/\/+$/, '')
  const [search, setSearch] = useSearchParams()
  const share = search.get('share') ?? ''
  const [dialog, open] = useState<DialogType>('')
  const [history, historySet] = useState<{ past: GearRevision[]; future: GearRevision[] }>({ past: [], future: [] })
  const { part, view } = routeInfo(path)
  const summary = useMemo(() => calculate(b), [b])
  const commit = (next: Library, shelves:ShelfChange[] = []) => {
    if (sizeOf(next) > 440000) {
      toast.error('The build library is full. Export a build and remove it to make room.')
      return false
    }
    if (!readLibrary(next)) {
      toast.error('This edit contains an invalid value. Check the selected item and bonuses.')
      return false
    }
    if(shelves.length){
      if(!isCurrent(shelves)){
        toast.error('The saved presets changed elsewhere. Reload to review them before editing.')
        return false
      }
      const updates:[string,unknown][] = shelves.map(({key,after})=>[key,after])
      return moveSaved([['gear.builds.v1',next],...updates],'Unable to save builds and presets together.')
    }
    save(next)
    return true
  }
  const edit = (next: Library, message?: string, shelves=changedLinks(library,next)) => {
    if(!commit(next,shelves))return false
    const previous={...revision(library,next),shelves:reverseChanges(shelves)}
    historySet(h=>({past:[...h.past.slice(-29),previous],future:[]}))
    if(message)toast.success(message)
    return true
  }
  const saveLoadouts:PlannerContext['saveLoadouts']=(kind,shelf,patch,id=b.id)=>{
    const target=library.builds.find(x=>x.id===id)
    if(!target)return false
    const {next,change}=shelfEdit(library,target,kind,shelf,patch)
    return edit(next,undefined,[change])
  }
  const changeSaved = (id: string, patch: Partial<Build>, message?: string) => {
    const original = library.builds.find(x=>x.id===id)
    return !!original&&edit(editBuild(library,{...original,...patch,id}),message)
  }
  const change: PlannerContext['change'] = (patch, message) => changeSaved(b.id, patch, message)
  const jump = (back: boolean) => {
    const { past, future } = history
    const to = back ? past.at(-1) : future[0]
    if(!to)return
    const next=restoreRevision(library,to)
    if(!commit(next,to.shelves))return
    const current={...revision(library,next),shelves:reverseChanges(to.shelves)}
    historySet(
      back ? { past: past.slice(0, -1), future: [current, ...future] } : { past: [...past, current], future: future.slice(1) },
    )
  }
  const switchLibrary = (next:Library,cloneOf?:string,keepActive=false) => {
    // The newly inserted ID identifies the recipient of cloned preset links.
    // A copy made on the right must leave the saved left selection alone.
    const links=changedLinks(library,next,cloneOf)
    if (!commit(keepActive?{...next,active:library.active}:next,links)) return false
    if(path===partPaths.build&&next.builds.length!==library.builds.length)
      session.setState({combatSlot:undefined,lifeSlot:'armor'})
    historySet({ past: [], future: [] })
    return true
  }
  const switchTo = (active:string)=>switchLibrary({...library,active})
  const insert:PlannerContext['insert'] = (copy,characterOf,clonePresets,keepActive) => {
    if (library.builds.length >= maxBuilds) {
      toast.error('You can save up to ' + maxBuilds + ' builds.')
      return false
    }
    return switchLibrary(addBuild(library,copy,characterOf),clonePresets?characterOf:undefined,keepActive)
  }
  const remove = (id = b.id) => {
    const next=removeBuild(library,id)
    if(!library.builds.some(o=>o.id===id)||!switchLibrary(next))return false
    session.setState(state=>{
      const screenshotMasteries=new Map(state.screenshotMasteries)
      screenshotMasteries.delete(id)
      return {drafts:state.drafts.filter(x=>x.buildId!==id),screenshotMasteries}
    })
    toast.success('Build deleted')
    return true
  }
  const close = () => {
    open('')
    if (share) {
      const next = new URLSearchParams(search)
      next.delete('share')
      setSearch(next, { replace: true })
    }
  }
  const separateCharacter=()=>edit(detachCharacter(library,b.id),'This build now has independent character settings')
  const updateOthers=(update:(other:Build)=>Build)=>edit({...library,
    builds:library.builds.map(other=>{
      if(other.id===b.id)return other
      const next=update(other)
      return next===other?other:{...next,id:other.id}
    })})
  const reorder=(from:string,to:string)=>{
    const next=reorderBuilds(library,from,to)
    if(next!==library)commit(next)
  }
  const undo=history.past.length ? () => jump(true) : undefined
  const redo=history.future.length ? () => jump(false) : undefined
  const integrated=part==='build'
  // These views manage their own build changes. Preserve their controls
  // while switching builds, but reset them on leaving the view.
  const pageKey = view.startsWith('compare/') ? 'compare'
    : view === 'screenshot' ? 'screenshot'
    : integrated && !view ? 'builder'
    : b.id
  return (
    <Planner.Provider value={{ b, library, summary, session, part, change, changeSaved, saveLoadouts, insert, pick: switchTo, remove, open, reorder, updateOthers, separateCharacter, undo, redo }}>
      <Tooltip.Provider delayDuration={350}>
        <section className={clsx("gear-root",integrated&&'gp-shell',integrated&&!view&&'gp-builder-shell')}>
          {integrated?<PlannerNav view={view}/>:<Topbar view={view} undo={undo} redo={redo}/>}
          <ComparisonProvider>
          <div className="gear-content">
            {integrated&&<h1 className="gp-sr">{plannerTitle(view)}</h1>}
            <Suspense fallback={<Loading />}>
              <Page key={pageKey} part={part} view={view} />
            </Suspense>
          </div>
          </ComparisonProvider>
          {(dialog || share) && (
            <LibraryDialogs key={dialog + share} which={share ? 'import' : dialog} share={share} close={close} />
          )}
        </section>
      </Tooltip.Provider>
    </Planner.Provider>
  )
}
export default function GearPlanner() {
  const [data, save] = useSaved<Library>('gear.builds.v1', initialLibrary)
  const profile = useProfile()
  const library = useMemo(() => readLibrary(data), [data])
  const [confirm, setConfirm] = useState('')
  if (!library)
    return (
      <div className="stack">
        <PageTitle
          title="Recover gear builds"
          description="The saved library contains an incompatible entry. Download the original before resetting it."
        />
        <div className="row">
          <Button onClick={() => downloadJSON(data, 'gear-backup.json')}>Download backup</Button>
          <Input
            placeholder="Type RESET to confirm"
            aria-label="Type RESET to confirm"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <Button
            variant="danger"
            disabled={confirm !== 'RESET'}
            onClick={() => {
              save(initialLibrary)
              setConfirm('')
            }}
          >
            Reset library
          </Button>
        </div>
      </div>
    )
  return <Workspace key={profile?.id ?? 'guest'} library={library} save={save} />
}
