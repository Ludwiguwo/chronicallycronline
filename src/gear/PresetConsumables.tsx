import { useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import { itemFor } from '../grind/catalog';
import { MAX_NAME, MAX_SUPPLIES, MAX_UNIT, MAX_USES } from '../grind/supplies';
import { formatRelativeTime } from '../lib/format';
import {
  gearConsumableCatalog, gearConsumableConflicts, gearConsumableFor, gearConsumableGroups, gearConsumableStatName,
} from './gearConsumables';
import {
  isPersistentConsumable, maxConsumableSeconds, presetDurationSeconds, presetLineCost, presetQuantity,
  statName, validPresetAmount, validPresetStat, type PresetLine,
} from './presets';
import { usePrices } from './prices';
import type { Effects } from './workspace';

const commonStats = ['all', 'monster', 'dr', 'monsterDr', 'accuracy', 'evasion', 'hp', 'human',
  'demihuman', 'kamasylvia', 'edania', 'specialDamage', 'critDamage', 'backDamage', 'downDamage'];
const effectName = (key: string) => gearConsumableStatName(key) ?? statName(key);
const words = (value: string) => value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’]/g, '')
  .split(/[^a-z0-9]+/).filter(Boolean);
const searchable = gearConsumableCatalog.map(item => {
  const keys = Object.keys(item.effects);
  return { item, terms: words([item.name, item.group, ...keys, ...keys.map(effectName), ...keys.map(statName)].join(' ')) };
});

function linkedSupply(line: PresetLine) {
  const key = gearConsumableFor(line.catalog ?? '')?.grindKey;
  return key ? itemFor(key) : undefined;
}

const silver = (value: number | bigint) => value.toLocaleString() + ' silver';

function usesLabel(quantity: number, automatic: boolean) {
  if (!automatic) return quantity.toLocaleString();
  const rounded = Number(quantity.toPrecision(4));
  const formatted = rounded.toLocaleString(undefined, { maximumSignificantDigits: 4 });
  return rounded === quantity ? formatted : '≈' + formatted;
}
const maxEffect = 100_000;

function count(value: string, max: number, min = 0) {
  return value === '' ? undefined : Math.max(min, Math.min(max, Math.trunc(Number(value))));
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
            const amount = event.currentTarget.valueAsNumber;
            if (validPresetAmount(amount)) change({ ...effects, [name]: amount });
            else event.currentTarget.value = String(value ?? '');
          }}/>
      </label>
      <button type="button" className="icon-btn" aria-label={'Remove ' + effectName(name)} onClick={() => {
        const updated = { ...effects };
        delete updated[name];
        change(updated);
      }}><X size={15}/></button>
    </div>)}
    <div className="gear-presets-consumable-fields">
      <label className="field">Effect
        <select value={stat} onChange={event => setStat(event.target.value)}>
          <option value="">Choose an effect</option>
          {commonStats.map(key => <option key={key} value={key}
            disabled={Object.hasOwn(effects, key)}>{effectName(key)}</option>)}
          <option value="custom">Other stat</option>
        </select>
      </label>
      {stat === 'custom' && <label className="field">Stat key
        <input value={custom} maxLength={48} pattern="[a-zA-Z][a-zA-Z0-9_\-]{0,47}"
          autoCapitalize="none" spellCheck={false} onChange={event => setCustom(event.target.value)}/>
      </label>}
      <label className="field">Amount
        <input type="number" step="any" min={-maxEffect} max={maxEffect} value={amount}
          onChange={event => setAmount(event.target.value)}/>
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

