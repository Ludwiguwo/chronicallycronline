import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Gem, Pencil, Plus, RotateCcw, Search, SlidersHorizontal, Sparkles, Trash2, X } from 'lucide-react';
import { formatSilver } from '../lib/format';
import { addonSkillContext } from './addonSkills';
import { crystalIcon } from './crystalIcons';
import {
  recommendationLines, recommendationPresetId, recommendedCrystals, type CrystalRecommendation,
} from './crystalRecommendations';
import { crystalCatalog, crystalSetBonuses, type CatalogEntry } from './presetData';
import { EffectList, effectText, ManualEffects, PresetComparison, PresetTransfer } from './PresetPanel';
import {
  activePreset, canAddCrystal, canonicalPresetLine, catalogLine, copyPreset, crystalPositionKind, crystalPositions, crystalSocketRows,
  crystalSlot, crystalSlots, effectsFor, emptyGroup, presetItemMaxUnit, presetLimit, presetNameLimit,
  type CrystalSlot, type NamedPreset, type PresetLine,
} from './presets';
import type { Effects, WorkspaceProps } from './workspace';
import './crystals.css';

const slotNames: Record<CrystalSlot, string> = { standard: 'Standard', outfit: 'Outfit', dawn: 'Dawn' };
const unlockableCornerNote: Partial<Record<number, string>> = {
  0: 'Unlockable · Awakening weapon (Storm Devoured or Fiery)',
  2: 'Unlockable · Awakening weapon (Fiery)',
  14: 'Unlockable · Olvia Academy Lv60 Gift for the Student',
  16: 'Unlockable · Olvia Academy Lv60 Gift for the Student',
};
const matrixColumns: readonly (readonly number[])[] = [
  [1, 3, 5],
  [2, 3, 4],
  [1, 2, 3, 4, 5],
  [2, 3, 4],
  [1, 3, 5],
];
const crystalById = new Map(crystalCatalog.map(entry => [entry.id, entry]));

type CrystalSort = 'name' | 'monster' | 'all' | 'accuracy' | 'dr' | 'hp' | 'crit' | 'life';
const sortOptions: readonly [CrystalSort, string][] = [
  ['name', 'Name (A–Z)'],
  ['monster', 'Monster AP'],
  ['all', 'All AP'],
  ['accuracy', 'Accuracy'],
  ['dr', 'DR / Monster DR'],
  ['hp', 'HP'],
  ['crit', 'Crit & special'],
  ['life', 'Life & drop'],
];

function sortScore(entry: CatalogEntry, sort: CrystalSort): number {
  const e = entry.effects;
  switch (sort) {
    case 'monster': return e.monster ?? 0;
    case 'all': return e.all ?? 0;
    case 'accuracy': return (e.accuracy ?? 0) + (e.hiddenAccuracy ?? 0);
    case 'dr': return (e.dr ?? 0) + (e.monsterDr ?? 0) + (e.visibleDr ?? 0) + (e.hiddenDr ?? 0);
    case 'hp': return e.hp ?? 0;
    case 'crit': return (e.specialDamage ?? 0) + (e.critDamage ?? 0) + (e.backDamage ?? 0) + (e.downDamage ?? 0) +
      (e.airDamage ?? 0) + (e.critRate ?? 0) + (e.critLevel ?? 0);
    case 'life': return (e.lifeExp ?? 0) + (e.lifeMastery ?? 0) + (e.itemDropRate ?? 0) + (e.dropRate ?? 0);
    default: return 0;
  }
}

function crystalPositionLabel(position: number): string {
  const kind = crystalPositionKind(position);
  if (kind === 'outfit') return 'Ancient Spirit Outfit';
  if (kind === 'dawn') return 'Dawn ' + (position - 16);
  return 'Standard ' + (position < 8 ? position + 1 : position);
}

function groupUsage(entry: CatalogEntry, list: PresetLine[]): number {
  return list.filter(existing => entry.group
    ? crystalById.get(existing.catalog ?? '')?.group === entry.group
    : existing.catalog === entry.id).length;
}

type CardCrystalItem = {
  key: string;
  catalogId?: string;
  name: string;
  group?: string;
  limit?: number;
  effects?: Effects;
  custom?: boolean;
  count: number;
};

