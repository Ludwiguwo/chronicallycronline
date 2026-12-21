import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Armchair, Castle, Flame, FlaskConical, FlaskRound, Gift, Heart, Landmark, Mountain, PawPrint,
  Pencil, PenLine, Plus, RefreshCw, RotateCcw, ScrollText, Search, Shield, SlidersHorizontal,
  Sparkles, Tent, Utensils, Waves, Wind, X,
} from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import { itemFor } from '../grind/catalog';
import { MAX_NAME, MAX_SUPPLIES, MAX_UNIT, MAX_USES } from '../grind/supplies';
import { formatRelativeTime } from '../lib/format';
import { addonSkillContext } from './addonSkills';
import {
  consumableRecommendationLines, recommendationPresetId, recommendedConsumables,
  type ConsumableRecommendation,
} from './consumableRecommendations';
import {
  gearConsumableCatalog, gearConsumableConflicts, gearConsumableFor, gearConsumableGroups,
  gearConsumableIcon, gearConsumableStatName, type GearConsumable,
} from './gearConsumables';
import { EffectList, PresetComparison, PresetTransfer } from './PresetPanel';
import {
  activePreset, copyPreset, effectsFor, emptyGroup, isPersistentConsumable, maxConsumableSeconds,
  presetDurationSeconds, presetLimit, presetLineCost, presetNameLimit, presetQuantity, statName,
  validPresetAmount, validPresetStat, type NamedPreset, type PresetLine,
} from './presets';
import { usePrices } from './prices';
import type { Effects, WorkspaceProps } from './workspace';
import './consumables.css';

const commonStats = ['all', 'monster', 'dr', 'monsterDr', 'accuracy', 'evasion', 'hp', 'human',
  'demihuman', 'kamasylvia', 'edania', 'specialDamage', 'critDamage', 'backDamage', 'downDamage'];
const harmonySpecies = [
  ['harmony-edania', 'Edania'],
  ['harmony-human', 'Human'],
  ['harmony-demihuman', 'Demihuman'],
  ['harmony-kamasylvia', 'Kamasylvia'],
] as const;
const harmonySpeciesIds = new Set<string>(harmonySpecies.map(([id]) => id));
const effectName = (key: string) => gearConsumableStatName(key) ?? statName(key);
const words = (value: string) => value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’]/g, '')
  .split(/[^a-z0-9]+/).filter(Boolean);
const searchable = gearConsumableCatalog.map(item => {
  const keys = Object.keys(item.effects);
  return {
    item,
    terms: words([item.name, item.group, ...(item.searchAliases ?? []), ...keys, ...keys.map(effectName), ...keys.map(statName)].join(' ')),
  };
});
const maxEffect = 100_000;
const silver = (value: number | bigint) => value.toLocaleString() + ' silver';

function linkedSupply(line: PresetLine) {
  const key = gearConsumableFor(line.catalog ?? '')?.grindKey;
  return key ? itemFor(key) : undefined;
}

function usesLabel(quantity: number, automatic: boolean) {
  if (!automatic) return quantity.toLocaleString();
  const rounded = Number(quantity.toPrecision(4));
  const formatted = rounded.toLocaleString(undefined, { maximumSignificantDigits: 4 });
  return rounded === quantity ? formatted : '≈' + formatted;
}

function formatDuration(seconds?: number): string {
  if (seconds === 0) return 'Persistent';
  if (!seconds) return 'Custom duration';
  if (seconds % 3600 === 0) return `${seconds / 3600}h`;
  if (seconds % 60 === 0) return `${seconds / 60}m`;
  return `${seconds}s`;
}

const combatPriority = [
  'monster', 'all', 'edania', 'human', 'demihuman', 'kamasylvia', 'specialDamage', 'critDamage',
  'backDamage', 'downDamage', 'airDamage', 'accuracy', 'dr', 'monsterDr', 'monsterDrRate',
  'evasion', 'hp', 'attackSpeedLevel', 'castSpeedLevel', 'critLevel', 'itemDropRate',
];
const lifePriority = [
  'lifeMastery', 'lifeExp', 'cookingTime', 'alchemyTime', 'gatheringSpeedLevel',
  'gatheringDropRate', 'processingSuccess', 'processingExp', 'trainingMastery', 'trainingExp',
  'fishingSpeedLevel', 'fishingExp', 'autoFishingTime', 'weight',
];

function keyEffectSummary(effects: Effects, lifeFirst = false, max = 3): string {
  const entries = Object.entries(effects).filter(([, amount]) => !!amount);
  if (!entries.length) return '';
  const order = lifeFirst ? [...lifePriority, ...combatPriority] : [...combatPriority, ...lifePriority];
  const rank = (key: string) => {
    const index = order.indexOf(key);
    return index < 0 ? order.length : index;
  };
  const sorted = [...entries].sort(([a], [b]) => rank(a) - rank(b));
  const shown = sorted.slice(0, max).map(([stat, amount]) =>
    effectName(stat) + ' ' + (amount! > 0 ? '+' : '') + amount!.toLocaleString());
  const extra = sorted.length - shown.length;
  return extra > 0 ? `${shown.join(' · ')} · +${extra} more` : shown.join(' · ');
}

