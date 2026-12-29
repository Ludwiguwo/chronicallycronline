import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { Tooltip } from 'radix-ui'
import { parseDocument } from 'htmlparser2'
import { selectAll, selectOne } from 'css-select'
import { textContent } from 'domutils'
import 'tsx/esm'

const css = registerHooks({
  load(url, context, next) {
    return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)
  },
})
const { default: CharacterPage, JournalPanel } = await import('../src/features/gear/CharacterPage.tsx')
const { Planner } = await import('../src/features/gear/shared.tsx')
const { blankBuild, calculate } = await import('../src/features/gear/build.ts')
const { classNames } = await import('../src/lib/classes.ts')
const { classEmblemUrl, gearItemUrl } = await import('../src/features/gear/itemArtwork.ts')
const { classPassives, commonPassives, guildPassives, passiveIcon } =
  await import('../src/features/gear/characterPassives.ts')
const { journalPages } = await import('../src/features/gear/characterJournals.ts')
const { masteryIcons } = await import('../src/features/gear/characterProgress.ts')
const { characterItems, characterMaterials } = await import('../src/features/gear/characterItems.ts')
const { feeds, sharedIngredients } = await import('../src/features/gear/bowl.ts')
css.deregister()

function render(view, patch = {}) {
  const b = { ...blankBuild('Test', 'id'), ...patch }
  const value = { b, summary: calculate(b), part: 'build', library: { active: b.id, builds: [b] }, change: () => true }
  const page = view === 'inline' ? h(JournalPanel) : h(CharacterPage, { view })
  const html = renderToStaticMarkup(h(MemoryRouter, {}, h(Tooltip.Provider, {}, h(Planner.Provider, { value }, page))))
  assert.doesNotMatch(html, /NaN|undefined|Infinity|<h1\b|<nav\b|src="\/api\/icon\//)
  const doc = parseDocument(html)
  return {
    all: (selector) => selectAll(selector, doc),
    one: (selector) => selectOne(selector, doc),
    text: (selector) => textContent(selectOne(selector, doc)),
  }
}

test('character settings have a class selector, specialization, fitness, mastery and notes', () => {
  const page = render('character-info', {
    cls: 'Shai',
    character: 'Adventurer',
    notes: 'Keep & share',
    fitness: [30, 30, 30],
    life: [800, 930, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    lifeRanks: [180, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  })
  assert.equal(page.one('input[value="Adventurer"]').attribs.maxlength, '40')
  assert.equal(page.text('.char-class-trigger').trim(), 'Shai')
  assert.equal(page.one('.char-class-choice img').attribs.src, classEmblemUrl('Shai'))
  assert.match(page.text('.char-spec [aria-selected="true"]'), /Talent · (?:A?AP)/)
  assert.equal(page.all('.char-fitness input[type=number]').length, 3)
  assert.equal(page.one('.char-fitness [role=switch]').attribs['aria-checked'], 'false')
  assert.match(page.text('.char-fitness'), /manual bonuses/)
  assert.equal(page.all('.char-mastery-field [role=combobox]').length, 11)
  assert.equal(page.one('input[aria-label="Gathering level"]').attribs.value, '100')
  assert.equal(page.one('input[aria-label="Fishing base mastery"]').attribs.value, '930')
  assert.equal(page.text('textarea'), 'Keep & share')
  assert.ok(page.one('a[href="/character/default/life-gear"]'))
  assert.deepEqual(
    page.all('.char-mastery-field img').map((el) => el.attribs.src),
    masteryIcons.map((m) => '/gear/mastery/mast' + m + '.png'),
  )
})

test('standalone Journals and both character routes use identical checked and mixed page states', () => {
  for (const view of ['inline', 'journals', 'character-info']) {
    const page = render(view, { journal: ['bartali', 'k.2', 'papu.1'] })
    assert.equal(page.all('.char-journal').length, 1)
    assert.equal(page.all('.char-journal-row').length, 21)
    assert.equal(page.all('.char-journal-page').length, 77)
    assert.equal(page.all('.char-journal-page[aria-pressed=true]').length, 72)
    assert.equal(page.all('.char-journal-check[aria-checked=mixed]').length, 2)
    assert.equal(page.all('.char-journal-check[aria-checked=true]').length, 17)
    assert.equal(page.all('.char-journal-pages[role=toolbar]').length, 17)
    assert.match(page.text('.char-legacy'), /Igor Bartali/)
    assert.match(page.text('.char-journal-rewards'), /Health Points 20/)
    if (view === 'inline') assert.equal(page.all('h2').length, 0)
  }
  const enabled = render('inline', { journal: journalPages.map((p) => p.key) })
  assert.equal(enabled.all('.char-journal-check[aria-checked=true]').length, 23)
  assert.equal(enabled.all('.char-journal-rewards span').length, 9)
  assert.equal(enabled.all('.char-legacy').length, 0)
  assert.match(enabled.text('.char-journal-rewards'), /Inventory Slots 4/)
})

test('passive skills expose accessible level requirements, step controls and cumulative ranks', () => {
  const page = render('skill-passives', {
    cls: 'Warrior',
    spec: 'Awakening',
    level: 60,
    fame: 200000,
    passives: { dr: 2, phm_skill_0591: 10, phm_skill_4071: 5 },
  })
  assert.equal(page.all('.char-guild-skill').length, 5)
  assert.equal(page.all('.char-guild-rank').length, 25)
  assert.equal(page.all('.char-guild-rank[aria-pressed=true]').length, 2)
  assert.equal(page.all('.char-fame-row').length, 10)
  assert.equal(page.all('.char-fame-row[aria-pressed=true]').length, 3)
  assert.equal(page.all('.char-passive-art img').length, 6)
  assert.equal(page.all('.char-rank[aria-pressed=true]').length, 10)
  assert.equal(page.all('.char-rank[aria-disabled=true]').length, 6)
  assert.equal(page.all('.char-rank-plus[disabled]').length, 2)
  assert.ok(page.one('.char-rank[aria-label*="Unyielding Might 1 · Lv. 62"]'))
  assert.ok(page.one('[aria-label="Decrease Fitness Training"]:not([disabled])'))
  assert.match(page.text('.char-passive[aria-label="Prime: Fitness Training"] h3'), /0 \/ 5/)
})

test('tracker shows all 18 cards with the exact 56 named item images, guides and market links', () => {
  const page = render('treasures', { treasures: ['9-0', '9-1', '9-2', '13-1'] })
  assert.equal(page.all('.char-treasure-group').length, 4)
  assert.equal(page.all('.char-treasure').length, 18)
  assert.equal(page.all('.char-treasure[data-complete=true]').length, 2)
  assert.equal(page.all('.char-treasure-parts button').length, 38)
  assert.equal(page.all('.char-treasure-parts [aria-pressed=true]').length, 3)
  assert.match(page.text('.char-overall'), /1 \/ 13/)
  assert.equal(page.all('[role=progressbar]').length, 5)
  assert.deepEqual(
    page.all('[role=tab]').map((el) => textContent(el)),
    ['All', 'PvE', 'Life', 'PvP', 'Other'],
  )
  assert.equal(page.all('a[href^="https://garmoth.com/guides/post/"]').length, 9)
  for (const id of [40770, 40771]) assert.ok(page.one('a[href="/market/item/' + id + '/0"]'))
  const images = page.all('img')
  assert.equal(images.length, 56)
  assert.equal(new Set(characterItems.map((item) => item.id)).size, 56)
  for (const item of characterItems) {
    const src = '/gear/items/' + item.id + '.webp'
    assert.equal(images.find((i) => i.attribs.src === src)?.attribs.alt, item.name, src)
    assert.ok(item.iconFile.endsWith('.webp'))
  }
})

test('every skill illustration, emblem, mastery icon and recipe ingredient is bundled at the rendered URL', () => {
  const local = (path) => readFileSync(new URL('../public' + path, import.meta.url))
  const skills = [...commonPassives, ...guildPassives, ...Object.values(classPassives).flat()]
  const files = new Set(skills.map(passiveIcon))
  assert.equal(files.size, 102)
  for (const path of files) {
    const bytes = local(path)
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', path)
    assert.ok([42, 44].includes(bytes.readUInt32BE(16)), path)
    assert.equal(bytes.readUInt32BE(16), bytes.readUInt32BE(20), path)
    assert.equal(bytes[25], 6, path) // RGBA
  }
  for (const cls of classNames) assert.match(local(classEmblemUrl(cls)).toString(), /<svg\b/)
  for (const key of masteryIcons)
    assert.equal(local('/gear/mastery/mast' + key + '.png').toString('ascii', 1, 4), 'PNG')
  for (const { id } of [...characterItems, ...characterMaterials, ...feeds, ...sharedIngredients]) {
    assert.equal(gearItemUrl(id), '/gear/items/' + id + '.webp')
    assert.equal(local(gearItemUrl(id)).toString('ascii', 8, 12), 'WEBP', String(id))
  }
})
