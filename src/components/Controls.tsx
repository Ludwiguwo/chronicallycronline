import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Download, Moon, Search, Star, Sun, Upload, X } from 'lucide-react';
import { REGIONS } from '../../shared/types';
import type { Profile } from '../lib/profile';
import { searchTools, toolById, tools } from '../lib/tools';
import { MAX_BACKUP_SIZE, makeBackup, parseBackup, restoreBackup, useSaveWarning, useStored, type Validators } from '../lib/storage';
import { defaults, validBonus } from '../market/validation';
import { ToolArt } from './ToolArt';

export function Modal({ title, children, close, className }: {
  title: string; children: ReactNode; close: () => void; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Close while the dialog is still attached so the browser restores focus.
  useLayoutEffect(() => {
    const node = ref.current!;
    node.showModal();
    node.querySelector<HTMLInputElement>('input[type=search], form input:not([type]), form input[type=text]')?.focus();
    return () => node.close();
  }, []);
  return <dialog ref={ref} aria-label={title} className={className} onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="dialog-content stack">
      <div className="between">
        <h2>{title}</h2>
        <button className="icon-btn" onClick={close} aria-label="Close"><X size={20}/></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function Picker({ edit, profile, close }: { edit: boolean; profile: Profile; close: () => void }) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const links = edit ? tools.filter(tool => tool.id !== 'home') : searchTools(query);
  return <Modal title={edit ? 'Edit favorites' : 'Find a tool'} close={close} className="tool-picker">
    {edit ? <p className="note">Select a tool to pin it. Your first three favorites appear in the phone toolbar.</p> :
      <div className="search-field">
        <Search size={18}/>
        <input type="search" aria-label="Search tools" placeholder="Try weekly, loot or profit"
          aria-describedby="search-result"
          value={query} onChange={e => { setQuery(e.target.value); setIndex(0); }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Escape') {
              e.preventDefault();
              close();
              return;
            }
            if (!links.length) return;
            if (e.key === 'Enter') {
              e.preventDefault();
              location.hash = '/' + links[index].id;
              close();
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
              setIndex(next);
              document.getElementById('pick-' + next)?.scrollIntoView({ block: 'nearest' });
            }
          }}/>
      </div>}
    {!edit && <span id="search-result" className="sr-only" role="status">
      {links.length} matches. {links[index]?.label}. Use arrow keys and Enter to open.
    </span>}
    <div className="tool-list" key={query}>
      {links.map(({ id, label, group }, i) => {
        const pinned = profile.pins.includes(id);
        const title = <><ToolArt id={id} className="tool-art"/>{label}</>;
        return edit
          ? <button className="choice" key={id} onClick={() => profile.toggle(id)} aria-pressed={pinned}>
            {title}<Star size={17} fill={pinned ? 'currentColor' : 'none'}/></button>
          : <a className="choice" key={id} href={'#/' + id} id={'pick-' + i}
            aria-current={i === index} onClick={close}>{title}<span>{group}</span></a>;
      })}
      {!links.length && <p className="note">No matching tools. Try a shorter search.</p>}
    </div>
    {edit && <button className="btn primary" onClick={close}><Check size={16}/> Done</button>}
  </Modal>;
}

