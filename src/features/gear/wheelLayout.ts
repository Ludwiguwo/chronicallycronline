import type { Slot } from './equipment'

export const extraNames = {
  book: 'Adventurer’s tome',
  back: 'Back',
  outfit_armor: 'Outfit armor',
  outfit_helmet: 'Outfit helmet',
  outfit_gloves: 'Outfit gloves',
  outfit_shoes: 'Outfit shoes',
}
export type ExtraSlot = keyof typeof extraNames
export type WheelSlot = Slot | ExtraSlot | 'artifact1' | 'artifact2'
export type Point = [x: number, y: number, size?: number]
export const lightstonePoint = (index: number): Point => [index < 2 ? 55 : 309, 167 + (index % 2) * 25, 21.5]
// The reference equipment area is 386 by 399 at full desktop width.
// Keep the two weapon rows and the book/back corners independent of the orbit.
export const layout: Record<WheelSlot, Point> = {
  main: [109, 322],
  sub: [228, 322],
  awake: [168, 333],
  helmet: [109, 12],
  chest: [228, 12],
  ring1: [287, 49],
  ring2: [324, 108],
  gloves: [324, 227],
  necklace: [287, 285],
  belt: [51, 285],
  shoes: [14, 227],
  ear1: [51, 49],
  ear2: [14, 108],
  alchemy: [169, 154],
  book: [0, 341],
  back: [337, 341],
  artifact1: [3, 167],
  artifact2: [334, 167],
  outfit_armor: [205, 93, 44],
  outfit_helmet: [136, 93, 44],
  outfit_gloves: [251, 144, 44],
  outfit_shoes: [90, 144, 44],
}

// Shared with the stat breakdown. Items and set thresholds follow the
// wheel's slot order even when a build was imported or equipped in reverse.
export const wheelSlots = Object.keys(layout) as WheelSlot[]
