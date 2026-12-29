import { Gem, Shield, Swords, Wheat } from 'lucide-react'
import { ItemIcon } from '@/components/ui'
import { type Gear } from './gear'

export function GearIcon({ piece, size = 34 }: { piece: Gear; size?: number }) {
  if (piece.icon) return <ItemIcon id={piece.icon} size={size} />
  const Icon = { Weapon: Swords, Armor: Shield, Accessory: Gem, 'Life skill': Wheat }[piece.group]
  return (
    <span aria-hidden className={'ui-item enh-gear-icon enh-icon-' + piece.key} style={{ width: size, height: size }}>
      <Icon size={Math.round(size * 0.56)} strokeWidth={1.7} />
    </span>
  )
}