function saveFile(validators: Validators) {
  const file = new Blob([makeBackup(validators)], { type: 'application/json' });
  if (file.size > MAX_BACKUP_SIZE) throw new Error('Your saved data exceeds the 8 MB restore limit.');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'chronically-cronline-' + new Date().toISOString().slice(0, 10) + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

const recordNames: Record<string, string> = {
  region: 'Server', theme: 'Theme', name: 'Adventurer name', pins: 'Favorites',
  'market.bonus': 'Market bonuses', watch: 'Watchlist', craft: 'Recipes and deliveries',
  tasks: 'Dailies and weeklies', grind: 'Grind sessions and goals',
};

function backupScope(keys: string[]) {
  const groups = new Map<string, string[]>();
  for (const key of keys) {
    const [tool, region] = key.split('.');
    const scope = REGIONS.find(r => r.code === region)?.label ?? 'All servers';
    const label = recordNames[key] ?? recordNames[tool] ?? toolById.get(tool)?.label ?? key;
    groups.set(scope, [...groups.get(scope) ?? [], label]);
  }
  return [...groups];
}

function Backup({ validators }: { validators: Validators }) {
  const upload = useRef<HTMLInputElement>(null);
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState<{ text: string; keys: string[] }>();
  const [message, setMessage] = useState('');
  function exportFile() {
    try {
      saveFile(validators);
      setMessage('Download requested. Check your downloads for the JSON file.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Export failed. Check your download settings.');
    }
  }
  async function check(file: File) {
    setPending(undefined);
    setChecking(true);
    setMessage('');
    try {
      if (file.size > MAX_BACKUP_SIZE) throw new Error('Backup exceeds 8 MB. Choose a smaller file.');
      const text = await file.text();
      setPending({ text, keys: parseBackup(text, validators).map(([key]) => key) });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Cannot read backup. Choose another file.');
    } finally {
      setChecking(false);
    }
  }
  function restore() {
    if (!pending) return;
    try {
      restoreBackup(pending.text, validators);
      setMessage('Backup restored.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Restore failed. Check browser storage.');
    }
    setPending(undefined);
  }
  return <section className="stack">
    <h3>Browser data</h3>
    <p className="note">Export preferences and saved work for all servers. Import a JSON file to review its contents before restoring.</p>
    <div className="row">
      <button className="btn primary" onClick={exportFile}><Download size={17}/> Export backup</button>
      <input hidden ref={upload} type="file" accept=".json,application/json" onChange={e => {
        const file = e.target.files?.[0];
        if (file) void check(file);
        e.target.value = '';
      }}/>
      <button className="btn" disabled={checking} onClick={() => upload.current?.click()}><Upload size={17}/> Import file</button>
    </div>
    {pending && <>
      <h3>Restore {pending.keys.length} saved {pending.keys.length === 1 ? 'record' : 'records'}?</h3>
      <p className="note">This replaces matching records, including entire lists. Other data will stay as it is.</p>
      <dl className="backup-scope">
        {backupScope(pending.keys).map(([scope, names]) =>
          <div key={scope}><dt>{scope}</dt><dd>{names.join(', ')}</dd></div>)}
      </dl>
      <div className="row">
        <button className="btn primary" onClick={restore}>Restore backup</button>
        <button className="btn" onClick={() => setPending(undefined)}>Cancel</button>
      </div>
    </>}
    <p role="status">{checking ? 'Checking file...' : message}</p>
  </section>;
}

function Bonuses() {
  const [bonus, setBonus] = useStored('market.bonus', defaults, validBonus);
  return <section className="market-preferences">
    <h3>Central Market collection</h3>
    <p className="note">Applies to market sale estimates across all servers.</p>
    <label><input type="checkbox" checked={bonus.valuePack}
      onChange={e => setBonus({ ...bonus, valuePack: e.target.checked })}/> Value Pack <b>+30%</b></label>
    <label><input type="checkbox" checked={bonus.ring}
      onChange={e => setBonus({ ...bonus, ring: e.target.checked })}/> Merchant's Ring or Old Moon Trade Pass <b>+5%</b></label>
    <label>Family Fame or events (%)
      <input type="number" min="0" max="15" step="0.01" value={bonus.extra} inputMode="decimal"
        onFocus={e => e.currentTarget.select()}
        onChange={e => setBonus({ ...bonus, extra: Math.min(15, Math.max(0, Number(e.target.value))) })}/>
    </label>
  </section>;
}

export function Preferences({ profile, validators, close, backup }: {
  profile: Profile; validators: Validators; close: () => void; backup?: boolean;
}) {
  const [section, setSection] = useState(backup ? 'Backup' : 'Appearance');
  const warning = useSaveWarning();
  return <Modal title="Personalize & back up" close={close} className="preferences">
    <div className="preference-sections" role="group" aria-label="Settings">
      {['Appearance', 'Bonuses', 'Backup'].map(name =>
        <button key={name} onClick={() => setSection(name)} aria-pressed={section === name}>{name}</button>)}
    </div>
    {warning && <p role="alert" className="save-warning">{warning}{' '}
      {section !== 'Backup' && <button className="text-link" onClick={() => setSection('Backup')}>Back up now</button>}</p>}
    {section === 'Backup' ? <Backup validators={validators}/> : section === 'Bonuses' ? <Bonuses/> :
      <section className="stack">
        <label className="field">Adventurer name
          <input maxLength={24} placeholder="Adventurer" value={profile.name} onChange={e => profile.setName(e.target.value)}/>
        </label>
        <div className="row" role="group" aria-label="Color theme">
          {(['dark', 'light'] as const).map(value =>
            <button key={value} className={'btn' + (profile.theme === value ? ' active' : '')}
              aria-pressed={profile.theme === value} onClick={() => profile.setTheme(value)}>
              {value === 'dark' ? <><Moon size={16}/>Dark</> : <><Sun size={16}/>Light</>}
            </button>)}
        </div>
        <p className="note">This name and theme apply to all servers in this browser.</p>
      </section>}
  </Modal>;
}