function groupedRecipeCrystals(ids: readonly string[]): CardCrystalItem[] {
  const order: CardCrystalItem[] = [];
  const byKey = new Map<string, CardCrystalItem>();
  for (const id of ids) {
    const key = 'cat:' + id;
    const existing = byKey.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      const entry = crystalById.get(id);
      const item: CardCrystalItem = {
        key,
        catalogId: id,
        name: entry?.name ?? id,
        group: entry?.group,
        limit: entry?.limit,
        effects: entry?.effects,
        count: 1,
      };
      byKey.set(key, item);
      order.push(item);
    }
  }
  return order;
}

function groupedPresetCrystals(presetLines: readonly PresetLine[]): CardCrystalItem[] {
  const order: CardCrystalItem[] = [];
  const byKey = new Map<string, CardCrystalItem>();
  for (const raw of presetLines) {
    const line = canonicalPresetLine(raw, crystalCatalog);
    if (line.catalog) {
      const key = 'cat:' + line.catalog;
      const existing = byKey.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        const entry = crystalById.get(line.catalog);
        const item: CardCrystalItem = {
          key,
          catalogId: line.catalog,
          name: entry?.name ?? line.name,
          group: entry?.group,
          limit: entry?.limit,
          effects: entry?.effects ?? line.effects,
          count: 1,
        };
        byKey.set(key, item);
        order.push(item);
      }
    } else {
      order.push({
        key: 'line:' + line.id,
        name: line.name,
        effects: line.effects,
        custom: true,
        count: 1,
      });
    }
  }
  return order;
}

function CrystalArt({ catalogId, size = 26 }: { catalogId?: string; size?: number }) {
  const src = catalogId ? crystalIcon(catalogId) : undefined;
  const [failedSrc, setFailedSrc] = useState<string>();
  if (!src || failedSrc === src) {
    return <span className="gear-crystal-art gear-crystal-fallback" style={{ width: size, height: size }} aria-hidden="true">
      <Gem size={Math.round(size * 0.6)} />
    </span>;
  }
  return <img className="gear-crystal-art" src={src} alt="" width={size} height={size}
    onError={() => setFailedSrc(src)} />;
}

function CustomCrystalFields({ line, update }: { line: PresetLine; update: (line: PresetLine) => void }) {
  return <div className="stack gear-crystals-custom">
    <label className="field">Crystal name
      <input key={line.id + ':' + line.name} defaultValue={line.name} maxLength={120} onBlur={event => {
        const name = event.target.value.trim();
        if (name) update({ ...line, name });
        else event.target.value = line.name;
      }} />
    </label>
    <ManualEffects effects={line.effects} change={effects => update({ ...line, effects })} />
  </div>;
}

