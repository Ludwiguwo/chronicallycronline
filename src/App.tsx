import { Component, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Globe2, LayoutGrid, Moon, Search, Settings, Star, Sun } from 'lucide-react';
import { REGIONS, type RegionCode } from '../shared/types';
import Dashboard, { HeaderDate } from './components/Dashboard';
import { ToolTitle } from './components/ToolTitle';
import { ToolArt } from './components/ToolArt';
import { Modal, Picker, Preferences } from './components/Controls';
import { groups, route, toolById, tools, type ToolProps } from './lib/tools';
import { useProfile, validators as personal } from './lib/profile';
import { useSaveWarning, writeStored } from './lib/storage';
import { validators as market } from './market/validation';
import { validators as grind } from './grind/validation';
import { validators as calendar } from './calendar/validation';
import { validators as craft } from './craft/validation';
import { validators as gear } from './gear/validation';
import { validators as enhance } from './enhance/validation';
import { validators as life } from './life/validation';

const validators = { ...personal, ...life, ...enhance, ...gear, ...craft, ...market, ...grind, ...calendar };
const Life = lazy(() => import('./life/Life'));
const Craft = lazy(() => import('./craft/Craft'));
const Gear = lazy(() => import('./gear/Gear'));
const Enhance = lazy(() => import('./enhance/Enhance'));
const Calendar = lazy(() => import('./calendar/Calendar'));
const Events = lazy(() => import('./events/Events'));
const Market = lazy(() => import('./market/Market'));
const Grind = lazy(() => import('./grind/Grind'));
const Outfits = lazy(() => import('./components/Outfits'));

function Tool(props: ToolProps) {
  switch (props.tool) {
    case 'bosses': case 'tasks': return <Calendar {...props}/>;
    case 'events': return <Events {...props}/>;
    case 'market': case 'tax': return <Market {...props}/>;
    case 'grind': case 'spots': return <Grind {...props}/>;
    case 'recipes': case 'imperial': return <Craft {...props}/>;
    case 'gear': return <Gear {...props}/>;
    case 'enhance': case 'crons': case 'caphras': return <Enhance {...props}/>;
    case 'workers': case 'horses': case 'barter': case 'energy': return <Life {...props}/>;
    case 'outfits': return <Outfits {...props}/>;
    default: return <div className="panel">Tool not found. <a className="text-link" href="#/home">Return to Today</a></div>;
  }
}

class ToolBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ?
      <div className="panel stack" role="alert">
        This tool couldn't open. Check your connection and reload.
        <div className="row"><button onClick={() => location.reload()} className="btn">Reload</button>
          <a className="text-link" href="#/home">Today</a></div>
      </div> : this.props.children;
  }
}

function Navigation({ current, pins, close, edit }: {
  current: string; pins: string[]; close: () => void; edit?: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!edit) ref.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [current, edit]);
  return <nav ref={ref} aria-label="Tool navigation">
    {edit && <div className="nav-pins">
      <button onClick={edit}><Star size={16}/> Edit favorites</button>
      {pins.map(id => <a key={id} href={'#/' + id} onClick={close} aria-label={toolById.get(id)?.label}>
        <ToolArt id={id} className="tool-art"/>
      </a>)}
    </div>}
    {groups.map(group =>
      <div className="nav-group" key={group}>
        <h2>{group}</h2>
        {tools.filter(item => item.group === group).map(({ id, label }) =>
          <a key={id} href={'#/' + id} aria-current={current === id ? 'page' : undefined} onClick={close}>
            <ToolArt id={id} className="tool-art"/>{label}
          </a>)}
      </div>)}
  </nav>;
}

const dockLabels: Record<string, string> = {
  bosses: 'Boss', tasks: 'Tasks', market: 'Market', tax: 'Tax', grind: 'Grind', spots: 'Spots', enhance: 'Enhance',
  crons: 'Cron', imperial: 'Imperial', horses: 'Horse',
};

function Dock({ current, pins, open }: { current: string; pins: string[]; open: () => void }) {
  const links = ['home', ...pins.slice(0, 3)];
  return <nav className="tool-dock" aria-label="Quick access">
    {links.map(id => <a key={id} href={'#/' + id} aria-current={current === id ? 'page' : undefined}
      aria-label={toolById.get(id)?.label}>
      <ToolArt id={id} className="tool-art"/>{dockLabels[id] ?? toolById.get(id)?.label}
    </a>)}
    <button aria-label="Tools - Open navigation" aria-haspopup="dialog" aria-current={!links.includes(current) || undefined}
      onClick={open}><LayoutGrid size={21}/>Tools</button>
  </nav>;
}

function Brand() {
  return <a className="brand" href="#/home" aria-label="Chronically Cronline home">
    <span>Chronically <b>Cronline</b></span>
  </a>;
}

function Credits() {
  return <footer className="credits">
    <p>Chronically Cronline is an independent fan site. Pearl Abyss does not create or endorse it.</p>
    <p>Black Desert is a trademark of Pearl Abyss Corp. Game artwork and icons © Pearl Abyss Corp. All rights reserved.</p>
    <div className="row">
      <a href="https://www.sa.playblackdesert.com/pt-br/News/Detail?countryType=pt-br&groupContentNo=6094" target="_blank" rel="noreferrer">Official Fan Site Kit</a>
      <a href="https://account.pearlabyss.com/en-US/Policy/Policy?_policyNo=42" target="_blank" rel="noreferrer">Fan Content Guidelines</a>
    </div>
  </footer>;
}

