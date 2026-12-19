import { useId, useState } from 'react';
import { gearClasses } from './catalog';
import { changeClass } from './equipment';
import {
  characterNameLimit, characterNotesLimit, characterSources, defaultCharacterLevel, fitnessBonus, fitnessStats,
  fixedSpecialization, healthResourceBonus, lifeRanks, lifeSkills, manualBonusLimit, manualStats, maxFitnessLevel,
  rankMastery, validFitnessBonus,
  type Character, type Fitness, type LifeRank, type ManualStat,
} from './character';
import type { WorkspaceProps } from './workspace';
import './gear-character.css';

function NumberField({ label, value, set, min = 1, max = Number.MAX_SAFE_INTEGER,
  decimal = false, required = false, disabled = false, placeholder }: {
  label: string;
  value?: number;
  set: (value: number | undefined) => void;
  min?: number;
  max?: number;
  decimal?: boolean;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  const id = useId();
  const [edit, setEdit] = useState<string>();
  const pattern = decimal ? /^\d+(\.\d{0,2})?$/ : /^\d+$/;
  function accepts(raw: string) {
    return raw === '' ? !required : pattern.test(raw) && Number(raw) >= min && Number(raw) <= max;
  }
  const invalid = edit !== undefined && !accepts(edit);
  return <label className="gear-character-field" htmlFor={id}>
    <span>{label}</span>
    <input id={id} type="text" inputMode={decimal ? 'decimal' : 'numeric'}
      value={edit ?? value ?? ''} disabled={disabled} placeholder={placeholder}
      aria-invalid={invalid || undefined} aria-describedby={invalid ? id + '-error' : undefined}
      onChange={event => {
        const input = event.currentTarget.value;
        const raw = decimal ? input.replace(',', '.') : input;
        setEdit(raw);
        if (accepts(raw)) set(raw === '' ? undefined : Number(raw));
      }}
      onBlur={() => setEdit(undefined)}/>
    {invalid && <span className="gear-character-error" id={id + '-error'} role="status">
      {decimal ? 'Enter a number with up to two decimals.' : 'Enter a whole number.'}
      {' '}{max === Number.MAX_SAFE_INTEGER ? 'Minimum ' + min + '.' : 'Range ' + min + '–' + max + '.'}
    </span>}
  </label>;
}

export default function CharacterPanel({ draft, patch }: WorkspaceProps) {
  const character = draft.character ?? {};
  const className = draft.className ?? 'Warrior';
  const fixedSpec = fixedSpecialization(className);
  function update(fields: Partial<Character>) {
    patch({ character: { ...character, ...fields } });
  }
  return <section className="panel gear-character-panel" aria-label="Character settings">
    <div className="gear-character-main">
      <fieldset className="gear-character-group">
        <legend>Character</legend>
        <div className="gear-character-identity">
          <label className="gear-character-field">Character name
            <input maxLength={characterNameLimit} autoComplete="off" value={character.name ?? ''}
              onChange={event => update({ name: event.currentTarget.value || undefined })}/>
          </label>
          <NumberField label="Character level" value={character.level ?? defaultCharacterLevel} set={level => update({ level })}/>
          <label className="gear-character-field">Class
            <select value={className} onChange={event => {
              const next = event.currentTarget.value;
              const { pieces, removed } = changeClass(draft, next);
              if (removed.length && !window.confirm('Switch to ' + next + ' and unequip ' + removed.join(', ') +
                ' from the draft? Saved builds stay intact.')) return;
              patch({
                className: next,
                pieces,
                character: fixedSpecialization(next) && character.spec ? { ...character, spec: undefined } : draft.character,
              });
            }}>
              {gearClasses.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
          {fixedSpec ? <div className="gear-character-field">
            <span>Specialization</span>
            <div className="gear-character-fixed">{fixedSpec}</div>
          </div> : <label className="gear-character-field">Specialization
            <select value={character.spec ?? ''} onChange={event => {
              const value = event.currentTarget.value;
              update({ spec: value === 'succession' || value === 'awakening' ? value : undefined });
            }}>
              <option value="">Unspecified</option>
              <option value="succession">Succession</option>
              <option value="awakening">Awakening</option>
            </select>
          </label>}
          <label className="gear-character-field gear-character-notes">Build notes
            <textarea rows={2} maxLength={characterNotesLimit} value={character.notes ?? ''}
              onChange={event => update({ notes: event.currentTarget.value || undefined })}/>
          </label>
        </div>
      </fieldset>
      <fieldset className="gear-character-group">
        <legend>Fitness</legend>
        <div className="gear-character-rows">
          {(Object.keys(fitnessStats) as Fitness[]).map(key => {
            const { label, unit } = fitnessStats[key];
            const current = character.fitness?.[key];
            const computed = fitnessBonus(key, current?.level);
            const bonus = current?.bonus ?? computed;
            const computedResource = key === 'health' ? healthResourceBonus(current?.level) : undefined;
            const resource = current?.resource ?? computedResource;
            function updateFitness(changes: { level?: number; bonus?: number; resource?: number }) {
              update({ fitness: { ...character.fitness, [key]: { ...current, ...changes } } });
            }
            return <div key={key} className="gear-character-row gear-character-fitness">
              <div>
                <strong>{label}</strong>
                <small className="gear-character-bonus">
                  {bonus !== undefined ? '+' + bonus.toLocaleString() + ' ' + unit :
                    current?.level === undefined ? unit : 'Enter ' + unit + ' bonus'}
                </small>
                {key === 'health' && resource !== undefined && <small className="gear-character-bonus">
                  +{resource.toLocaleString()} MP / WP / SP
                </small>}
              </div>
              <NumberField label={label + ' level'} value={current?.level} min={0} max={maxFitnessLevel}
                set={level => updateFitness({ level })}/>
              <div className="gear-character-fitness-bonuses">
                <NumberField label={label + ' bonus (' + unit + ')'} value={current?.bonus}
                  placeholder={computed === undefined ? undefined : String(computed)}
                  min={0} max={manualBonusLimit} decimal={key === 'strength'} set={amount => {
                    if (amount === undefined || validFitnessBonus(key, amount)) updateFitness({ bonus: amount });
                  }}/>
                {key === 'health' && <NumberField label="MP / WP / SP bonus" value={current?.resource}
                  placeholder={computedResource === undefined ? undefined : String(computedResource)}
                  min={0} max={manualBonusLimit} set={resource => updateFitness({ resource })}/>}
              </div>
            </div>;
          })}
        </div>
        <p className="note">Enter a bonus to use your own value. Use 0 if the bonus is already in your stats.</p>
      </fieldset>
      <details className="gear-character-manual">
        <summary>Manual character bonuses</summary>
        <p className="note">Enter bonuses from class passives or level gains that are missing from your totals. Fitness bonuses are added separately.</p>
        <div className="gear-character-identity">
          {(Object.keys(manualStats) as ManualStat[]).map(key =>
            <NumberField key={key} label={manualStats[key]} value={character.manual?.[key]}
              min={0} max={manualBonusLimit} set={amount => {
                const manual = { ...character.manual };
                if (amount === undefined) delete manual[key];
                else manual[key] = amount;
                update({ manual });
              }}/>)}
        </div>
      </details>
    </div>
    <fieldset className="gear-character-group">
      <legend>Life skills</legend>
      <p className="note">Mastery from family ranks</p>
      <div className="gear-character-rows">
        {lifeSkills.map(skill => {
          const progress = character.life?.[skill];
          return <div className="gear-character-row gear-character-life" key={skill}>
            <div className="gear-character-life-name">
              <strong>{skill}</strong>
              {skill !== 'Bartering' && <small className="gear-character-bonus">
                {rankMastery(draft, skill)} mastery
              </small>}
            </div>
            <label className="gear-character-field">
              <span className="gear-character-sr">{skill} rank</span>
              <select value={progress?.rank ?? ''} onChange={event => {
                const rank = event.currentTarget.value as LifeRank | '';
                const life = { ...character.life };
                if (rank) life[skill] = { rank, level: 1 };
                else delete life[skill];
                update({ life });
              }}>
                <option value="">Unspecified</option>
                {Object.keys(lifeRanks).map(rank => <option key={rank}>{rank}</option>)}
              </select>
            </label>
            <div className="gear-character-life-level">
              <NumberField label={skill + ' level'} value={progress?.level}
                max={progress ? lifeRanks[progress.rank] : undefined} disabled={!progress} required
                placeholder="Level"
                set={level => {
                  if (progress && level !== undefined) update({
                    life: { ...character.life, [skill]: { ...progress, level } },
                  });
                }}/>
            </div>
          </div>;
        })}
      </div>
    </fieldset>
    <details className="gear-character-sources note">
      <summary>Sources</summary>
      <p>Fitness uses the Dec 19 PC character-info values. Enter the Strength bonus manually at level 50.</p>
      <div className="gear-character-links">
        <a className="text-link" target="_blank" rel="noreferrer" href={characterSources.fitness}>Breath and Health</a>
        <a className="text-link" target="_blank" rel="noreferrer" href={characterSources.strength}>Strength</a>
        <a className="text-link" target="_blank" rel="noreferrer" href={characterSources.fitnessRoadmap}>Fitness roadmap</a>
        <a className="text-link" target="_blank" rel="noreferrer" href={characterSources.life}>Life skill ranks</a>
        <a className="text-link" target="_blank" rel="noreferrer" href={characterSources.family}>Family life skills</a>
        <a className="text-link" target="_blank" rel="noreferrer" href={characterSources.barter}>Bartering</a>
        <a className="text-link" target="_blank" rel="noreferrer" href={characterSources.specs}>Class specializations</a>
      </div>
    </details>
  </section>;
}