function consumableEffectText(effects: Effects) {
  return Object.entries(effects).flatMap(([stat, amount]) => amount
    ? [effectName(stat) + ' ' + (amount > 0 ? '+' : '') + amount.toLocaleString()]
    : []);
}

function count(value: string, max: number, min = 0) {
  return value === '' ? undefined : Math.max(min, Math.min(max, Math.trunc(Number(value))));
}

function quoteFor(line: PresetLine, prices: ReturnType<typeof usePrices>) {
  const item = linkedSupply(line);
  const quote = item?.marketId ? prices.prices.get(item.marketId + ':0') : undefined;
  if (quote && prices.at !== undefined && prices.at <= Date.now() + 300_000 && quote.name === item?.name && quote.minEnhance === 0 && quote.maxEnhance === 0 &&
    quote.basePrice > 0 && quote.basePrice <= MAX_UNIT) return quote.basePrice;
}

function savedCost(line: PresetLine, region: RegionCode) {
  return presetLineCost(line.quote && line.quote.region !== region ? { ...line, quote: undefined } : line);
}

function estimate(line: PresetLine, region: RegionCode, price?: number) {
  const saved = savedCost(line, region);
  if (saved !== null || price === undefined) return { cost: saved, estimated: false };
  const cost = presetLineCost({ ...line, quote: { region, unit: price } });
  return { cost, estimated: cost !== null };
}

function fallbackIcon(entry?: GearConsumable) {
  if (!entry) return PenLine;
  switch (entry.name) {
    case 'Earth Howling': return Mountain;
    case 'Sea Howling': return Waves;
    case "GM's Blessing 1 (1 Hour)":
    case "GM's Blessing 2 (1 Hour)":
    case "GM's Blessing 3 (1 Hour)": return Gift;
    case "Shattered Dragon's Malice": return Flame;
  }
  const group = entry.group;
  if (group === 'Cron Meal' || group === 'Food' || group === 'Feast') return Utensils;
  if (group === 'Perfume') return Sparkles;
  if (group === 'Draught') return FlaskConical;
  if (group === 'Elixir (Offensive)') return Flame;
  if (group === 'Elixir (Defensive)') return Shield;
  if (group === 'Elixir (Functional)' || group === 'Elixir Enhancer' || group === 'Elixir') return FlaskRound;
  if (group === 'Villa' || group === 'Scrolls & camp') return Tent;
  if (group === 'Church') return Landmark;
  if (group === 'Pet') return PawPrint;
  if (group === 'Furniture') return Armchair;
  if (group === 'Potions') return Heart;
  const lower = entry.name.toLowerCase();
  if (lower.includes('node war')) return Castle;
  if (lower.includes('wind')) return Wind;
  return ScrollText;
}

function campCropFor(entry?: GearConsumable, src?: string): string | undefined {
  if (!src?.endsWith('/camp.png')) return undefined;
  const key = entry?.grindKey ?? '';
  if (key === 'turning-gates' || key.startsWith('turning-gates') || entry?.name.toLowerCase().includes('turning gates')) {
    return 'turning-gates';
  }
  return key || 'camp';
}

function spriteCropFor(src?: string): string | undefined {
  if (src?.endsWith('/node-war-guild-buffs.png')) return 'node-war-benefit';
  return undefined;
}

function gmBlessingTier(entry?: GearConsumable): string | undefined {
  if (!entry) return undefined;
  if (entry.name === "GM's Blessing 1 (1 Hour)") return '1';
  if (entry.name === "GM's Blessing 2 (1 Hour)") return '2';
  if (entry.name === "GM's Blessing 3 (1 Hour)") return '3';
  return undefined;
}

function ConsumableArt({ catalogId, size = 26 }: { catalogId?: string; size?: number }) {
  const entry = catalogId ? gearConsumableFor(catalogId) : undefined;
  const src = catalogId ? gearConsumableIcon(catalogId) : undefined;
  const [failedSrc, setFailedSrc] = useState<string>();
  const hasImage = Boolean(src && failedSrc !== src);
  const campCrop = hasImage ? campCropFor(entry, src) : undefined;
  const spriteCrop = hasImage ? spriteCropFor(src) : undefined;
  const cropped = Boolean(campCrop || spriteCrop);
  const Fallback = fallbackIcon(entry);
  const tier = hasImage ? undefined : gmBlessingTier(entry);
  return <span
    className={'gear-consumable-art' + (hasImage ? '' : ' gear-consumable-fallback')}
    data-camp={campCrop}
    data-sprite={spriteCrop}
    data-custom={!catalogId ? 'true' : undefined}
    style={{ width: size, height: size }}
    aria-hidden="true">
    {hasImage
      ? <img src={src} alt="" width={cropped ? undefined : size} height={cropped ? undefined : size}
        onError={() => setFailedSrc(src)} />
      : <><Fallback size={Math.round(size * 0.56)} />{tier && <span className="gear-consumable-fallback-badge">{tier}</span>}</>}
  </span>;
}

