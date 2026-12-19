import { useState } from 'react';
import { UsersRound } from 'lucide-react';
import { Modal } from '../components/Controls';
import { validObservation, validPoolAmount, type Observation } from '../../shared/pool';
import type { RegionCode } from '../../shared/types';
import type { Session } from './model';
import { measurement, publish, receipts, startReceipt, type Receipt } from './poolClient';
import { SPOTS } from './spots';
import { lootNames } from './rates';
import { grindDuration } from './grindDuration';
import { LootIcon } from './LootIcon';

const messages = {
  storage: 'Could not save your removal key. Nothing was sent.',
  invalid: 'This measurement cannot be shared. Your run stays local.',
  duplicate: 'A matching sample is already in the pool. Your run stays local.',
  unconfirmed: 'No confirmation. Use the same sample to retry or withdraw it. Your local run is safe.',
  withdrawing: 'Withdrawal unconfirmed. Try withdrawing again when connected. Your local run is safe.',
  removed: 'Withdrawn. Your local run is unchanged.',
  sent: 'One sample shared. You can withdraw it here.',
};

function Preview({ sample }: { sample: Observation }) {
  const spot = SPOTS.find(s => s.id === sample.spot);
  return <div className="pool-preview">
    <strong>{spot?.name} / {sample.region.toUpperCase()} / {grindDuration(sample.minutes * 60_000)}</strong>
    <p>{sample.trash.toLocaleString()} trash / +{sample.rate}% rate / +{sample.amount}% amount</p>
    <p className="note">Rules {sample.rules} / {sample.spot} / whole minutes</p>
    {sample.items.map(([id, n]) => <div key={id}><LootIcon id={id} size={24}/>
      <span>{lootNames[id]} <small>#{id}</small></span><b>{n.toLocaleString()}</b></div>)}
  </div>;
}

export function Sharing({ region, run }: { region: RegionCode; run?: Session }) {
  const [open, show] = useState(false);
  const [zero, confirmZero] = useState(false);
  const [saved, update] = useState(() => receipts(region));
  const [busy, setBusy] = useState(false);
  const [message, notify] = useState('');
  const [finished, mark] = useState<Session>();
  const result = run && run !== finished ? measurement(run, region, zero) : undefined;
  const valid = result && validObservation(result.sample);
  async function send(entry: Receipt, remove = false, initial = false) {
    if (busy) return;
    setBusy(true);
    notify('');
    const outcome = await publish(entry, remove);
    if (initial && run && (outcome === 'sent' || outcome === 'unconfirmed')) mark(run);
    update(receipts(region));
    notify(remove && outcome === 'unconfirmed'
      ? messages.withdrawing
      : messages[outcome]);
    setBusy(false);
  }
  if (!result && !saved.length && !open) return null;
  return <div className="pool-share">
    <button className="btn small ghost" onClick={() => {
      notify(''); confirmZero(false); update(receipts(region)); show(true);
    }}><UsersRound size={15}/>{result ? 'Review anonymous sample' : 'Manage shared samples (' + saved.length + ')'}</button>
    {result && <span className="note">Optional / local by default</span>}
    {open && <Modal title="Community estimates" close={() => { if (!busy) show(false); }}>
      <p>Every share is optional. Only groups of five runs in the same region and zone contribute to estimates. These counts represent runs, which can come from the same person.</p>
      {result && <>
        <h3>Measurements to send</h3>
        <Preview sample={result.sample}/>
        <p className="note">Only the numbers and game codes shown above and a random removal key are sent. No notes, prices, build, account, date, enhanced or custom items. No past or future runs.</p>
        {!!result.unseen.length && <label className="pool-zero">
          <input type="checkbox" checked={zero} disabled={busy} onChange={e => confirmZero(e.target.checked)}/>
          I counted all {result.unseen.length} other base drops and got zero of each
        </label>}
        {!run?.buffs && <p className="gold note">No drop buffs recorded. Check the rates above before sharing.</p>}
        <p className="note">A private key stays in this browser, outside backups. Withdraw before clearing site data. Removing a local run does not withdraw it. Older groups retire as new runs arrive.</p>
        {!validPoolAmount(result.sample.amount) ?
          <p className="gold note">+{result.sample.amount}% amount is outside the community pool's supported buff combinations. This run stays local.</p>
          : valid ? <button className="btn primary" disabled={busy}
          onClick={() => send(startReceipt(result.sample), false, true)}>Share this one sample</button>
          : <p className="gold note">Outside the pool limits. Use a standard zone, 5 minutes to 6 hours and positive, realistic trash counts. Your local run is unchanged.</p>}
      </>}
      <p role="status">{busy ? 'Waiting for confirmation...' : message}</p>
      <p className="note">Withdrawal removes the sample from active data. Cloudflare may retain recovery history for up to 30 days.</p>
      {!!saved.length && <h3>On this browser / {region.toUpperCase()}</h3>}
      {saved.map((r, i) => <details className="grind-options" key={r.key}>
        <summary>{r.sample ? <>
          {SPOTS.find(s => s.id === r.sample?.spot)?.name ?? r.sample.spot} / {r.sample.trash.toLocaleString()} trash
          </> : 'Older sample ' + (i + 1) + ' / withdrawal only'}
          {r.withdrawing ? ' / Withdrawal unconfirmed' : r.pending && ' / Unconfirmed'}</summary>
        {r.sample && <Preview sample={r.sample}/>}
        <div className="row">
          {r.pending && validObservation(r.sample) && <button className="btn small" disabled={busy} onClick={() => send(r)}>Retry this sample</button>}
          <button className="btn small" disabled={busy} onClick={() => send(r, true)}>Withdraw</button>
        </div>
      </details>)}
      <button className="btn" disabled={busy} onClick={() => show(false)}>Close</button>
    </Modal>}
  </div>;
}
