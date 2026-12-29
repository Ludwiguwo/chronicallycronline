import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  editTask,
  emptyTask,
  recordProgress,
  reorderTasks,
  restoreMissing,
  standardTasks,
  taskProgress,
} from '../src/features/boss/checklist.ts'
import { day, hour, resetWindow, weeklyResets } from '../src/features/boss/schedule.ts'

test('all weekday reset choices advance at server midnight, including across year and DST boundaries', () => {
  const monday = Date.parse('2026-12-28T00:00Z')
  for (const [i, reset] of weeklyResets.entries()) {
    const start = monday + i * day
    assert.deepEqual(resetWindow('EU', start, reset), { start, next: start + 7 * day })
    assert.deepEqual(resetWindow('TH', start - 8 * hour, reset), {
      start: start - 8 * hour,
      next: start + 7 * day - 8 * hour,
    })
    assert.equal(resetWindow('NA', start - 1, reset).next, start)
  }
  assert.equal(resetWindow('EU', Date.parse('2026-10-25T02:00Z'), 'daily').next, Date.parse('2026-10-26T00:00Z'))
})

test('suggested activities reflect the different quest and shrine limits', () => {
  const task = (id) => standardTasks.find((x) => x.id === id)
  assert.equal(new Set(standardTasks.map((t) => t.id)).size, standardTasks.length)
  assert.equal(task('garmoth').reset, 'thursday')
  assert.equal(task('garmoth').target, 3)
  assert.equal(task('shrine-party').target, 5)
  assert.equal(task('shrine-solo').reset, 'sunday')
  assert.equal(standardTasks.filter((t) => t.id.startsWith('morning-')).length, 4)
})

test('checkmarks are scoped to a period and counts are clamped', () => {
  const at = Date.parse('2026-12-31T00:00Z')
  const task = standardTasks.find((t) => t.id === 'garmoth')
  assert.equal(taskProgress(task, at), 0)
  const inProgress = recordProgress(task, at, 2)
  assert.equal(taskProgress(inProgress, at), 2)
  assert.equal(taskProgress(inProgress, at + 7 * day), 0)
  assert.equal(taskProgress(recordProgress(task, at, 999), at), 3)
  assert.equal(taskProgress(recordProgress(task, at, -1), at), 0)
  assert.equal(taskProgress(recordProgress(task, at, NaN), at), 0)
  const edited = editTask(inProgress, { ...inProgress, name: '  Garmoth  ', target: 1 })
  assert.equal(edited.progress, 1)
  assert.equal(edited.name, 'Garmoth')
  assert.equal(edited.boss, 'Garmoth')
  assert.equal(editTask(inProgress, { ...inProgress, reset: 'sunday' }).period, null)
  assert.equal(task.progress, 0)
})

test('sorting by reset group preserves hidden items and restoration preserves custom work', () => {
  const tasks = [emptyTask('a', 'daily'), emptyTask('b', 'daily'), emptyTask('c', 'sunday'), emptyTask('d', 'daily')]
  const reordered = reorderTasks(tasks, ['a', 'd'], 'd', 'a')
  assert.deepEqual(
    reordered.map((t) => t.id),
    ['d', 'b', 'c', 'a'],
  )
  assert.equal(reorderTasks(tasks, ['a', 'c'], 'c', 'a'), tasks)
  assert.equal(reorderTasks(tasks, ['a', 'd'], 'c', 'a'), tasks)
  const altered = recordProgress(standardTasks[0], 1000, 1)
  const restored = restoreMissing([...tasks, altered])
  assert.equal(restored.length, tasks.length + standardTasks.length)
  assert.equal(restored.find((t) => t.id === altered.id).progress, 1)
  assert.deepEqual(restoreMissing(restored), restored)
})
