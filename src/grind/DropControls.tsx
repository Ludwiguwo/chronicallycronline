import { useImperativeHandle, useState, type RefObject } from 'react';
import { ChevronRight, SlidersHorizontal } from 'lucide-react';
import { Modal } from '../components/Controls';
import { ballEnds, dellusEnds, dropBonus, dropDefaults, regionalDefaults, type DropSetup } from './dropBuffs';
import { BuffEffects } from './BuffEffects';
import type { BuffPreview } from './buffPreview';
import { MAX_SUPPLIES } from './supplies';
import type { Supply } from './supplyTypes';
import './drop-controls.css';

type Props = {
  region: string;
  setup: DropSetup;
  set: (setup: DropSetup) => void;
  zone?: string;
  edania?: boolean;
  supplies?: Supply[];
  historical?: boolean;
  preview?: BuffPreview;
  openRef?: RefObject<(() => void) | null>;
};

const ecology = [0, 5, 7, 10, 12, 14, 16, 18, 20, 23, 25, 27, 30];
const knowledge = [0, 501, 1001, 1501, 2001, 3001, 4001, 5001, 6001, 7001, 8001, 9001, 10001];
const amountItems = ['None', 'Golden Agris +100%', 'Old Moon +100% both',
  ...[50, 60, 70, 80, 85, 90, 100].map(n => 'Golden Pig +' + n + '%')];
const quickPicks: Partial<Record<keyof DropSetup, [number, string, string][]>> = {
  blessing: [[1, 'Golden Agris', 'golden-agris'], [2, 'Old Moon', 'blessing-old-moon']],
  rateScroll: [[1, 'Supreme', 'supreme-old-moon'], [2, 'J’s', 'special-scroll'], [4, 'Fortune', 'old-moon-fortune']],
};

function Gauge({ value, set, title, labels, options }: {
  value: number; set: (n: number) => void; title: string; labels: string[]; options: number[];
}) {
  return <div className="drop-gauge" role="group" aria-label={title}>
    <span>{title === 'Agris' ? <i className="agris-art" aria-hidden/> :
      <img width="23" height="22" alt="" src="/bdo/supplies/collection.png"/>}{title}</span>
    {options.map((n, i) => <button key={n} type="button" aria-pressed={value === n}
      aria-label={title + ' ' + labels[i]} onClick={() => set(n)}>{labels[i]}</button>)}
  </div>;
}