function EffectsEditor({ effects, change }: { effects: Effects; change: (effects: Effects) => void }) {
  const [stat, setStat] = useState('');
  const [custom, setCustom] = useState('');
  const [amount, setAmount] = useState('');
  const key = stat === 'custom' ? custom.trim() : stat;
  const valid = validPresetStat(key) && !Object.hasOwn(effects, key) &&
    Object.keys(effects).length < 32 && amount !== '' && validPresetAmount(Number(amount));
  return <div className="gear-presets-consumable-effects">
    {Object.entries(effects).map(([name, value]) => <div key={name} className="row">
      <label className="field">{effectName(name)}
        <input key={value} type="number" step="any" min={-maxEffect} max={maxEffect}
          defaultValue={value} onBlur={event => {
            const nextAmount = event.currentTarget.valueAsNumber;
            if (validPresetAmount(nextAmount)) change({ ...effects, [name]: nextAmount });
            else event.currentTarget.value = String(value ?? '');
          }} />
      </label>
      <button type="button" className="icon-btn" aria-label={'Remove ' + effectName(name)} onClick={() => {
        const updated = { ...effects };
        delete updated[name];
        change(updated);
      }}><X size={15} /></button>
    </div>)}
    <div className="gear-presets-consumable-fields">
      <label className="field">Effect
        <select value={stat} onChange={event => setStat(event.target.value)}>
          <option value="">Choose an effect</option>
          {commonStats.map(statKey => <option key={statKey} value={statKey}
            disabled={Object.hasOwn(effects, statKey)}>{effectName(statKey)}</option>)}
          <option value="custom">Other stat</option>
        </select>
      </label>
      {stat === 'custom' && <label className="field">Stat key
        <input value={custom} maxLength={48} pattern="[a-zA-Z][a-zA-Z0-9_\-]{0,47}"
          autoCapitalize="none" spellCheck={false} onChange={event => setCustom(event.target.value)} />
      </label>}
      <label className="field">Amount
        <input type="number" step="any" min={-maxEffect} max={maxEffect} value={amount}
          onChange={event => setAmount(event.target.value)} />
      </label>
      <button type="button" className="btn small" disabled={!valid} onClick={() => {
        change({ ...effects, [key]: Number(amount) });
        setAmount('');
        setStat('');
        setCustom('');
      }}>Add effect</button>
    </div>
  </div>;
}

type CardConsumableItem = {
  key: string;
  catalogId?: string;
  name: string;
  group?: string;
  seconds?: number;
  effects?: Effects;
  custom?: boolean;
  count: number;
};

function groupedRecipeConsumables(ids: readonly string[]): CardConsumableItem[] {
  const order: CardConsumableItem[] = [];
  const byKey = new Map<string, CardConsumableItem>();
  for (const id of ids) {
    const key = 'cat:' + id;
    const existing = byKey.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      const entry = gearConsumableFor(id);
      const item: CardConsumableItem = {
        key,
        catalogId: id,
        name: entry?.name ?? id,
        group: entry?.group,
        seconds: entry?.seconds,
        effects: entry?.effects,
        count: 1,
      };
      byKey.set(key, item);
      order.push(item);
    }
  }
  return order;
}

function groupedPresetConsumables(presetLines: readonly PresetLine[]): CardConsumableItem[] {
  const order: CardConsumableItem[] = [];
  const byKey = new Map<string, CardConsumableItem>();
  for (const line of presetLines) {
    const entry = line.catalog ? gearConsumableFor(line.catalog) : undefined;
    if (entry) {
      const key = 'cat:' + entry.id;
      const existing = byKey.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        const item: CardConsumableItem = {
          key,
          catalogId: entry.id,
          name: entry.name,
          group: entry.group,
          seconds: presetDurationSeconds(line) ?? entry.seconds,
          effects: line.effects,
          count: 1,
        };
        byKey.set(key, item);
        order.push(item);
      }
    } else {
      order.push({
        key: 'line:' + line.id,
        name: line.name.trim() || 'Custom item',
        seconds: presetDurationSeconds(line),
        effects: line.effects,
        custom: true,
        count: 1,
      });
    }
  }
  return order;
}

