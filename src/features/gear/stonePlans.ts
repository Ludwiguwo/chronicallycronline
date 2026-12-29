import type { Build } from './build'
import { builderRecipes, builderSockets, findBuilderSet } from './builderLightstones'
import { stoneById, stoneTier } from './lightstones'

export function stoneSlots(b: Build, fillOnly = false) {
  return b.stones.flatMap((id, i) => (b.artifacts[Math.floor(i / 2)] && (!fillOnly || !id) ? [i] : []))
}
export function stoneChoices(amplified: boolean) {
  return builderSockets.filter((s) => stoneTier(s.id, amplified) === s.id)
}
// Pinned amplified stones satisfy their base recipe. Preserve existing
// positions when the arrangement is interchangeable. A named three-stone
// bonus must still win the four-stone lookup after adding a spare.
export function* recipePlans(b: Build, amplified: boolean, fillOnly = false, allSpares = false) {
  if (!b.artifacts.every(Boolean)) return
  const open = stoneSlots(b, fillOnly)
  if (!open.length) return
  const pinned = b.stones.filter((_, i) => !open.includes(i))
  const tiers = stoneChoices(amplified).map((s) => s.id)
  for (const set of builderRecipes) {
    const missing = [...set.ids]
    for (const id of pinned) {
      const index = missing.indexOf(stoneById[id].base)
      if (index !== -1) missing.splice(index, 1)
    }
    if (missing.length > open.length) continue
    const arranged = [...b.stones]
    const pending = missing.map((id) => stoneTier(id, amplified))
    const free = open.filter((i) => {
      const k = pending.indexOf(b.stones[i])
      if (k < 0) return true
      pending.splice(k, 1)
      return false
    })
    for (const id of pending) arranged[free.shift()!] = id
    const spare = free[0]
    if (spare === undefined) {
      if (findBuilderSet(arranged) === set) yield { set, stones: arranged }
      continue
    }
    const ids = new Set([arranged[spare], ...(allSpares ? tiers : []), 0])
    for (const id of ids) {
      const candidate = arranged.toSpliced(spare, 1, id)
      if (findBuilderSet(candidate) !== set) continue
      yield { set, stones: candidate }
      if (!allSpares) break
    }
  }
}