type Overlay = 'menu' | 'search' | 'edit' | 'settings' | 'backup';

export function App() {
  const [hash, setHash] = useState(location.hash);
  const [overlay, setOverlay] = useState<Overlay>();
  const main = useRef<HTMLElement>(null);
  const profile = useProfile();
  const { theme, setTheme, region, setRegion, pins, toggle, name } = profile;
  const { tool, params } = route(hash);
  const page = toolById.get(tool);
  const favorite = pins.includes(tool);
  const warning = useSaveWarning();
  const close = () => setOverlay(undefined);
  const previousHash = useRef(hash);

  // When Back also dismisses a dialog, let it restore focus before moving
  // the keyboard to the newly rendered tool.
  useLayoutEffect(() => {
    if (previousHash.current === hash) return;
    previousHash.current = hash;
    main.current?.focus({ preventScroll: true });
  }, [hash]);

  useEffect(() => {
    const change = () => {
      setHash(location.hash);
      close();
      window.scrollTo(0, 0);
    };
    const shortcuts = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!document.querySelector('dialog[open]')) setOverlay('search');
      }
    };
    window.addEventListener('hashchange', change);
    window.addEventListener('keydown', shortcuts);
    return () => {
      window.removeEventListener('hashchange', change);
      window.removeEventListener('keydown', shortcuts);
    };
  }, []);
  useEffect(() => {
    document.title = (page?.label ?? 'Not found') + ' | Chronically Cronline';
  }, [page]);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    // Migrate old tracker preferences and include defaults in first-run exports.
    writeStored('theme', theme);
    writeStored('region', region);
  }, [theme, region]);

  const edit = () => setOverlay('edit');
  return <>
    <a className="skip" href="#main" onClick={e => { e.preventDefault(); main.current?.focus(); }}>Skip to content</a>
    <aside className="sidebar"><Brand/><Navigation current={tool} close={close} pins={pins}/></aside>
    <div className="workspace">
      <header className="topbar">
        <div className="bar-body">
          <Brand/>
          <button className="search-open" aria-keyshortcuts="Control+k Meta+k" onClick={() => setOverlay('search')}>
            <Search size={18}/><span>Search tools</span> <kbd>Ctrl K</kbd>
          </button>
          <nav className="nav-pins" aria-label="Favorites">
            <button onClick={edit} title="Edit favorites" aria-label="Edit favorites"><Star size={17}/></button>
            {pins.map(id => <a key={id} href={'#/' + id} aria-label={toolById.get(id)?.label}
              title={toolById.get(id)?.label} aria-current={tool === id ? 'page' : undefined}>
              <ToolArt id={id} className="tool-art"/>
            </a>)}
          </nav>
          <div className="topbar-utilities">
            <HeaderDate/>
            <span className="topbar-divider" aria-hidden="true"/>
            <label className="region-select">
              <Globe2 size={16}/>{region.startsWith('console_') ? 'Console' : 'PC'} {region.replace('console_', '').toUpperCase()}
              <ChevronDown size={14}/>
              <select aria-label="Server region" value={region} onChange={e => setRegion(e.target.value as RegionCode)}>
                {REGIONS.map(r => <option key={r.code} value={r.code}>{r.label}</option>)}
              </select>
            </label>
            <button className="icon-btn" aria-label="Toggle color theme" title="Toggle color theme"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              {theme === 'dark' ? <Sun size={18}/> : <Moon size={18}/>}
            </button>
            <button className="profile-open" aria-label={(name || 'Settings') + ' - Personalize and back up'} title={name || 'Personalize and back up'}
              onClick={() => setOverlay('settings')}><Settings size={18}/><span>{name || 'Settings'}</span></button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} ref={main}>
        {warning && <p role="alert" className="save-warning">{warning}{' '}
          <button className="text-link" onClick={() => setOverlay('backup')}>Back up now</button></p>}
        <ToolBoundary key={region + ':' + hash}>
          {tool === 'home' ? <Dashboard profile={profile}/> :
            <div className="tool-page">
              <ToolTitle id={tool} pinned={favorite} toggle={toggle}/>
              <Suspense fallback={<div className="panel muted" role="status">Opening {page?.label}...</div>}>
                <Tool region={region} tool={tool} params={params}/>
              </Suspense>
            </div>}
        </ToolBoundary>
      </main>
      <Credits/>
    </div>
    <Dock current={tool} pins={pins} open={() => setOverlay('menu')}/>
    {overlay === 'menu' && <Modal title="Tools" className="drawer" close={close}>
      <Navigation current={tool} close={close} pins={pins} edit={edit}/>
    </Modal>}
    {(overlay === 'search' || overlay === 'edit') &&
      <Picker edit={overlay === 'edit'} profile={profile} close={close}/>}
    {(overlay === 'settings' || overlay === 'backup') &&
      <Preferences profile={profile} validators={validators} backup={overlay === 'backup'} close={close}/>}
  </>;
}

export default App;