export default function PresetConsumables({ lines, change, region }: {
  lines: PresetLine[]; change: (lines: PresetLine[]) => void; region: RegionCode;
}) {
  const [query, setQuery] = useState('');
  const [choice, setChoice] = useState('');
  const [group, setGroup] = useState('');
  const [newCustom, setNewCustom] = useState<string>();
  const [notice, setNotice] = useState('');
  const selectionHelp = useId();
  const terms = words(query);
  const items = searchable.filter(({ item, terms: keys }) => (!group || item.group === group) &&
    terms.every(term => keys.some(key => key.startsWith(term)))).map(({ item }) => item);
  const selected = items.find(item => item.id === choice);
  const replaced = selected ? lines.filter(line => {
    const current = gearConsumableFor(line.catalog ?? '');
    return current && gearConsumableConflicts(current, selected);
  }) : [];
  const existing = replaced.some(line => line.catalog === selected?.id);
  const full = lines.length >= MAX_SUPPLIES;
  const ids = lines.flatMap(line => {
    const id = linkedSupply(line)?.marketId;
    return id ? [id] : [];
  });
  const prices = usePrices(region, ids);
  const market = region.toUpperCase() + ' market';
  const entries = lines.map(line => {
    const price = quoteFor(line, prices);
    return { line, price, ...estimate(line, region, price) };
  });
  const total = entries.reduce((sum, entry) => sum + BigInt(entry.cost ?? 0), 0n);
  const partial = entries.some(entry => entry.cost === null);
  const estimated = entries.some(entry => entry.estimated);

  function update(line: PresetLine, changes: Partial<PresetLine>) {
    change(lines.map(current => current.id === line.id ? { ...current, ...changes } : current));
  }

  return <section className="gear-presets-consumables stack" aria-label="Consumables">
    <div className="gear-presets-consumable-picker">
      <label className="field">Search by supply or effect
        <input type="search" value={query} onChange={event => {
          setQuery(event.target.value);
          setChoice('');
          setNotice('');
        }}/>
      </label>
      <label className="field">Category
        <select value={group} onChange={event => {
          setGroup(event.target.value);
          setChoice('');
          setNotice('');
        }}>
          <option value="">All categories</option>
          {gearConsumableGroups.map(group => <option key={group} value={group}>{group}</option>)}
        </select>
      </label>
      <label className="field">Supply
        <select value={selected?.id ?? ''} aria-describedby={selectionHelp}
          onChange={event => { setChoice(event.target.value); setNotice(''); }}>
          <option value="">{items.length ? 'Choose a supply' : 'No matching supplies'}</option>
          {gearConsumableGroups.map(group => {
            const groupItems = items.filter(item => item.group === group);
            return groupItems.length > 0 && <optgroup key={group} label={group}>
              {groupItems.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </optgroup>;
          })}
        </select>
      </label>
      <div className="row">
        <button type="button" className="btn small" disabled={!selected || existing || (full && !replaced.length)}
          aria-describedby={selectionHelp} onClick={() => {
            if (!selected) return;
            const supply = itemFor(selected.grindKey ?? '');
            change([...lines.filter(line => !replaced.includes(line)), {
              id: crypto.randomUUID(), catalog: selected.id, name: selected.name, effects: { ...selected.effects },
              seconds: selected.seconds, quantity: supply?.vendor === 0 ? 0 : undefined,
            }]);
            setNotice('Added ' + selected.name + '.');
            setChoice('');
            setQuery('');
          }}><Plus size={15}/>{replaced.length && !existing ? 'Replace and add' : 'Add supply'}</button>
        <button type="button" className="btn small" disabled={full} onClick={() => {
          const id = crypto.randomUUID();
          change([...lines, { id, name: 'Custom item', effects: {} }]);
          setNewCustom(id);
        }}>Add custom item</button>
      </div>
    </div>
    <p id={selectionHelp} className="note" role="status">{existing ? 'This supply is already selected.' :
      replaced.length ? 'Replaces ' + replaced.map(line => line.name).join(', ') + '.' :
      full ? 'Remove a supply before adding more.' : notice}</p>
    {!!lines.length && <div className="between">
      <strong role="status">{partial ? 'Partial · ' : ''}{estimated ? 'Estimated · ' : ''}{silver(total)}/h</strong>
      {!!ids.length && <button type="button" className="btn small" disabled={prices.pending} onClick={prices.retry}>
        {prices.pending ? 'Checking prices…' : 'Refresh prices'}
      </button>}
    </div>}
    <div className="gear-presets-consumable-list">
      {entries.map(({ line, cost, estimated, price }) => {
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
        return <div className="gear-presets-consumable" key={line.id}>
          <div className="gear-presets-consumable-head">
            <strong>{label}</strong>
            <span className="gear-presets-consumable-price">
              {persistent ? 'Persistent' : cost === null ? (missingCount ? 'Uses needed' : 'Price needed') : (estimated ? 'Est. ' : '') + silver(cost) + '/h'}
            </span>
            <button type="button" className="icon-btn" aria-label={'Remove ' + label}
              onClick={() => change(lines.filter(current => current.id !== line.id))}><X size={16}/></button>
          </div>
          <details open={newCustom === line.id || undefined}>
            <summary>{persistent ? 'Edit effects' : missingCount ? 'Set uses and effects' : uses + ' uses/h · Edit'}</summary>
            {!entry && <label className="field">Item name
              <input key={line.name} autoFocus={newCustom === line.id} maxLength={MAX_NAME} defaultValue={line.name}
                onBlur={event => {
                  const name = event.currentTarget.value.trim() || 'Custom item';
                  if (name !== line.name) update(line, { name });
                  else event.currentTarget.value = name;
                }}/>
            </label>}
            {!persistent && <div className="gear-presets-consumable-fields">
              <label className="field">Duration (seconds)
                <input type="number" inputMode="numeric" min={1} max={maxConsumableSeconds} value={duration ?? ''}
                  onChange={event => update(line, {
                    seconds: count(event.target.value, maxConsumableSeconds, 1), minutes: undefined,
                  })}/>
              </label>
              <label className="field">Uses per hour
                <input type="number" inputMode="numeric" min={0} max={MAX_USES} value={line.quantity ?? ''}
                  placeholder={duration ? uses + ' auto' : 'Enter uses'}
                  onChange={event => update(line, { quantity: count(event.target.value, MAX_USES) })}/>
              </label>
              <label className="field">Silver each
                <input type="number" inputMode="numeric" min={0} max={MAX_UNIT} value={line.unit ?? ''}
                  placeholder={String(savedQuote ?? item?.vendor ?? price ?? 'Price needed')}
                  onChange={event => update(line, { unit: count(event.target.value, MAX_UNIT) })}/>
              </label>
            </div>}
            {!persistent && !!duration && <p className="note">
              Leave uses blank to prorate over the item’s full duration.
            </p>}
            <div className="gear-presets-consumable-source">
              {!persistent && source && <p className="note">{source}</p>}
              {!persistent && line.quote && savedQuote === undefined && <p className="note">
                Saved quote is for {line.quote.region.toUpperCase()}.
              </p>}
              {!persistent && item?.marketId && <div className="row">
                <span className="note">{prices.pending ? 'Checking ' + market : price === undefined ?
                  'Price unavailable in ' + market : [
                    silver(price) + ' each', market, stale ? 'Stale' : '', formatRelativeTime((prices.at ?? 0) / 1000),
                  ].filter(Boolean).join(' · ')}</span>
                {price !== undefined && !prices.pending && <button type="button" className="btn small"
                  disabled={line.unit == null && savedQuote === price}
                  onClick={() => update(line, { unit: undefined, quote: { region, unit: price } })}>
                  Use {market} price
                </button>}
                {line.quote && <button type="button" className="btn small" onClick={() => update(line, { quote: undefined })}>
                  Clear saved quote
                </button>}
              </div>}
              {entry?.detail && <p className="note">{entry.detail}</p>}
              {entry?.source && <p className="note">{/^https?:\/\//i.test(entry.source) ?
                <a href={entry.source} target="_blank" rel="noreferrer">Effect source</a> : entry.source}</p>}
              {!entry?.source && <p className="note">Enter any effects this item adds to the build.</p>}
            </div>
            <EffectsEditor effects={line.effects} change={effects => update(line, { effects })}/>
          </details>
        </div>;
      })}
    </div>
  </section>;
}
