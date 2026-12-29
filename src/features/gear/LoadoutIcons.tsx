import {Flame} from 'lucide-react'
import clsx from 'clsx'
import { ItemIcon } from '@/components/ui'
import { classEmblemUrl } from './itemArtwork'
import { buffIconUrl, skillIconUrl } from './loadoutArtwork'
import { crystalIconId, crystalRarity, type Crystal } from './crystals'
import { buffLabel, type Buff } from './consumables'
import './loadouts/gear.css'

export function CrystalIcon({ item, size = 34 }: { item: Crystal; size?: number }) {
  return (
    <ItemIcon
      id={crystalIconId(item.id)}
      name={item.name}
      size={size}
      className={'gl-item gl-rarity-' + crystalRarity(item.id)}
    />
  )
}
export function BuffIcon({ item, size = 32 }: { item: Buff; size?: number }) {
  const cls = 'gl-item gl-rarity-' + (item.rarity ?? 1)
  return item.id > 0 ? (
    <ItemIcon id={item.id} name={item.name} size={size} className={cls} />
  ) : (
    <span className={clsx('ui-item', cls)} title={buffLabel(item)} style={{ width: size, height: size }}>
      <img
        src={buffIconUrl(item.id)}
        height={size}
        width={size}
        alt={buffLabel(item)}
        loading="lazy"
        decoding="async"
      />
    </span>
  )
}
export function SkillIcon({ cls, skill, size = 36 }: { cls: string; skill: string; size?: number }) {
  const src = skillIconUrl(cls, skill)
  return (
    <img
      className={clsx('gl-skill-icon', !src && 'gl-class-icon')}
      title={skill}
      src={src ?? classEmblemUrl(cls)}
      width={size}
      height={size}
      alt={src ? skill : cls}
      loading="lazy"
      decoding="async"
    />
  )
}

export function Usage({ value }: { value?: number | null }) {
  if(value == null)return null
  return <span className={clsx('gl-usage',value<0&&'is-popular')} title="Usage in Garmoth’s public picker · December 2026">
    {value < 0 && <Flame size={12} fill="currentColor" aria-label="Popular"/>}
    {Math.abs(value)}%
  </span>
}