export default function CrystalWorkspace({ draft, builds, patch, region }: WorkspaceProps) {
  const group = draft.presets?.crystals ?? emptyGroup;
  const context = addonSkillContext(draft);
  const preset = activePreset(draft, 'crystals');
  const lines = preset?.lines ?? [];
  const full = group.list.length >= presetLimit;

  const [selected, select] = useState(1);
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [sort, setSort] = useState<CrystalSort>('name');
  const [hideUnavailable, setHideUnavailable] = useState(false);
  const [catalogLimit, setCatalogLimit] = useState(24);
  const [showSetups, setShowSetups] = useState(false);
  const [manage, setManage] = useState(false);
  const [name, setName] = useState('');
  const [importId, setImportId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [inspected, setInspected] = useState<{ recipeId: string; itemKey: string } | null>(null);
  const inspectedTrigger = useRef<HTMLButtonElement | null>(null);
  const sockets = useRef<(HTMLButtonElement | null)[]>([]);

  const occupied = useMemo(() => crystalPositions(lines), [lines]);
  const current = occupied[selected];
  const remaining = useMemo(() => lines.filter(line => line.id !== current?.id), [lines, current?.id]);
  const kind = crystalPositionKind(selected);
  const socketLabel = crystalPositionLabel(selected);
  const currentEntry = current?.catalog ? crystalById.get(current.catalog) : undefined;

  const kindEntries = useMemo(
    () => crystalCatalog.filter(item => (item.slot ?? 'standard') === kind),
    [kind],
  );
  const groups = useMemo(
    () => [...new Set(kindEntries.flatMap(entry => entry.group ? [entry.group] : []))].sort((a, b) => a.localeCompare(b)),
    [kindEntries],
  );
  const activeGroupFilter = groups.includes(groupFilter) ? groupFilter : '';

  const filteredEntries = useMemo(() => {
    const search = query.trim().toLowerCase();
    return kindEntries
      .filter(entry => {
        if (activeGroupFilter && entry.group !== activeGroupFilter) return false;
        const candidate: PresetLine = { id: '', name: entry.name, catalog: entry.id, effects: entry.effects };
        if (hideUnavailable && !canAddCrystal(remaining, candidate)) return false;
        if (!search) return true;
        return [entry.name, entry.group, entry.detail, ...effectText(entry.effects)]
          .join(' ').toLowerCase().includes(search);
      })
      .sort((a, b) => {
        if (sort !== 'name') {
          const diff = sortScore(b, sort) - sortScore(a, sort);
          if (diff) return diff;
        }
        return a.name.localeCompare(b.name);
      });
  }, [kindEntries, activeGroupFilter, hideUnavailable, remaining, query, sort]);

  const appliedEffects = useMemo(
    () => (preset ? effectsFor('crystals', preset) : {}),
    [preset],
  );
  const appliedEffectCount = useMemo(() => effectText(appliedEffects).length, [appliedEffects]);
  const activeSets = useMemo(() => crystalSetBonuses.flatMap(set => {
    const count = lines.filter(line => line.catalog && set.crystals.includes(line.catalog)).length;
    if (count === 0) return [];
    const rep = crystalById.get(set.crystals[0]);
    const label = rep?.group ?? rep?.name ?? set.crystals[0];
    return [{ ...set, key: set.crystals[0] + ':' + set.pieces, label, count, active: count >= set.pieces }];
  }), [lines]);
  const activeSetSummary = useMemo(() => activeSets
    .filter(set => set.active)
    .map(set => `${set.label} ${set.pieces}-piece`), [activeSets]);

  const knownCost = lines.reduce((total, line) => total + (line.unit ?? 0), 0);
  const missingPrices = lines.filter(line => line.unit == null).length;

  const buildSources = builds.flatMap((build, index) => (build.presets?.crystals?.list ?? []).map(item => ({
    id: index + ':' + item.id, label: build.name + ' · ' + item.name, preset: item,
  })));
  const buildSource = buildSources.find(item => item.id === importId);

  function save(list: NamedPreset[], active = group.active) {
    patch({ presets: { ...draft.presets, crystals: { list, active } } });
  }

  function unique(base: string) {
    let candidate = base.slice(0, presetNameLimit);
    const used = new Set(group.list.map(item => item.name.toLowerCase()));
    for (let number = 2; used.has(candidate.toLowerCase()); number += 1) {
      const suffix = ' ' + number;
      candidate = base.slice(0, presetNameLimit - suffix.length) + suffix;
    }
    return candidate;
  }

  function create(item: NamedPreset) {
    save([...group.list, item], item.id);
    setShowSetups(false);
    setError('');
    setName('');
  }

  function commitLines(nextLines: PresetLine[]) {
    setError('');
    if (preset) {
      save(group.list.map(entry => entry.id === preset.id ? { ...preset, lines: nextLines } : entry));
      return;
    }
    if (!nextLines.length) return;
    if (full) {
      setNotice('All ' + presetLimit + ' crystal presets are in use. Select an existing preset or remove one in Manage.');
      return;
    }
    const created: NamedPreset = { id: crypto.randomUUID(), name: unique('Crystal setup'), lines: nextLines };
    create(created);
    setNotice('Saved "' + created.name + '" and applied it to this build.');
  }

  function setSocket(line: PresetLine | null) {
    if (line && (crystalSlot(line) !== kind || !canAddCrystal(remaining, line))) return;
    const nextLines = occupied.flatMap((item, position) => {
      const next = position === selected ? line : item;
      return next ? [{ ...next, position }] : [];
    });
    commitLines(nextLines);
  }

  function openRecommendation(recipe: CrystalRecommendation) {
    const linkedId = recommendationPresetId(recipe.id);
    const existing = group.list.find(item => item.id === linkedId);
    if (existing) {
      if (group.active !== existing.id) save(group.list, existing.id);
      setShowSetups(false);
      setInspected(null);
      setName(existing.name);
      setError('');
      setNotice('Editing "' + existing.name + '".');
      requestAnimationFrame(() => sockets.current[selected]?.focus({ preventScroll: true }));
      return;
    }
    if (full) {
      setNotice('Preset limit reached (' + presetLimit + '/' + presetLimit + '). Remove a preset in Manage to add this setup.');
      return;
    }
    const recipeLines = recommendationLines(recipe);
    if (!recipeLines) {
      setNotice('"' + recipe.name + '" is unavailable for the current crystal catalog or slot limits.');
      return;
    }
    const created: NamedPreset = { id: linkedId, name: unique(recipe.name), lines: recipeLines };
    create(created);
    setInspected(null);
    setName(created.name);
    setNotice('Activated "' + created.name + '".');
    requestAnimationFrame(() => sockets.current[selected]?.focus({ preventScroll: true }));
  }

  function resetRecommendation(recipe: CrystalRecommendation, existing: NamedPreset) {
    const recipeLines = recommendationLines(recipe);
    if (!recipeLines) {
      setNotice('Default setup for "' + recipe.name + '" is unavailable for the current catalog.');
      return;
    }
    if (!window.confirm('Reset “' + existing.name + '” to the default ' + recipe.name + ' crystals?')) return;
    save(group.list.map(item => item.id === existing.id ? { ...item, lines: recipeLines } : item));
    setError('');
    setNotice('Reset "' + existing.name + '" to default crystals.');
  }

  function useName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const picked = name.trim();
    if (!picked || group.list.some(item => item.id !== preset?.id && item.name.toLowerCase() === picked.toLowerCase())) {
      setError('Enter a unique preset name.');
      return;
    }
    if (preset) {
      save(group.list.map(entry => entry.id === preset.id ? { ...preset, name: picked } : entry));
      setNotice('Renamed preset to "' + picked + '".');
    } else if (!full) {
      create({ id: crypto.randomUUID(), name: picked, lines: [] });
      setNotice('Created "' + picked + '".');
    }
    setError('');
  }

  function navigateSocket(event: KeyboardEvent<HTMLButtonElement>, rowIndex: number, column: number) {
    const row = crystalSocketRows[rowIndex];
    let position: number | undefined;
    switch (event.key) {
      case 'ArrowLeft': position = row[column - 1]; break;
      case 'ArrowRight': position = row[column + 1]; break;
      case 'Home': position = row[0]; break;
      case 'End': position = row[row.length - 1]; break;
      case 'ArrowUp':
      case 'ArrowDown': {
        const next = crystalSocketRows[rowIndex + (event.key === 'ArrowUp' ? -1 : 1)];
        if (next) {
          const centerColumn = Math.round(column + (next.length - row.length) / 2);
          position = next[Math.min(next.length - 1, Math.max(0, centerColumn))];
        }
        break;
      }
      default: return;
    }
    event.preventDefault();
    if (position !== undefined) {
      select(position);
      sockets.current[position]?.focus();
    }
  }

  const recommendationsSection = <section id="gear-crystals-recs" className="gear-crystals-recs stack" aria-label="Recommended crystal builds">
    <div className="between">
      <h3>Recommended setups</h3>
      <span className="note">Click any icon for stats</span>
    </div>
    {recommendedCrystals.length ? <div className="gear-crystals-rec-grid">
      {recommendedCrystals.map(recipe => {
        const linkedId = recommendationPresetId(recipe.id);
        const linked = group.list.find(item => item.id === linkedId);
        const isActive = linked !== undefined && group.active === linked.id;
        const defaultLines = recommendationLines(recipe);
        const defaultUnavailable = !defaultLines;
        const items = linked ? groupedPresetCrystals(linked.lines) : groupedRecipeCrystals(recipe.crystals);
        const activeDetail = inspected?.recipeId === recipe.id
          ? items.find(item => item.key === inspected.itemKey) ?? null
          : null;
        const detailId = 'gear-crystal-rec-detail-' + recipe.id;
        const cardName = linked?.name ?? recipe.name;
        return <article key={recipe.id} className={'gear-crystals-rec stack' + (isActive ? ' gear-crystals-rec-active' : '')}
          onKeyDown={event => {
            if (event.key === 'Escape' && activeDetail) {
              event.stopPropagation();
              setInspected(null);
              inspectedTrigger.current?.focus();
            }
          }}>
          <div className="between gear-crystals-rec-head">
            <strong>{cardName}</strong>
            <div className="row gear-crystals-rec-actions">
              <button type="button" className={'btn small' + (isActive ? ' active' : ' primary')}
                disabled={!linked && (defaultUnavailable || full)}
                onClick={() => openRecommendation(recipe)}>
                <Pencil size={12} aria-hidden="true" /> {isActive ? 'Editing' : 'Use setup'}
              </button>
              {linked && <button type="button" className="btn small"
                disabled={defaultUnavailable}
                aria-label={'Reset ' + linked.name + ' to default'}
                title="Reset to default crystals"
                onClick={() => resetRecommendation(recipe, linked)}>
                <RotateCcw size={12} aria-hidden="true" /> Reset
              </button>}
            </div>
          </div>
          {items.length ? <div className="gear-crystals-rec-icons" role="group" aria-label={cardName + ' crystals'}>
            {items.map(item => {
              const isSelected = activeDetail?.key === item.key;
              const qtyLabel = item.count > 1 ? ` ×${item.count}` : '';
              return <button key={item.key} type="button"
                className={'gear-crystals-rec-icon' + (isSelected ? ' active' : '')}
                aria-expanded={isSelected}
                aria-controls={isSelected ? detailId : undefined}
                aria-label={`${item.name}${qtyLabel} — inspect stats`}
                title={`${item.name}${qtyLabel}`}
                onClick={event => {
                  if (isSelected) {
                    setInspected(null);
                  } else {
                    inspectedTrigger.current = event.currentTarget;
                    setInspected({ recipeId: recipe.id, itemKey: item.key });
                  }
                }}>
                <CrystalArt catalogId={item.catalogId} size={30} />
                {item.count > 1 && <span className="gear-crystals-rec-qty" aria-hidden="true">×{item.count}</span>}
              </button>;
            })}
          </div> : <span className="note">No crystals equipped in this setup.</span>}
          {activeDetail && <div id={detailId} className="gear-crystals-rec-detail stack" role="region"
            aria-label={activeDetail.name + ' stats'}>
            <div className="between">
              <div className="gear-crystals-rec-detail-title">
                <CrystalArt catalogId={activeDetail.catalogId} size={24} />
                <div>
                  <strong>{activeDetail.name}{activeDetail.count > 1 ? ` ×${activeDetail.count}` : ''}</strong>
                  {activeDetail.custom
                    ? <small className="note">Custom crystal</small>
                    : activeDetail.group && <small className="note">
                      {activeDetail.group}{activeDetail.limit ? ` · Limit ${activeDetail.limit}` : ''}
                    </small>}
                </div>
              </div>
              <button type="button" className="icon-btn gear-crystals-rec-close" aria-label="Close crystal stats"
                onClick={() => {
                  setInspected(null);
                  inspectedTrigger.current?.focus();
                }}>
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            {activeDetail.effects ? <EffectList effects={activeDetail.effects} /> : <span className="note">Crystal details unavailable.</span>}
          </div>}
          {recipe.requirements && <details className="gear-crystals-rec-details">
            <summary>Requirements</summary>
            <p className="note">{recipe.requirements}</p>
          </details>}
          {!linked && defaultUnavailable && <small className="note">Unavailable for the current crystal catalog or slot limits.</small>}
          {!linked && !defaultUnavailable && full && <small className="note">Preset limit reached ({presetLimit}/{presetLimit}). Remove a preset in Manage to add.</small>}
        </article>;
      })}
    </div> : <p className="note">No verified recommended crystal builds are loaded yet.</p>}
  </section>;

  return <section className="panel gear-presets gear-crystals stack" aria-label="Crystals">
    <div className="gear-crystals-head">
      <div className="gear-crystals-title">
        <h2>Crystals</h2>
        <div className="gear-crystals-counts" aria-label="Socket counts">
          {(Object.entries(crystalSlots) as [CrystalSlot, number][]).map(([key, max]) => (
            <span className="gear-presets-chip" key={key}>
              {slotNames[key]} {lines.filter(line => crystalSlot(line) === key).length}/{max}
            </span>
          ))}
        </div>
      </div>
      <div className="gear-crystals-setup-bar">
        <select aria-label="Active crystal preset" value={group.active} onChange={event => {
          save(group.list, event.target.value);
          setShowSetups(false);
          setInspected(null);
          setName(group.list.find(item => item.id === event.target.value)?.name ?? '');
          setError('');
          setNotice('');
        }}>
          <option value="">None (empty board)</option>
          {group.list.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button type="button" className="btn small" disabled={full} onClick={() => {
          const item: NamedPreset = { id: crypto.randomUUID(), name: unique('Crystal setup'), lines: [] };
          create(item);
          setName(item.name);
          setNotice('Created "' + item.name + '".');
        }}><Plus size={13} aria-hidden="true" /> New</button>
        {preset && <button type="button" className={'btn small' + (showSetups ? ' active' : '')}
          aria-expanded={showSetups} aria-controls="gear-crystals-recs"
          onClick={() => setShowSetups(open => !open)}>
          <Sparkles size={13} aria-hidden="true" /> Setups
        </button>}
        <button type="button" className={'btn small' + (manage ? ' active' : '')} aria-expanded={manage} onClick={() => {
          setManage(!manage);
          setName(preset?.name ?? '');
          setError('');
        }}><SlidersHorizontal size={13} aria-hidden="true" /> Manage</button>
      </div>
    </div>

    {notice && <p role="status" className="note gear-crystals-notice">{notice}</p>}

    {(!preset || showSetups) && recommendationsSection}

    <div className="gear-crystals-main">
      <div className="gear-crystals-map-col stack">
        <div className="gear-crystals-board" role="group" aria-label="Crystal sockets">
          <div className="gear-crystals-matrix">
            {crystalSocketRows.slice(0, 5).map((row, rowIndex) => row.map((position, column) => {
              const item = occupied[position];
              const socketKind = crystalPositionKind(position);
              const label = crystalPositionLabel(position);
              const unlockNote = unlockableCornerNote[position];
              const shortTag = socketKind === 'outfit' ? 'O' : label.split(' ')[1];
              const fullTitle = label + (unlockNote ? ' (' + unlockNote + ')' : '') + ' · ' + (item?.name ?? 'Empty');
              return <button type="button" className="gear-crystal-socket" key={position}
                style={{ gridRow: rowIndex + 1, gridColumn: matrixColumns[rowIndex][column] }}
                data-kind={socketKind} data-occupied={!!item} data-unlockable={unlockNote ? 'true' : undefined}
                aria-pressed={selected === position} tabIndex={selected === position ? 0 : -1}
                aria-label={fullTitle} title={fullTitle}
                ref={node => { sockets.current[position] = node; }}
                onClick={() => select(position)} onKeyDown={event => navigateSocket(event, rowIndex, column)}>
                <span className="gear-crystal-socket-tag" aria-hidden="true">{shortTag}</span>
                {item
                  ? <CrystalArt catalogId={item.catalog} size={30} />
                  : <span className="gear-crystal-empty-mark" aria-hidden="true">+</span>}
              </button>;
            }))}
          </div>
          <div className="gear-presets-dawn">
            <div className="gear-crystals-dawn-head">
              <strong>Dawn</strong>
              <span className="note">Eligible accessories</span>
            </div>
            <div className="gear-crystals-dawn-row">
              {crystalSocketRows[5].map((position, column) => {
                const item = occupied[position];
                const label = crystalPositionLabel(position);
                const fullTitle = label + ' · ' + (item?.name ?? 'Empty');
                return <button type="button" className="gear-crystal-socket gear-crystal-socket-dawn" key={position}
                  data-kind="dawn" data-occupied={!!item}
                  aria-pressed={selected === position} tabIndex={selected === position ? 0 : -1}
                  aria-label={fullTitle} title={fullTitle}
                  ref={node => { sockets.current[position] = node; }}
                  onClick={() => select(position)} onKeyDown={event => navigateSocket(event, 5, column)}>
                  <span className="gear-crystal-socket-tag" aria-hidden="true">{label.split(' ')[1]}</span>
                  {item
                    ? <CrystalArt catalogId={item.catalog} size={24} />
                    : <span className="gear-crystal-empty-mark" aria-hidden="true">+</span>}
                </button>;
              })}
            </div>
          </div>
          <p className="note gear-crystals-board-hint">
            12 base + 4 unlockable corners (top: awakening; bottom: Olvia Lv60 Gift for the Student), center Outfit (O), and 6 Dawn.
            {!preset && ' First edit saves a new active setup.'}
          </p>
        </div>
      </div>

      <div className="gear-crystals-editor stack">
      <div className="gear-crystals-selected">
        <div className="gear-crystals-selected-info">
          <CrystalArt catalogId={current?.catalog} size={32} />
          <div>
            <div className="row">
              <strong>{socketLabel}</strong>
              <span className="note">{current?.name ?? 'Empty socket'}</span>
            </div>
            <div className="row note">
              {currentEntry?.group && <span>{currentEntry.group}{currentEntry.limit ? ' · Limit ' + currentEntry.limit : ''}</span>}
              {currentEntry?.detail && <span>{currentEntry.detail}</span>}
            </div>
          </div>
        </div>
        {current && <div className="gear-crystals-selected-actions">
          <label className="gear-crystals-price-inline">
            <span className="note">Silver</span>
            <input type="number" min={0} max={presetItemMaxUnit} step={1} placeholder="Unknown"
              value={current.unit ?? ''}
              onChange={event => {
                const raw = event.target.value;
                const unit = Number(raw);
                if (!raw || (Number.isSafeInteger(unit) && unit >= 0 && unit <= presetItemMaxUnit)) {
                  setSocket({ ...current, unit: raw ? unit : null });
                }
              }} />
          </label>
          <button type="button" className="btn small" aria-label={'Remove ' + current.name + ' from ' + socketLabel}
            onClick={() => { setSocket(null); sockets.current[selected]?.focus(); }}>
            <Trash2 size={13} aria-hidden="true" /> Remove
          </button>
        </div>}
      </div>
      {current?.catalog && <EffectList effects={current.effects} />}
      {current && !current.catalog && <CustomCrystalFields key={current.id} line={current} update={setSocket} />}

      <div className="gear-crystals-catalog stack">
        <div className="gear-crystals-catalog-bar">
          <div className="gear-crystals-search">
            <Search size={14} aria-hidden="true" />
            <input type="search" aria-label="Search crystals" value={query}
              placeholder="Search crystals"
              onChange={event => { setQuery(event.target.value); setCatalogLimit(24); }} />
          </div>
          {groups.length > 1 && <select aria-label="Crystal group" value={activeGroupFilter}
            onChange={event => { setGroupFilter(event.target.value); setCatalogLimit(24); }}>
            <option value="">All groups</option>
            {groups.map(name => <option key={name} value={name}>{name}</option>)}
          </select>}
          <select aria-label="Sort crystals" value={sort}
            onChange={event => { setSort(event.target.value as CrystalSort); setCatalogLimit(24); }}>
            {sortOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        <div className="between gear-crystals-catalog-meta">
          <label className="gear-crystals-check">
            <input type="checkbox" checked={hideUnavailable} onChange={event => setHideUnavailable(event.target.checked)} />
            Hide maxed
          </label>
          <div className="row">
            <span className="note">{filteredEntries.length} matching</span>
            <button type="button" className="btn small" disabled={!preset && full} onClick={() => setSocket({
              id: crypto.randomUUID(), name: 'Custom crystal', effects: {}, slot: kind,
            })}>Custom</button>
          </div>
        </div>
        {filteredEntries.length ? <div className="gear-crystals-catalog-list" role="region" aria-label="Crystal catalog">
          {filteredEntries.slice(0, catalogLimit).map(entry => {
            const candidate: PresetLine = { id: '', name: entry.name, catalog: entry.id, effects: entry.effects };
            const allowed = canAddCrystal(remaining, candidate);
            const usedInGroup = entry.limit ? groupUsage(entry, lines) : 0;
            const isCurrent = current?.catalog === entry.id;
            const blocked = !allowed || (!preset && full);
            return <div key={entry.id} className={'gear-crystals-row' + (isCurrent ? ' gear-crystals-row-equipped' : '') + (!allowed ? ' gear-crystals-row-maxed' : '')}>
              <CrystalArt catalogId={entry.id} size={28} />
              <div className="gear-crystals-row-body">
                <div className="gear-crystals-row-head">
                  <strong>{entry.name}</strong>
                  {entry.group && <span className="note">
                    {entry.group}{entry.limit ? ` · ${usedInGroup}/${entry.limit}` : ''}
                  </span>}
                </div>
                <div className="gear-crystals-row-effects">{effectText(entry.effects).join(' · ') || 'No numeric effects'}</div>
              </div>
              <button type="button" className={'btn small' + (isCurrent ? ' active' : '')}
                disabled={blocked && !isCurrent}
                aria-disabled={isCurrent || undefined}
                onClick={() => { if (!isCurrent && !blocked) setSocket(catalogLine(entry)); }}>
                {isCurrent ? 'Equipped' : !allowed ? 'Limit' : current ? 'Replace' : 'Equip'}
              </button>
            </div>;
          })}
          {filteredEntries.length > catalogLimit && <div className="gear-crystals-more">
            <button type="button" className="btn small" onClick={() => setCatalogLimit(n => n + 24)}>
              Show more ({Math.min(catalogLimit, filteredEntries.length)} of {filteredEntries.length})
            </button>
          </div>}
        </div> : <p className="note">No crystals match these filters for {socketLabel}.</p>}
      </div>
    </div>
    </div>

    <details className="gear-crystals-live" aria-live="polite">
      <summary className="gear-crystals-live-summary">
        <strong>Applied effects{preset ? ' · ' + preset.name : ''}</strong>
        <span className="note">
          {appliedEffectCount
            ? `${appliedEffectCount} stats${activeSetSummary.length ? ' · ' + activeSetSummary.join(', ') : ''}${lines.length ? ` · ${formatSilver(knownCost)} silver${missingPrices ? ` (${missingPrices} unpriced)` : ''}` : ''}`
            : preset ? 'No numeric effects' : 'Equip a crystal to apply effects'}
        </span>
      </summary>
      <div className="gear-crystals-live-body stack">
        <EffectList effects={appliedEffects}
          emptyText={preset ? 'No numeric effects in this setup.' : 'Equip a crystal above to apply effects immediately.'} />
        {activeSets.length > 0 && <div className="gear-crystals-sets">
          {activeSets.map(set => <span key={set.key} className={'gear-presets-chip' + (set.active ? ' gear-crystals-set-active' : '')}>
            {set.active
              ? `${set.label} ${set.pieces}-piece active · ${effectText(set.effects).join(', ')}`
              : `${set.label} ${set.count}/${set.pieces}`}
          </span>)}
        </div>}
      </div>
    </details>

    {manage && <section className="gear-crystals-manage stack" aria-label="Manage crystal presets">
      <div className="between">
        <h3>Manage presets</h3>
        <span className="note">{group.list.length}/{presetLimit} saved</span>
      </div>
      <form className="gear-presets-controls" onSubmit={useName}>
        <label className="field">Preset name
          <input value={name} onChange={event => setName(event.target.value)} maxLength={presetNameLimit} required />
        </label>
        <button className="btn small" disabled={!preset && full}>{preset ? 'Rename' : 'Create'}</button>
        {preset && <>
          <button type="button" className="btn small" disabled={full} onClick={() => {
            const copy = { ...copyPreset('crystals', preset, region), name: unique(preset.name + ' copy') };
            create(copy);
            setName(copy.name);
            setNotice('Duplicated to "' + copy.name + '".');
          }}>Duplicate</button>
          <button type="button" className="btn small" onClick={() => {
            if (!window.confirm('Remove preset “' + preset.name + '”?')) return;
            save(group.list.filter(item => item.id !== preset.id), '');
            setShowSetups(false);
            setInspected(null);
            setName('');
            setNotice('Removed "' + preset.name + '".');
          }}>Remove</button>
        </>}
      </form>
      {buildSources.length > 0 && <div className="gear-presets-controls">
        <label className="field">Copy from a saved build
          <select value={buildSource?.id ?? ''} onChange={event => setImportId(event.target.value)}>
            <option value="">Select a saved preset</option>
            {buildSources.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <button type="button" className="btn small" disabled={!buildSource || full} onClick={() => {
          if (!buildSource) return;
          const copy = { ...copyPreset('crystals', buildSource.preset, region), name: unique(buildSource.preset.name) };
          create(copy);
          setName(copy.name);
          setImportId('');
          setNotice('Copied "' + copy.name + '" from saved build.');
        }}>Copy preset</button>
      </div>}
      <PresetTransfer kind="crystals" preset={preset} region={region} full={full} create={imported => {
        const nextName = unique(imported.name);
        create({ ...imported, name: nextName });
        setName(nextName);
        return nextName;
      }} />
      {preset && group.list.length > 1 && <PresetComparison kind="crystals" active={preset}
        candidates={group.list.filter(item => item.id !== preset.id)} context={context} />}
      {error && <p role="status" className="negative">{error}</p>}
    </section>}
  </section>;
}
