import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import 'tsx/esm'

const {
  activeJournalPages,
  bartaliChapters,
  journalBonuses,
  journalPages,
  journalRewardRows,
  journalTotals,
  questRows,
  selectJournalPages,
} = await import('../src/features/gear/characterJournals.ts')

const guest = JSON.parse(readFileSync(new URL('../docs/sources/gear-journal-checks.json', import.meta.url)))
const rows = [...bartaliChapters, ...questRows]
const none = ['0'.repeat(rows.length), ['No Journals Selected']]
function summary(keys) {
  const active = activeJournalPages(keys)
  const totals = journalTotals(keys)
  const { inventory, ...combat } = totals
  assert.deepEqual(combat, journalBonuses(keys))
  const labels = journalRewardRows(totals).map(({ label, value }) => label + value)
  return [
    rows.map((row) => row.pages.filter((p) => active.has(p.key)).length).join(''),
    labels.length ? labels : none[1],
  ]
}

test('each of the 81 journal pages and all intermediate additions and removals match the guest summary', () => {
  assert.equal(guest.sequential.length, 81)
  assert.equal(guest.individual.length, 81)
  assert.equal(guest.reverse.length, 81)
  assert.equal(journalPages.length, 81)
  let keys = []
  for (const [i, page] of journalPages.entries()) {
    assert.deepEqual(summary([page.key])[1], guest.individual[i], page.key)
    keys = selectJournalPages(keys, [page], true)
    assert.deepEqual(summary(keys), guest.sequential[i], page.key)
  }
  for (const [i, page] of journalPages.toReversed().entries()) {
    keys = selectJournalPages(keys, [page], false)
    const previous = guest.sequential.at(-i - 2) ?? none
    assert.deepEqual(summary(keys), [guest.reverse[i], previous[1]], page.key)
  }
  assert.deepEqual(keys, [])
})

test('the 21 row checks complete partial progress and clear only the selected journal or quest', () => {
  assert.equal(guest.groups.length, 21)
  assert.equal(rows.length, 21)
  for (const [i, row] of rows.entries()) {
    const [label, enabled, cleared] = guest.groups[i]
    assert.equal(row.name.replaceAll('’', "'"), label)
    let keys = row.pages.length > 1 ? [row.pages[0].key] : []
    keys = selectJournalPages(keys, row.pages, true)
    assert.deepEqual(summary(keys), enabled, label)
    assert.deepEqual(summary(selectJournalPages(keys, row.pages, false)), cleared, label)
    const keep = journalPages.find((p) => !row.pages.includes(p)).key
    assert.deepEqual(selectJournalPages([keep, ...keys], row.pages, false), [keep])
  }
})

test('reward chips follow page order after mixed selections, including Dokkebi’s Gift and inventory', () => {
  const { order, readings } = guest.mixed
  let keys = []
  for (const [i, position] of order.entries()) {
    const page = journalPages[position]
    keys = selectJournalPages(keys, [page], !keys.includes(page.key))
    assert.deepEqual(summary(keys), readings[i], page.key)
    assert.deepEqual(summary(keys.toReversed()), readings[i], page.key)
  }
  assert.deepEqual(keys, [])
})