export default function ConsumablesWorkspace({ draft, builds, patch, region, hideRecommendations = false }: WorkspaceProps & {
  hideRecommendations?: boolean;
}) {
  const group = draft.presets?.consumables ?? emptyGroup;
  const context = addonSkillContext(draft);
  const preset = activePreset(draft, 'consumables');
  const lines = preset?.lines ?? [];
  const presetFull = group.list.length >= presetLimit;
  const suppliesFull = lines.length >= MAX_SUPPLIES;

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [catalogLimit, setCatalogLimit] = useState(24);
  const [showSetups, setShowSetups] = useState(false);
  const [openPricing, setOpenPricing] = useState<Record<string, boolean>>({});
  const [newCustom, setNewCustom] = useState<string>();
  const [manage, setManage] = useState(false);
  const [name, setName] = useState('');
  const [importId, setImportId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [inspected, setInspected] = useState<{ recipeId: string; itemKey: string } | null>(null);
  const inspectedTrigger = useRef<HTMLButtonElement | null>(null);
  const workspaceHead = useRef<HTMLDivElement>(null);
  const workspaceHeading = useRef<HTMLHeadingElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const priceInputs = useRef<Record<string, HTMLInputElement | null>>({});
  const usesInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const ids = useMemo(() => lines.flatMap(line => {
    const id = linkedSupply(line)?.marketId;
    return id ? [id] : [];
  }), [lines]);
  const prices = usePrices(region, ids);
  const market = region.toUpperCase() + ' market';
  const entries = useMemo(() => lines.map(line => {
    const price = quoteFor(line, prices);
    return { line, price, ...estimate(line, region, price) };
  }), [lines, prices, region]);

  const total = entries.reduce((sum, entry) => sum + BigInt(entry.cost ?? 0), 0n);
  const missingCostCount = entries.filter(entry => entry.cost === null).length;
  const partial = missingCostCount > 0;
  const estimated = entries.some(entry => entry.estimated);
  const appliedEffects = useMemo(
    () => (preset ? effectsFor('consumables', preset, context) : {}),
    [preset, context],
  );
  const appliedEffectCount = useMemo(() => consumableEffectText(appliedEffects).length, [appliedEffects]);

  useEffect(() => {
    if (!hideRecommendations && window.matchMedia('(max-width: 820px)').matches) {
      workspaceHead.current?.scrollIntoView({ block: 'start' });
    }
  }, [hideRecommendations]);

  const catalogMatches = useMemo(() => {
    const terms = words(query);
    return searchable
      .filter(({ item, terms: keys }) => (!category || item.group === category) &&
        terms.every(term => keys.some(key => key.startsWith(term))))
      .map(({ item }) => item);
  }, [query, category]);

  const recipeAvailability = useMemo(() => new Map(
    recommendedConsumables.map(recipe => [recipe.id, consumableRecommendationLines(recipe) !== null]),
  ), []);

  const buildSources = builds.flatMap((build, index) => (build.presets?.consumables?.list ?? []).map(item => ({
    id: index + ':' + item.id, label: build.name + ' · ' + item.name, preset: item,
  })));
  const buildSource = buildSources.find(item => item.id === importId);

  function save(list: NamedPreset[], active = group.active) {
    patch({ presets: { ...draft.presets, consumables: { list, active } } });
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

  function commitLines(nextLines: PresetLine[], feedback?: string) {
    setError('');
    if (preset) {
      save(group.list.map(entry => entry.id === preset.id ? { ...preset, lines: nextLines } : entry));
      if (feedback) setNotice(feedback);
      return;
    }
    if (!nextLines.length) return;
    if (presetFull) {
      setNotice('All ' + presetLimit + ' consumable presets are in use. Select an existing preset or remove one in Manage.');
      return;
    }
    const created: NamedPreset = { id: crypto.randomUUID(), name: unique('Consumable setup'), lines: nextLines };
    create(created);
    setNotice(feedback ? feedback + ' Saved "' + created.name + '".' : 'Saved "' + created.name + '" and applied it to this build.');
  }

  function updateLine(line: PresetLine, changes: Partial<PresetLine>) {
    commitLines(lines.map(current => current.id === line.id ? { ...current, ...changes } : current));
  }

  function swapHarmonyInPlace(line: PresetLine, target: GearConsumable) {
    const supply = itemFor(target.grindKey ?? '');
    const replacement: PresetLine = {
      id: line.id,
      catalog: target.id,
      name: target.name,
      effects: { ...target.effects },
      seconds: target.seconds,
      quantity: supply?.vendor === 0 ? 0 : undefined,
    };
    const nextLines = lines.flatMap(current => {
      if (current.id === line.id) return [replacement];
      const existing = gearConsumableFor(current.catalog ?? '');
      if (existing && gearConsumableConflicts(existing, target)) return [];
      return [current];
    });
    commitLines(nextLines, `Swapped ${line.name} for ${target.name}.`);
  }

  function addCatalogItem(item: GearConsumable) {
    const replaced = lines.filter(line => {
      const current = gearConsumableFor(line.catalog ?? '');
      return current && gearConsumableConflicts(current, item);
    });
    if (replaced.some(line => line.catalog === item.id)) return;
    if (suppliesFull && !replaced.length) return;
    if (!preset && presetFull) {
      setNotice('All ' + presetLimit + ' consumable presets are in use. Select an existing preset or remove one in Manage.');
      return;
    }
    const supply = itemFor(item.grindKey ?? '');
    const nextLine: PresetLine = {
      id: crypto.randomUUID(),
      catalog: item.id,
      name: item.name,
      effects: { ...item.effects },
      seconds: item.seconds,
      quantity: supply?.vendor === 0 ? 0 : undefined,
    };
    const nextLines = [...lines.filter(line => !replaced.includes(line)), nextLine];
    const feedback = replaced.length
      ? `Swapped ${replaced.map(line => line.name).join(', ')} for ${item.name}.`
      : `Added ${item.name}.`;
    commitLines(nextLines, feedback);
  }

  function addCustomItem() {
    if (suppliesFull) return;
    if (!preset && presetFull) {
      setNotice('All ' + presetLimit + ' consumable presets are in use. Select an existing preset or remove one in Manage.');
      return;
    }
    const id = crypto.randomUUID();
    setNewCustom(id);
    commitLines([...lines, { id, name: 'Custom item', effects: {} }], 'Added custom item.');
  }

  function openPriceField(lineId: string, target: 'price' | 'uses') {
    setOpenPricing(current => (current[lineId] ? current : { ...current, [lineId]: true }));
    requestAnimationFrame(() => {
      const input = target === 'uses' ? usesInputs.current[lineId] : priceInputs.current[lineId];
      input?.focus();
      input?.select();
    });
  }

  function openRecommendation(recipe: ConsumableRecommendation) {
    const linkedId = recommendationPresetId(recipe.id);
    const existing = group.list.find(item => item.id === linkedId);
    if (existing) {
      if (group.active !== existing.id) save(group.list, existing.id);
      setShowSetups(false);
      setInspected(null);
      setName(existing.name);
      setError('');
      setNotice('Editing "' + existing.name + '".');
      requestAnimationFrame(() => workspaceHeading.current?.focus({ preventScroll: true }));
      return;
    }
    if (presetFull) {
      setNotice('Preset limit reached (' + presetLimit + '/' + presetLimit + '). Remove a preset in Manage to add this setup.');
      return;
    }
    const recipeLines = consumableRecommendationLines(recipe);
    if (!recipeLines) {
      setNotice('"' + recipe.name + '" is unavailable for the current consumables catalog.');
      return;
    }
    const created: NamedPreset = { id: linkedId, name: unique(recipe.name), lines: recipeLines };
    create(created);
    setInspected(null);
    setName(created.name);
    setNotice('Activated "' + created.name + '".');
    requestAnimationFrame(() => workspaceHeading.current?.focus({ preventScroll: true }));
  }

  function resetRecommendation(recipe: ConsumableRecommendation, existing: NamedPreset) {
    const recipeLines = consumableRecommendationLines(recipe);
    if (!recipeLines) {
      setNotice('Default setup for "' + recipe.name + '" is unavailable for the current catalog.');
      return;
    }
    if (!window.confirm('Reset “' + existing.name + '” to the default ' + recipe.name + ' consumables?')) return;
    save(group.list.map(item => item.id === existing.id ? { ...item, lines: recipeLines } : item));
    setError('');
    setNotice('Reset "' + existing.name + '" to default consumables.');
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
    } else if (!presetFull) {
      create({ id: crypto.randomUUID(), name: picked, lines: [] });
      setNotice('Created "' + picked + '".');
    }
    setError('');
  }

  const recommendationsSection = !hideRecommendations && <section id="gear-consumables-recs" className="gear-consumables-recs stack" aria-label="Recommended consumable builds">
    <div className="between">
      <h3>Recommended setups</h3>
      <span className="note">Click any icon for stats</span>
    </div>
    {recommendedConsumables.length ? <div className="gear-consumables-rec-grid">
      {recommendedConsumables.map(recipe => {
        const linkedId = recommendationPresetId(recipe.id);
        const linked = group.list.find(item => item.id === linkedId);
        const isActive = linked !== undefined && group.active === linked.id;
        const defaultUnavailable = !recipeAvailability.get(recipe.id);
        const items = linked ? groupedPresetConsumables(linked.lines) : groupedRecipeConsumables(recipe.consumables);
        const activeDetail = inspected?.recipeId === recipe.id
          ? items.find(item => item.key === inspected.itemKey) ?? null
          : null;
        const detailId = 'gear-consumable-rec-detail-' + recipe.id;
        const cardName = linked?.name ?? recipe.name;
        const recipePerfumes = recipe.consumables.filter(id => gearConsumableFor(id)?.group === 'Perfume');
        const showSummary = Boolean(recipe.summary) && (!linked || recipePerfumes.every(id =>
          linked.lines.some(line => line.catalog === id)));
        return <article key={recipe.id} className={'gear-consumables-rec stack' + (isActive ? ' gear-consumables-rec-active' : '')}
          onKeyDown={event => {
            if (event.key === 'Escape' && activeDetail) {
              event.stopPropagation();
              setInspected(null);
              inspectedTrigger.current?.focus();
            }
          }}>
          <div className="between gear-consumables-rec-head">
            <strong>{cardName}</strong>
            <div className="row gear-consumables-rec-actions">
              <button type="button" className={'btn small' + (isActive ? ' active' : ' primary')}
                disabled={!linked && (defaultUnavailable || presetFull)}
                onClick={() => openRecommendation(recipe)}>
                <Pencil size={12} aria-hidden="true" /> {isActive ? 'Editing' : 'Use setup'}
              </button>
              {linked && <button type="button" className="btn small"
                disabled={defaultUnavailable}
                aria-label={'Reset ' + linked.name + ' to default'}
                title="Reset to default consumables"
                onClick={() => resetRecommendation(recipe, linked)}>
                <RotateCcw size={12} aria-hidden="true" /> Reset
              </button>}
            </div>
          </div>
          {showSummary && <p className="note gear-consumables-rec-summary">{recipe.summary}</p>}
          {items.length ? <div className="gear-consumables-rec-icons" role="group" aria-label={cardName + ' consumables'}>
            {items.map(item => {
              const isSelected = activeDetail?.key === item.key;
              const qtyLabel = item.count > 1 ? ` ×${item.count}` : '';
              return <button key={item.key} type="button"
                className={'gear-consumables-rec-icon' + (isSelected ? ' active' : '')}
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
                <ConsumableArt catalogId={item.catalogId} size={30} />
                {item.count > 1 && <span className="gear-consumables-rec-qty" aria-hidden="true">×{item.count}</span>}
              </button>;
            })}
          </div> : <span className="note">No consumables in this setup.</span>}
          {activeDetail && <div id={detailId} className="gear-consumables-rec-detail stack" role="region"
            aria-label={activeDetail.name + ' stats'}>
            <div className="between">
              <div className="gear-consumables-rec-detail-title">
                <ConsumableArt catalogId={activeDetail.catalogId} size={24} />
                <div>
                  <strong>{activeDetail.name}{activeDetail.count > 1 ? ` ×${activeDetail.count}` : ''}</strong>
                  <small className="note">
                    {[activeDetail.custom ? 'Custom item' : activeDetail.group, formatDuration(activeDetail.seconds)].filter(Boolean).join(' · ')}
                  </small>
                </div>
              </div>
              <button type="button" className="icon-btn gear-consumables-rec-close" aria-label="Close consumable stats"
                onClick={() => {
                  setInspected(null);
                  inspectedTrigger.current?.focus();
                }}>
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            {activeDetail.effects ? <EffectList effects={activeDetail.effects} /> : <span className="note">Consumable details unavailable.</span>}
          </div>}
          {!linked && defaultUnavailable && <small className="note">Unavailable for the current consumables catalog.</small>}
          {!linked && !defaultUnavailable && presetFull && <small className="note">Preset limit reached ({presetLimit}/{presetLimit}). Remove a preset in Manage to add.</small>}
        </article>;
      })}
    </div> : <p className="note">No recommended consumable setups are loaded yet.</p>}
  </section>;

  return <section className="panel gear-presets gear-consumables stack" aria-label="Consumables">
    <div ref={workspaceHead} className="gear-consumables-head">
      <div className="gear-consumables-title">
        <h2 ref={workspaceHeading} tabIndex={-1}>Consumables</h2>
        <span className="gear-presets-chip">{lines.length}/{MAX_SUPPLIES} active</span>
      </div>
      <div className="gear-consumables-setup-bar">
        <select aria-label="Active consumable preset" value={group.active} onChange={event => {
          save(group.list, event.target.value);
          setShowSetups(false);
          setInspected(null);
          setName(group.list.find(item => item.id === event.target.value)?.name ?? '');
          setError('');
          setNotice('');
        }}>
          <option value="">None (empty setup)</option>
          {group.list.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button type="button" className="btn small" disabled={presetFull} onClick={() => {
          const item: NamedPreset = { id: crypto.randomUUID(), name: unique('Consumable setup'), lines: [] };
          create(item);
          setName(item.name);
          setNotice('Created "' + item.name + '".');
        }}><Plus size={13} aria-hidden="true" /> New</button>
        {!hideRecommendations && preset && <button type="button" className={'btn small' + (showSetups ? ' active' : '')}
          aria-expanded={showSetups} aria-controls="gear-consumables-recs"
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

    {notice && <p role="status" className="note gear-consumables-notice">{notice}</p>}

    {(!preset || showSetups) && recommendationsSection}

    <div className="gear-consumables-summary" aria-live="polite">
      <div className="between gear-consumables-cost-row">
        <div>
          <span className="note">
            {preset ? preset.name : 'Hourly cost'}
            {partial ? ` · Known subtotal (${missingCostCount} incomplete)` : estimated ? ' · Includes live market quotes' : ''}
          </span>
          <strong className="gear-consumables-hourly" role="status">
            {lines.length ? `${partial ? 'Partial · ' : ''}${estimated ? 'Est. ' : ''}${silver(total)}/h` : '0 silver/h'}
          </strong>
        </div>
        {!!ids.length && <button type="button" className="btn small" disabled={prices.pending} onClick={prices.retry}>
          <RefreshCw size={13} aria-hidden="true" /> {prices.pending ? 'Checking…' : 'Refresh prices'}
        </button>}
      </div>
      <details className="gear-consumables-effects-disclosure">
        <summary>
          Active effects{appliedEffectCount ? ` (${appliedEffectCount})` : ''}
        </summary>
        <div className="gear-consumables-effects-body">
          <EffectList effects={appliedEffects}
            emptyText={preset ? 'No numeric effects in this setup.' : 'Add a consumable below to apply effects immediately.'} />
        </div>
      </details>
    </div>

    {entries.length > 0 && <div className="gear-consumables-active stack" aria-label="Active consumables">
      {entries.map(({ line, cost, estimated: lineEstimated, price }) => {
        const item = linkedSupply(line);
        const entry = gearConsumableFor(line.catalog ?? '');
        const label = line.name.trim() || 'Custom item';
        const quantity = presetQuantity(line);
        const duration = presetDurationSeconds(line);
        const persistent = isPersistentConsumable(line);
        const missingCount = !persistent && line.quantity === undefined && !duration;
        const uses = usesLabel(quantity, line.quantity === undefined && !!duration);
        const savedQuote = line.quote?.region === region ? line.quote.unit : undefined;
        const stale = prices.stale || (prices.at !== undefined && Date.now() - prices.at >= 30 * 60_000);
        const source = line.unit != null ? (line.unit === 0 ? 'Free' : 'Manual price') :
          savedQuote !== undefined ? 'Saved ' + market + ' price' :
          item?.vendor !== undefined ? (item.vendor === 0 ? 'Reusable' : 'Vendor price') : undefined;
        const effectSummary = keyEffectSummary(line.effects, hideRecommendations, 3);
        const isPartyHarmony = entry !== undefined && harmonySpeciesIds.has(entry.id);
        return <div className="gear-consumables-item" key={line.id}>
          <div className="gear-consumables-item-top">
            <ConsumableArt catalogId={entry?.id} size={28} />
            <div className="gear-consumables-item-meta">
              <div className="gear-consumables-item-title">
                <strong>{label}</strong>
                <span className="note">
                  {[entry?.group, formatDuration(duration)].filter(Boolean).join(' · ')}
                </span>
              </div>
              {effectSummary && <div className="gear-consumables-item-effects">{effectSummary}</div>}
            </div>
            {!persistent && cost === null ? <button type="button"
              className="btn small gear-presets-consumable-price gear-consumables-price-cta"
              onClick={() => openPriceField(line.id, missingCount ? 'uses' : 'price')}>
              {missingCount ? 'Uses needed' : 'Price needed'}
            </button> : <span className="gear-presets-consumable-price">
              {persistent ? 'Persistent' : (lineEstimated ? 'Est. ' : '') + silver(cost!) + '/h'}
            </span>}
            <button type="button" className="icon-btn gear-consumables-remove" aria-label={'Remove ' + label}
              onClick={() => commitLines(lines.filter(current => current.id !== line.id), 'Removed ' + label + '.')}>
              <X size={15} />
            </button>
          </div>
          {isPartyHarmony && <div className="gear-consumables-harmony-swap" role="group" aria-label="Swap Party Harmony species">
            <span className="note">Species</span>
            {harmonySpecies.map(([targetId, shortLabel]) => {
              const currentSpecies = entry.id === targetId;
              const target = gearConsumableFor(targetId);
              if (!target) return null;
              return <button key={targetId} type="button"
                className={'btn small' + (currentSpecies ? ' active' : '')}
                aria-pressed={currentSpecies}
                onClick={() => { if (!currentSpecies) swapHarmonyInPlace(line, target); }}>
                {shortLabel}
              </button>;
            })}
          </div>}
          <div className="gear-consumables-item-disclosures">
            {!persistent && <details className="gear-consumables-item-edit"
              open={!!openPricing[line.id]}
              onToggle={event => {
                const isOpen = event.currentTarget.open;
                setOpenPricing(current => (current[line.id] === isOpen ? current : { ...current, [line.id]: isOpen }));
              }}>
              <summary>{missingCount ? 'Set uses & price' : `${uses} uses/h · Price`}</summary>
              <div className="gear-consumables-item-body stack">
                <div className="gear-presets-consumable-fields">
                  <label className="field">Duration (seconds)
                    <input type="number" inputMode="numeric" min={1} max={maxConsumableSeconds} value={duration ?? ''}
                      onChange={event => updateLine(line, {
                        seconds: count(event.target.value, maxConsumableSeconds, 1), minutes: undefined,
                      })} />
                  </label>
                  <label className="field">Uses per hour
                    <input ref={el => { usesInputs.current[line.id] = el; }}
                      type="number" inputMode="numeric" min={0} max={MAX_USES} value={line.quantity ?? ''}
                      placeholder={duration ? uses + ' auto' : 'Enter uses'}
                      onChange={event => updateLine(line, { quantity: count(event.target.value, MAX_USES) })} />
                  </label>
                  <label className="field">Silver each
                    <input ref={el => { priceInputs.current[line.id] = el; }}
                      type="number" inputMode="numeric" min={0} max={MAX_UNIT} value={line.unit ?? ''}
                      placeholder={String(savedQuote ?? item?.vendor ?? price ?? 'Price needed')}
                      onChange={event => updateLine(line, { unit: count(event.target.value, MAX_UNIT) })} />
                  </label>
                </div>
                {!!duration && <p className="note">
                  Leave uses blank to prorate over the item’s full duration.
                </p>}
                <div className="gear-presets-consumable-source">
                  {source && <p className="note">{source}</p>}
                  {line.quote && savedQuote === undefined && <p className="note">
                    Saved quote is for {line.quote.region.toUpperCase()}.
                  </p>}
                  {item?.marketId && <div className="row">
                    <span className="note">{prices.pending ? 'Checking ' + market : price === undefined ?
                      'Price unavailable in ' + market : [
                        silver(price) + ' each', market, stale ? 'Stale' : '', formatRelativeTime((prices.at ?? 0) / 1000),
                      ].filter(Boolean).join(' · ')}</span>
                    {price !== undefined && !prices.pending && <button type="button" className="btn small"
                      disabled={line.unit == null && savedQuote === price}
                      onClick={() => updateLine(line, { unit: undefined, quote: { region, unit: price } })}>
                      Use {market} price
                    </button>}
                    {line.quote && <button type="button" className="btn small" onClick={() => updateLine(line, { quote: undefined })}>
                      Clear saved quote
                    </button>}
                  </div>}
                </div>
              </div>
            </details>}
            <details className="gear-consumables-item-edit" open={newCustom === line.id || undefined}>
              <summary>Edit effects{!entry ? ' & name' : ''}</summary>
              <div className="gear-consumables-item-body stack">
                {!entry && <label className="field">Item name
                  <input key={line.name} autoFocus={newCustom === line.id} maxLength={MAX_NAME} defaultValue={line.name}
                    onBlur={event => {
                      const nextName = event.currentTarget.value.trim() || 'Custom item';
                      if (nextName !== line.name) updateLine(line, { name: nextName });
                      else event.currentTarget.value = nextName;
                    }} />
                </label>}
                {entry?.detail && <p className="note">{entry.detail}</p>}
                {!entry && <p className="note">Enter any effects this item adds to the build.</p>}
                <EffectsEditor effects={line.effects} change={effects => updateLine(line, { effects })} />
              </div>
            </details>
          </div>
        </div>;
      })}
    </div>}

    <div className="gear-consumables-catalog stack">
      <div className="gear-consumables-catalog-bar">
        <div className="gear-consumables-search">
          <Search size={14} aria-hidden="true" />
          <input ref={searchInput} type="search" aria-label="Search supplies or effects" value={query}
            placeholder="Search consumables"
            onChange={event => { setQuery(event.target.value); setCatalogLimit(24); setNotice(''); }} />
          {query && <button type="button" className="icon-btn gear-consumables-clear" aria-label="Clear search"
            onClick={() => { setQuery(''); setCatalogLimit(24); searchInput.current?.focus(); }}>
            <X size={13} aria-hidden="true" />
          </button>}
        </div>
        <select aria-label="Consumable category" value={category}
          onChange={event => { setCategory(event.target.value); setCatalogLimit(24); setNotice(''); }}>
          <option value="">All categories</option>
          {gearConsumableGroups.map(groupName => <option key={groupName} value={groupName}>{groupName}</option>)}
        </select>
        <button type="button" className="btn small" disabled={suppliesFull || (!preset && presetFull)}
          onClick={addCustomItem}>
          <Plus size={13} aria-hidden="true" /> Custom
        </button>
      </div>
      <div className="between">
        <span className="note">{catalogMatches.length} matching supplies</span>
        {suppliesFull && <span className="note">Remove a supply to add non-replacing items.</span>}
      </div>
      {catalogMatches.length ? <div className="gear-consumables-catalog-list" role="region" aria-label="Consumables catalog">
        {catalogMatches.slice(0, catalogLimit).map(item => {
          const replaced = lines.filter(line => {
            const current = gearConsumableFor(line.catalog ?? '');
            return current && gearConsumableConflicts(current, item);
          });
          const isCurrent = replaced.some(line => line.catalog === item.id);
          const blocked = (suppliesFull && !replaced.length) || (!preset && presetFull);
          const effectLine = consumableEffectText(item.effects).join(' · ');
          const replaceNames = !isCurrent && replaced.length ? replaced.map(line => line.name).join(', ') : '';
          return <div key={item.id} className={'gear-consumables-row' + (isCurrent ? ' gear-consumables-row-equipped' : '')}>
            <ConsumableArt catalogId={item.id} size={26} />
            <div className="gear-consumables-row-body">
              <div className="gear-consumables-row-head">
                <strong>{item.name}</strong>
                <span className="note">{item.group} · {formatDuration(item.seconds)}</span>
              </div>
              {effectLine && <div className="gear-consumables-row-effects">{effectLine}</div>}
              {replaceNames && <div className="note gold">Replaces {replaceNames}</div>}
            </div>
            <button type="button" className={'btn small' + (isCurrent ? ' active' : '')}
              disabled={blocked && !isCurrent}
              aria-disabled={isCurrent || undefined}
              title={replaceNames ? 'Replaces ' + replaceNames : undefined}
              onClick={() => { if (!isCurrent && !blocked) addCatalogItem(item); }}>
              {isCurrent ? 'Active' : replaceNames ? 'Swap' : 'Add'}
            </button>
          </div>;
        })}
        {catalogMatches.length > catalogLimit && <div className="gear-consumables-more">
          <button type="button" className="btn small" onClick={() => setCatalogLimit(n => n + 24)}>
            Show more ({Math.min(catalogLimit, catalogMatches.length)} of {catalogMatches.length})
          </button>
        </div>}
      </div> : <p className="note">No supplies match the current search and category.</p>}
    </div>

    {manage && <section className="gear-consumables-manage stack" aria-label="Manage consumable presets">
      <div className="between">
        <h3>Manage presets</h3>
        <span className="note">{group.list.length}/{presetLimit} saved</span>
      </div>
      <form className="gear-presets-controls" onSubmit={useName}>
        <label className="field">Preset name
          <input value={name} onChange={event => setName(event.target.value)} maxLength={presetNameLimit} required />
        </label>
        <button className="btn small" disabled={!preset && presetFull}>{preset ? 'Rename' : 'Create'}</button>
        {preset && <>
          <button type="button" className="btn small" disabled={presetFull} onClick={() => {
            const copy = { ...copyPreset('consumables', preset, region), name: unique(preset.name + ' copy') };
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
        <button type="button" className="btn small" disabled={!buildSource || presetFull} onClick={() => {
          if (!buildSource) return;
          const copy = { ...copyPreset('consumables', buildSource.preset, region), name: unique(buildSource.preset.name) };
          create(copy);
          setName(copy.name);
          setImportId('');
          setNotice('Copied "' + copy.name + '" from saved build.');
        }}>Copy preset</button>
      </div>}
      <PresetTransfer kind="consumables" preset={preset} region={region} full={presetFull} create={imported => {
        const nextName = unique(imported.name);
        create({ ...imported, name: nextName });
        setName(nextName);
        return nextName;
      }} />
      {preset && group.list.length > 1 && <PresetComparison kind="consumables" active={preset}
        candidates={group.list.filter(item => item.id !== preset.id)} context={context} />}
      {error && <p role="status" className="negative">{error}</p>}
    </section>}
  </section>;
}
