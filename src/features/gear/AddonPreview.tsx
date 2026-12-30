import { effectTier, type Addon } from './addons'
import { effectText } from './addonEffects'
import { SkillIcon } from './LoadoutIcons'

export function AddonEffect({ label }: { label: string }) {
  return (
    <span className="gl-effect-text">
      {label.split(/([+-]?\d+(?:%| sec)?)/g).map((token, i) => (i % 2 ? <em key={i}>{token}</em> : token))}
    </span>
  )
}

export function AddonPreview({ cls, row }: { cls: string; row: Addon }) {
  const effects = row.effects.map((key, i) => effectText(key, effectTier(row, i))).filter(Boolean)
  return (
    <span className="gl-addon-preview">
      <span>
        <SkillIcon cls={cls} skill={row.skill} size={36} />
        <span>
          <strong>{row.skill}</strong>
          <small>Tier {row.tier}</small>
        </span>
      </span>
      {!!effects.length && (
        <span>
          {effects.map((label, i) => (
            <AddonEffect key={i} label={label} />
          ))}
        </span>
      )}
      {row.note && <small>{row.note}</small>}
    </span>
  )
}
