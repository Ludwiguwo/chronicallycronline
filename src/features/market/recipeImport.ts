import { recipes, pairedId, substitution, type Recipe, type RecipeOverrides, type Trade } from './recipes'

type Names = ReadonlyMap<number, { name: string }>
export type ReviewedQuantity = {
  id: number
  name: string
  units: number
  grade: number
  paired: boolean
}
type IgnoredLine = { line: number; reason: string }
type Input = { recipe: Recipe; name: string; units: number; line: number }
export const recipeTextLimit = 50000
const maxLines = 500
// Only normalize typography and case. A partial name, especially a quality
// adjective lost by OCR, must not match an arbitrary catalog row.
const canonical = (value: string) =>
  value.trim().normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/[–—]/g, '-').replace(/\s+/g, ' ')

function parseLine(text: string) {
  const clean = text.trim().replace(/^(?:[•·]|-\s)\s*/, '')
  if (clean.length > 300) return
  const prefix = clean.match(/^(\d+)\s*[x×]\s*([^\s\d].*)$/i)
  const suffix = clean.match(/^(.+?)(?:\s+x\s*|\s*×\s*|\s*[,;:\t]\s*|\s+)(\d+)$/i)
  const key = prefix?.[2] ?? suffix?.[1]
  if (!key) return
  const label = key
    .trim()
    .replace(/^"([^"]+)"$/, '$1')
    .replace(/^\[([^\]]+)\]$/, '$1')
  return { label: canonical(label), units: Number(prefix?.[1] ?? suffix?.[2]) }
}

export function previewQuantities(text: string, trade: Trade, byId: Names, saved: RecipeOverrides) {
  const proposed: ReviewedQuantity[] = []
  const ignored: IgnoredLine[] = []
  const lines = text.split(/\r\n?|\n/)
  if (text.length > recipeTextLimit || lines.length > maxLines)
    return { proposed, ignored, error: 'Use at most 500 lines and 50,000 characters at once.' }
  const index = new Map<string, Recipe | null>()
  const rows = new Map<number, Recipe>()
  for (const recipe of recipes[trade]) {
    const item = byId.get(recipe.id)
    if (!item) continue
    rows.set(recipe.id, recipe)
    const name = canonical(item.name)
    index.set(name, index.has(name) ? null : recipe)
    index.set('#' + recipe.id, recipe)
  }
  const found = new Map<number, Input>()
  const conflicts = new Set<number>()
  lines.forEach((value, i) => {
    const line = i + 1
    if (!value.trim()) return
    const input = parseLine(value)
    if (!input || !Number.isSafeInteger(input.units) || input.units < 1 || input.units > 10000) {
      ignored.push({ line, reason: 'Enter the item name and a whole count from 1 to 10,000.' })
      return
    }
    const label = /^\d+$/.test(input.label) ? '#' + input.label : input.label
    const recipe = index.get(label)
    if (!recipe) {
      ignored.push({
        line,
        reason: recipe === null ? 'Ambiguous name. Use the item ID.' : 'No exact recipe match in this region.',
      })
      return
    }
    const { id } = recipe
    const name = byId.get(id)!.name
    if (recipe.units || saved[id]?.units) {
      ignored.push({ line, reason: name + ' already has a quantity.' })
      return
    }
    const prior = found.get(id)
    if (prior) {
      if (prior.units !== input.units) conflicts.add(id)
      ignored.push({
        line,
        reason: name + (prior.units === input.units ? ' is repeated.' : ' has conflicting counts.'),
      })
      return
    }
    found.set(id, { recipe, name, line, units: input.units })
  })
  // Both qualities explicitly supplied must agree. Never derive a replacement
  // for a disputed row, even if its other quality was accepted.
  for (const row of found.values()) {
    const related = pairedId(row.recipe)
    if (!related) continue
    const other = found.get(related)
    if (
      other &&
      (other.units !== substitution(row.recipe, row.units)?.units ||
        conflicts.has(related) ||
        conflicts.has(row.recipe.id))
    ) {
      conflicts.add(row.recipe.id)
      conflicts.add(related)
    }
  }
  for (const { recipe, name, units, line } of found.values()) {
    const { id, grade } = recipe
    if (conflicts.has(id)) {
      ignored.push({ line, reason: name + ' has conflicting counts. Check both qualities.' })
      continue
    }
    proposed.push({ id, name, units, grade, paired: false })
    const pair = substitution(recipe, units)
    if (pair && rows.has(pair.id) && !rows.get(pair.id)?.units && !saved[pair.id]?.units && !found.has(pair.id)) {
      proposed.push({ ...pair, name: byId.get(pair.id)!.name, grade, paired: true })
    }
  }
  return { proposed, ignored: ignored.sort((a, b) => a.line - b.line), error: '' }
}

export function addQuantities(saved: RecipeOverrides, trade: Trade, selected: ReviewedQuantity[]) {
  const next = { ...saved }
  const eligible = new Set(recipes[trade].filter((recipe) => !recipe.units).map((recipe) => recipe.id))
  for (const { id, units } of selected) {
    if (eligible.has(id) && !next[id]?.units && Number.isSafeInteger(units) && units >= 1 && units <= 10000)
      next[id] = { ...next[id], units }
  }
  return next
}
