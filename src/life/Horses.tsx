import { useEffect, useRef, useState } from 'react';
import { Timer } from 'lucide-react';
import { useStored } from '../lib/storage';
import { Amount, duration, fmt, type Props } from './controls';
import { newHorse, training, type Horse } from './model';
import { finishTime, measuredRate } from './rideSail';
import { validHorse } from './validation';
import './horses.css';

function Pace({ apply }: { apply: (rate: number) => void }) {
  const [exp, gain] = useState(0);
  const [minutes, time] = useState(0);
  const pace = measuredRate(exp, minutes);
  const toggle = useRef<HTMLDetailsElement>(null);
  return <details className="ride-pace" ref={toggle}>
    <summary className="gold">Calculate pace from a timed ride</summary>
    <div className="ride-pair">
      <Amount label="Mount EXP gained" max={1e10} value={exp || null} set={gain}/>
      <Amount label="Minutes ridden" max={10080} decimal value={minutes || null} set={time}/>
    </div>
    <div className="between">
      <span className="note">{pace !== null && pace > 1e10 ? 'Rate exceeds 10B EXP/h' :
        pace ? fmt(pace) + ' EXP/h' : 'Enter a positive gain and time'}</span>
      <button className="btn primary" disabled={!pace || pace > 1e10} onClick={() => {
        if (!pace) return;
        apply(pace);
        if (toggle.current) {
          toggle.current.open = false;
          toggle.current.querySelector('summary')?.focus();
        }
      }}>Use pace</button>
    </div>
  </details>;
}

function Offer({ label, item, quote, set, proceeds, profit, description, best }: {
  label: string; item: string; quote: number | null; set: (n: number | null) => void;
  proceeds: number | null; profit: number | null; description: string; best?: boolean;
}) {
  const market = label === 'Horse Market';
  return <section className={'ride-offer' + (best ? ' ride-offer-best' : '')}>
    <h3 className="row">
      <img src={'/bdo/life/ride-sail/' + item + '.png'} width="32" height="32" alt="" onError={e => { e.currentTarget.hidden = true; }}/>
      <span>{label}</span>
      {best && <span className="ride-best-tag">Higher net</span>}
    </h3>
    <Amount label={market ? 'Market listing' : 'Imperial offer'} optional value={quote} set={set}/>
    <div className="ride-offer-stat">
      <p className="note">{description}</p>
      <strong>{proceeds === null ? 'No quote' : fmt(proceeds)}</strong>
    </div>
    <div className="ride-offer-stat">
      <p className="note">Net silver</p>
      {profit === null ? <strong className="muted">Unknown</strong> :
        <strong className={'value ' + (profit < 0 ? 'negative' : 'positive')}>{fmt(profit)}</strong>}
    </div>
  </section>;
}

export function Horses({ region }: Props) {
  const [horse, save] = useStored('horses.' + region, newHorse, validHorse);
  const edit = (patch: Partial<Horse>) => save({ ...horse, ...patch });
  const { remaining, rate, listing, payout, imperial, purchase, supplies } = horse;
  const { minutes, market, marketProfit, imperialProfit, cost, difference } = training(horse);
  const [now, update] = useState(Date.now);
  useEffect(() => {
    update(Date.now());
    if (!minutes) return;
    const id = window.setInterval(() => update(Date.now()), 15000);
    return () => clearInterval(id);
  }, [minutes]);

  return <div className="ride-plan">
    <section className="panel stack">
      <h2>Training target</h2>
      <div className="ride-pair">
        <Amount label="Mount EXP remaining" max={1e10} value={remaining || null}
          placeholder="To target" set={remaining => edit({ remaining })}/>
        <Amount label="Mount EXP / hour" max={1e10} value={rate || null}
          placeholder="Measured pace" set={rate => edit({ rate })}/>
      </div>
      <Pace key={region} apply={rate => edit({ rate })}/>
      <div className="ride-finish" role="status">
        <div className="ride-horse"/>
        <div>
          <p className="row note"><Timer size={16}/>If you start now</p>
          {minutes === null ? <p>{!remaining ? 'Enter remaining EXP' : 'Add your measured pace'}</p> :
            <><p className="value gold">{duration(minutes)}</p>
              <p>Finish {finishTime(now, minutes)} local</p></>}
        </div>
      </div>
      <p className="note">Use the total EXP left to your goal and a pace with your current buffs. Time rounds up to a full minute.</p>
    </section>
    <section className="panel stack">
      <div className="between"><h2>Sell your horse</h2><span className="note">All amounts in silver</span></div>
      <div className="ride-pair ride-offers">
        <Offer label="Horse Market" item="52706" quote={listing} set={listing => edit({ listing })}
          proceeds={market} profit={marketProfit} description={'After fees (' + fmt(payout) + '% kept)'}
          best={difference !== null && difference > 0}/>
        <Offer label="Imperial delivery" item="seal" quote={imperial} set={imperial => edit({ imperial })}
          proceeds={imperial} profit={imperialProfit} description="Stable proceeds"
          best={difference !== null && difference < 0}/>
      </div>
      <p className={'ride-result ' + (difference === null ? 'note' : 'gold')} role="status">
        {difference === null ? 'Enter both offers to compare net silver.' :
          difference === 0 ? 'Equal net silver from both offers.' :
          (difference > 0 ? 'Horse Market' : 'Imperial delivery') + ' pays ' + fmt(Math.abs(difference)) + ' more silver.'}
      </p>
      <div className="ride-costs stack">
        <div className="between">
          <h3>Costs for either sale</h3>
          <strong>{fmt(cost)} silver</strong>
        </div>
        <div className="ride-pair">
          <Amount label="Purchase cost" value={purchase} set={purchase => edit({ purchase })}/>
          <Amount label="Training expenses" value={supplies} set={supplies => edit({ supplies })}/>
        </div>
        <div className="ride-pair">
          <Amount label="Market payout (%)" decimal max={100} value={payout} set={payout => edit({ payout })}/>
          <p className="note">Base 70%. Adjust for Training level. Value Packs have no effect.</p>
        </div>
      </div>
      <p className="note">Use the stable's offer for eligible mounts at Lv. 15+. Excludes seals and time waiting for a buyer. {' '}
        <a className="text-link" href="https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=42">Stable rules</a></p>
    </section>
  </div>;
}
