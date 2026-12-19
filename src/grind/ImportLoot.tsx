import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import type { RegionCode } from '../../shared/types';
import { Modal } from '../components/Controls';
import { grindDuration as duration } from './grindDuration';
import { readLootFile, vendorItems, type LootFile } from './lootImport';
import { fresh, MAX_SILVER, profit, unpriced, zoneId, type Draft, type Profile, type Loot } from './model';
import { SPOTS } from './spots';
import { allDrops, lootNames } from './rates';
import { unitProceeds } from './quotes';
import { LootIcon } from './LootIcon';
import { useLootQuotes } from './Suggestions';

type Props = {
  region: RegionCode;
  profile: Profile;
  replace: (draft: Draft) => boolean;
  protectedDraft: boolean;
};

const itemIds = new Map(Object.entries(lootNames).map(([id, name]) => [name, Number(id)]));

function Review({ file, profile, protectedDraft, replace, close }: Props & { file: LootFile; close: () => void }) {
  const spot = SPOTS.find(s => s.id === file.spotId)!;
  const items = file.drops.map(d => ({ ...d, id: d.id ?? itemIds.get(d.item) }));
  const local = new Map(allDrops(spot.id).filter(d => !d.sid && !d.market).map(d => [d.id, d.vendor]));
  const ids = items.flatMap(d => d.id && !local.has(d.id) ? [d.id] : []).join(',');
  const { quotes, bonus, status } = useLootQuotes(file.region, ids);
  const draft: Draft = {
    ...fresh(spot), banked: file.durationMs, trash: file.trash,
    drops: items.map(d => {
      const net = d.id && (local.has(d.id) ? local.get(d.id) : unitProceeds(quotes?.prices.get(d.id), bonus));
      return { ...d, unitNet: net && net * d.quantity <= MAX_SILVER ? net : 0 };
    }),
  };
  const [original] = useState(() => JSON.stringify(profile.draft));
  const [conflict, setConflict] = useState(false);
  const changed = conflict || original !== JSON.stringify(profile.draft);
  const sameLoot = (loot: Loot) => loot.trash === draft.trash && loot.drops.length === draft.drops.length &&
    draft.drops.every(d => loot.drops.some(other => d.item === other.item && d.quantity === other.quantity));
  const duplicate = profile.draft.spotId === spot.id && profile.draft.banked === draft.banked && sameLoot(profile.draft);
  const saved = profile.history.some(s => zoneId(s) === spot.id && s.durationMs === draft.banked && sameLoot(s));
  const loading = !!ids && quotes === undefined;
  return <>
    <div>
      <strong>{spot.name} / {file.region.toUpperCase()}</strong>
      <p>{duration(file.durationMs)} / {file.trash.toLocaleString()} x {vendorItems[spot.id] || 'trash'} at {spot.price ? spot.price.toLocaleString() + ' silver' : 'unknown price'}</p>
    </div>
    {status}
    <div className="grind-import-list">
      {draft.drops.map(d => <div key={d.item}>
        {d.id && <LootIcon id={d.id}/>}
        <span>{d.quantity.toLocaleString()} x {d.item}</span>
        <small>{d.unitNet ? d.unitNet.toLocaleString() + ' net each' : d.id && loading ? 'Checking...' : 'Unpriced'}</small>
      </div>)}
    </div>
    <div>
      <strong>{profit(draft).toLocaleString()} loot before supplies</strong>
      {unpriced(draft) && !loading && <p className="gold">Unpriced loot excluded. Add net prices in the draft.</p>}
      <p className="note">Choose supplies in the draft before saving to history.</p>
    </div>
    {changed ? <p role="alert">Your draft changed. Close this review and open the file again.</p> :
      duplicate ? <p role="status">These counts and duration are already in your draft.</p> :
      <div className="gold">
        {saved && <p>A session with these counts and duration already appears in history.</p>}
        {protectedDraft && <p>This replaces your current draft, including supplies, notes, other expenses and edited prices.</p>}
      </div>}
    <div className="row">
      <button className="btn" onClick={close}>Cancel</button>
      {!changed && !duplicate && <button className="btn primary" disabled={loading} onClick={() => {
        if (replace(draft)) close();
        else setConflict(true);
      }}>{protectedDraft ? 'Replace draft' : 'Use as draft'}</button>}
    </div>
  </>;
}

export function ImportLoot(props: Props) {
  const input = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const [review, setReview] = useState<{ file?: LootFile; error?: string }>();
  async function load(file: File) {
    const id = ++sequence.current;
    setReview({});
    try {
      const validated = await readLootFile(file, props.region);
      if (sequence.current === id) setReview({ file: validated });
    } catch (error) {
      if (sequence.current === id) setReview({ error: error instanceof Error ? error.message : 'Cannot read this file.' });
    }
  }
  function close() {
    sequence.current++;
    setReview(undefined);
  }
  return <>
    <input hidden ref={input} type="file" accept=".json,application/json" aria-label="Companion loot JSON" onChange={event => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) void load(file);
    }}/>
    <button className="btn small ghost" onClick={() => input.current?.click()}><Upload size={15}/>Import loot</button>
    {review && <Modal title="Review loot" close={close} className="grind-import">
      {review.file ? <Review {...props} file={review.file} close={close}/> : <>
        {review.error ? <p role="alert">{review.error}</p> : <p role="status">Reading file...</p>}
        <button className="btn" onClick={close}>Cancel</button>
      </>}
    </Modal>}
  </>;
}