export function DropControls({ region, setup: s, set, zone, edania = false, supplies, historical, preview, openRef }: Props) {
  const [opening, show] = useState<DropSetup>();
  const open = () => show(s);
  useImperativeHandle(openRef, () => open);
  const close = () => show(undefined);
  const x = dropBonus(s, edania, supplies);
  const overflow = x.capped + x.beyondCap;
  const patch = (change: Partial<DropSetup>) => set({ ...s, ...change });
  const icon = (file: string) => <img className="drop-item-art" src={'/bdo/supplies/' + file + '.png'}
    alt="" width="26" height="26" onError={event => { event.currentTarget.hidden = true; }}/>;
  const choose = (key: keyof DropSetup, title: string, names: string[], values = names.map((_, i) => i)) => {
    const picks = quickPicks[key];
    const field = <label className="field">{title}
      <select value={Number(s[key] ?? 0)} onChange={event => patch({ [key]: Number(event.target.value) })}>
        {names.map((label, i) => <option key={i} value={values[i]}>{label}</option>)}
      </select>
    </label>;
    if (!picks) return field;
    return <div className="drop-shortcuts">
      {field}
      <div className="drop-picks" role="group" aria-label={title + ' shortcuts'}>
        {picks.map(([i, label, file]) => {
          const active = s[key] === values[i];
          return <button key={file} type="button" className={'btn small' + (active ? ' active' : '')}
            aria-pressed={active} aria-label={names[i]} title={names[i]} onClick={() => patch({ [key]: active ? 0 : values[i] })}>
            {icon(file)}{label}
          </button>;
        })}
      </div>
    </div>;
  };
  const check = (key: keyof DropSetup, title: string) => <label className="drop-check">
    <input type="checkbox" checked={!!s[key]} onChange={event => patch({ [key]: event.target.checked })}/>
    {key === 'kama' && icon('17081')}{key === 'girin' && icon('15736')}{title}
  </label>;
  const level = (key: keyof DropSetup, title: string, max: number, label = title) =>
    <label className="field">{label}<input aria-label={title} inputMode="numeric" type="number" min={0} max={max}
      onFocus={e => e.currentTarget.select()} value={Number(s[key]) || ''} placeholder="0"
      onChange={event => patch({ [key]: Math.min(max, Math.max(0, Math.trunc(Number(event.target.value)))) })}/>
    </label>;
  const gauges = <>
    <Gauge title="Loot scroll" value={s.scroll} set={scroll => patch({ scroll })}
      options={[0, 1, 2]} labels={['Off', 'Blue I', 'Gold II']}/>
    <Gauge title="Agris" value={s.fever} set={fever => patch({ fever })}
      options={[0, 100, 150]} labels={['Off', '+100', '+150']}/>
  </>;
  const limited = regionalDefaults(region);
  const now = Date.now();
  return <div className="drop-controls">
    <div className="drop-gauges">{gauges}</div>
    <button className="drop-open" type="button" onClick={open} aria-haspopup="dialog">
      <SlidersHorizontal size={15}/><span className="drop-full-title">Drop buffs</span>
      <span className="drop-compact-title">Agris &amp; buffs</span>
      <strong>+{x.rate}% rate</strong><strong>+{x.amount}% amount</strong><ChevronRight size={15}/>
    </button>
    {!!overflow && <p className="gold note">+{overflow}% over the rate caps</p>}
    {opening && <Modal title="Drop buffs" className="drop-config" close={close}>
      <div className="drop-summary" role="status" aria-atomic="true">
        <span>Drop rate <strong>+{x.rate}%</strong></span>
        <span>Trash amount <strong>+{x.amount}%</strong></span>
        <small>Regular {x.regular}/300% + {x.extra}% extra (cap 500%)</small>
        {!!overflow && <small className="gold">Ignored {[x.capped && x.capped + '% regular',
          x.beyondCap && x.beyondCap + '% total'].filter(Boolean).join(' and ')}</small>}
      </div>
      <div className="drop-workspace">
        <div className="drop-options">
          <div className="drop-column">
            <section>
              <h3>Scroll &amp; trash amount</h3>
              <div className="drop-gauges">{gauges}</div>
              <p className="note">Both scrolls give +100% rate. Blue adds 50% trash, gold adds 100%. Agris affects eligible trash only. Use +150 with the journal bonus.</p>
              {choose('blessing', 'Amount buff', amountItems)}
            </section>
            <section>
              <h3>Area &amp; exceptions <small>+{x.extra}% extra rate</small></h3>
              <div className="drop-fields">
                {choose('conquest', 'Conquest bonus', ['None', '+20%', '+30%', '+50%'], [0, 20, 30, 50])}
                {zone && level('node', 'Node level (0-20)', 20)}
              </div>
              <p className="note">{zone ? <>Node +{s.node * .5}% at {zone} only. Use 0 if inactive.</> :
                'Open a zone to include its node or area buff.'}</p>
              <div className="drop-checks">
                {check('arsha', 'Arsha +50%')}{check('shrine', 'Thriving Earth +20%')}
                {edania && check('edana', 'Edana +100%')}
              </div>
              {limited && (historical || s.dellus || now < dellusEnds) && check('dellus', 'Dellus +50% (until Dec 24 maintenance)')}
            </section>
          </div>
          <div className="drop-column">
            <section>
              <h3>Drop rate <small>{x.ordinary}% before cap</small></h3>
              {choose('rateScroll', 'Rate scroll', ['None', 'Supreme Old Moon +50%', "J’s +100%", 'Glorious +100%', 'Old Moon Fortune +30%'])}
              <div className="drop-tent">
                <span className="supply-icon" data-camp="luck" aria-hidden><img src="/bdo/supplies/camp.png" alt=""/></span>
                {supplies && supplies.length >= MAX_SUPPLIES && !x.camp ? <p>Remove a supply to add Tent luck.</p>
                  : choose('camp', 'Tent luck', ['None', 'I +10%', 'II +20%', 'III +30%', 'IV +40%', 'V +50%'])}
                <small>{x.camp && !supplies ? x.camp * 10 + 'M per use' : '1h per use'}</small>
              </div>
              <div className="drop-fields drop-sources">
                {choose('workshop', 'Royal Workshop', ['None', 'Tteok +50%', 'Traditional Tea +100%'])}
                {choose('fortuna', 'Blessing of Fortuna', ['None', 'Normal +20%', 'Generous +30%'], [0, 20, 30])}
                {choose('ecology', 'Ecology points', ecology.map((n, i) => n ? knowledge[i].toLocaleString() + '+ / ' + n + '%' : 'Up to 500'), ecology)}
                {choose('lightstone', 'Lightstone set', ['None', 'Choice & Focus +30%', ...Array.from({ length: 29 }, (_, i) => '+' + (i + 1) + '%')],
                  [0, 30, ...Array.from({ length: 29 }, (_, i) => i + 1)])}
              </div>
              <div className="drop-checks">
                {check('kama', 'Kamasylve +20%')}{check('fame', '7,000 fame +10%')}
                {check('girin', 'Girin +10%')}{check('otp', 'OTP +5%')}
                {check('fortune', 'Fortune’s Guidance +20%')}
                {limited && (historical || s.ball || now < ballEnds) && <div>
                  {check('ball', 'Calpheon Ball Hot Time +100%')}
                  <p className="note">Until Dec 31 maintenance. Highest Hot Time wins.</p>
                </div>}
              </div>
              <details className="grind-options"><summary>More rate buffs</summary>
                <div className="drop-fields">
                  {level('hot', 'Other Hot Time %', 300, 'Hot Time %')}{level('other', 'Other regular %', 300, 'Other %')}
                  {level('luck', 'Luck level (0-5)', 5, 'Luck (0-5)')}{level('pet', 'Pet %', 5)}
                </div>
              </details>
            </section>
          </div>
        </div>
        <BuffEffects preview={preview} opening={opening} setup={s} zone={zone}
          region={region} edania={edania} supplies={supplies}/>
      </div>
      <div className="drop-actions">
        <button type="button" className="btn ghost" onClick={() => set({ ...dropDefaults })}>Reset buffs</button>
        <span className="note">Changes apply immediately.</span>
        <button type="button" className="btn primary" onClick={close}>Done</button>
      </div>
    </Modal>}
  </div>;
}
