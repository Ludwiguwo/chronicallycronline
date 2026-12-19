import { useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { Modal } from '../components/Controls';
import { equipment, gearClasses, type Equipment } from '../gear/catalog';
import { EquipmentIcon } from '../gear/EquipmentIcon';
import { equipmentSearch, searchText } from '../gear/search';
import { slots } from '../gear/model';
import type { Selection } from './target';
import type { Target } from './validation';

const common = [747201, 12140, 930601, 11731, 11733, 715001, 719898, 11653, 695113, 705511];
const categories = [...new Set(equipment.map(item => item.slots[0]))].sort((a, b) => a - b);
const slotLabel = (index: number) => slots[index].label.replace(/ 1$/, '');
const entries = equipment.map(item => {
  const name = [item.name, item.variant, item.id, slotLabel(item.slots[0]), ...item.classes].join(' ');
  const preferred = common.indexOf(item.id);
  return { item, text: searchText(name), rank: preferred >= 0 ? preferred : common.length +
    (!item.tiers[1] ? 4 : item.reform ? 3 : item.tiers.length === 11 ? 1 : 2) };
}).sort((a, b) => a.rank - b.rank);
const title = (item: Equipment) => item.name + (item.variant ? ' (' + item.variant + ')' : '');

export function EquipmentPicker({ selection, pick }: { selection: Selection; pick: (plan: Target) => void }) {
  const { item, tier, previous } = selection;
  const [open, show] = useState(false);
  const [query, search] = useState('');
  const [slot, filter] = useState('');
  const [role, choose] = useState('');
  const [limit, more] = useState(24);
  const searchFor = equipmentSearch(query);
  const found = open ? entries.filter(({ item, text }) =>
    (!slot || item.slots[0] === Number(slot)) &&
    (!role || !item.classes.length || item.classes.includes(role)) &&
    searchFor.matches(item, text)) : [];
  // An exact slot word ("ring") should outrank an embedded match ("earring").
  const matches = searchFor.words.includes('ring') ? found.sort((a, b) =>
    Number(b.item.slots[0] === 9) - Number(a.item.slots[0] === 9)) : found;

  function select(next: Equipment) {
    const requested = searchFor.requested(next);
    const level = requested ?? next.tiers.find(t => t.label === tier.label && t.level) ?? next.tiers.at(-1)!;
    show(false);
    if (item !== next || tier !== level) pick({ equipment: next.id, level: level.level });
  }

  return <>
    <div className="enh-object">
      <button className="enh-item" aria-haspopup="dialog"
        aria-label={['Choose equipment,', title(item), slotLabel(item.slots[0]), item.classes.join(' / ')].join(' ')}
        onClick={() => show(true)}>
        <EquipmentIcon eager id={item.id} size={44}/>
        <span><strong>{title(item)}</strong>{' '}
          <span className="note">{slotLabel(item.slots[0])} {item.classes.join(' / ')}</span>
        </span>
        <ChevronDown size={16}/>
      </button>
      {item.tiers.length > 1 && <label className="field">{previous?.label ?? 'Base'} to
        <select aria-label="Target level" value={tier.level}
          onChange={e => pick({ equipment: item.id, level: Number(e.target.value) })}>
          {item.tiers.map(t => <option key={t.level} value={t.level}>{t.label}</option>)}
        </select>
      </label>}
    </div>
    {open && <Modal title="Choose equipment" close={() => show(false)} className="enh-finder">
      <div className="search-field">
        <Search size={16}/>
        <input type="search" aria-label="Find equipment" placeholder="Item, class or tier"
          value={query} onChange={e => { search(e.target.value); more(24); }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Escape') { e.preventDefault(); show(false); }
            if (e.key === 'Enter' && matches.length) { e.preventDefault(); select(matches[0].item); }
          }}/>
      </div>
      <div className="fields">
        <select aria-label="Filter slot" value={slot} onChange={e => { filter(e.target.value); more(24); }}>
          <option value="">All slots</option>
          {categories.map(n => <option key={n} value={n}>{slotLabel(n)}</option>)}
        </select>
        <select aria-label="Filter class" value={role} onChange={e => { choose(e.target.value); more(24); }}>
          <option value="">All classes</option>
          {gearClasses.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="between">
        <p className="note" role="status">{matches.length ? matches.length.toLocaleString('en-US') + ' items' : 'No matches'}</p>
        <button className="text-link" onClick={() => { search(''); filter(''); choose(''); more(24); }}>Clear filters</button>
      </div>
      <div className="enh-matches" key={query + ':' + slot + ':' + role}>
        {matches.slice(0, limit).map(({ item: next }) =>
          <button key={next.id} className="enh-item" aria-pressed={next === item} onClick={() => select(next)}>
            <EquipmentIcon id={next.id} size={36}/>
            <span><strong>{title(next)}</strong>{' '}<span className="note">
              {slotLabel(next.slots[0])} {next.classes.join(' / ')} / {searchFor.requested(next)?.label ?? (next.tiers.length > 1
                ? 'Up to ' + next.tiers.at(-1)!.label : 'Fixed')}
            </span></span>
            {next === item && <Check size={18}/>}
          </button>)}
        {limit < matches.length && <button className="btn" onClick={() => more(limit + 48)}>Show more items</button>}
      </div>
    </Modal>}
  </>;
}
