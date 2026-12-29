import type { Boss, Reset } from './schedule'

export type Task = {
  id: string
  name: string
  note: string
  reset: Reset
  target: number
  boss?: Boss
  progress: number
  period: number | null
}

export type TaskFields = Pick<Task, 'name' | 'note' | 'reset' | 'target'>

export const emptyTask = (id: string, reset: Reset): Task => ({
  id,
  name: '',
  note: '',
  reset,
  target: 1,
  progress: 0,
  period: null,
})

function preset(id: string, name: string, note: string, reset: Reset = 'daily', target = 1, boss?: Boss): Task {
  const item = { ...emptyTask(id, reset), name, note, target }
  return boss ? { ...item, boss } : item
}

export const standardTasks: Task[] = [
  preset('login', 'Collect login rewards', 'Check attendance rewards and your Black Spirit’s Safe.'),
  preset('challenges', 'Claim daily challenges', 'Open Challenges (Y) for available rewards.'),
  preset('imperial', 'Imperial crafting delivery', 'Turn in your cooking or alchemy boxes.'),
  preset('quests', 'Complete daily quests', 'Review your recurring quests (O).'),
  preset('garmoth', 'Garmoth loot', 'Claim the region quest reward.', 'thursday', 3, 'Garmoth'),
  preset('rawr', 'Rawr-Rawr loot', 'Complete the weekly hunting boss quest.', 'thursday', 1, 'Rawr-Rawr'),
  ...(['Bulgasal', 'Golden Pig King', 'Sangoon', 'Uturi'] as const).map((boss) =>
    preset(
      'morning-' + boss.toLowerCase().replaceAll(' ', '-'),
      boss + ' loot',
      'Claim the Morning Light region reward.',
      'thursday',
      1,
      boss,
    ),
  ),
  preset('shrine-solo', 'Black Shrine · Solo', 'Donghae boss clears.', 'sunday', 5),
  preset('shrine-party', 'Black Shrine · Party', 'Hwanghae boss clears.', 'sunday', 5),
]

export function taskProgress(item: Task, start: number) {
  return item.period === start ? Math.max(0, Math.min(item.target, item.progress)) : 0
}

export function recordProgress(item: Task, start: number, progress: number): Task {
  const next = Number.isFinite(progress) ? Math.trunc(progress) : 0
  return { ...item, period: start, progress: Math.max(0, Math.min(next, item.target)) }
}

export function editTask(item: Task, fields: TaskFields): Task {
  const changed = {
    ...item,
    name: fields.name.trim(),
    note: fields.note.trim(),
    reset: fields.reset,
    target: Number.isFinite(fields.target) ? Math.max(1, Math.min(99, Math.floor(fields.target))) : 1,
  }
  if (changed.reset !== item.reset) return { ...changed, progress: 0, period: null }
  return { ...changed, progress: Math.min(item.progress, changed.target) }
}

/** Keep other periods and any hidden tasks at the same positions. */
export function reorderTasks(tasks: Task[], visibleIds: string[], active: string, over: string) {
  const from = visibleIds.indexOf(active),
    to = visibleIds.indexOf(over)
  if (from < 0 || to < 0 || from === to) return tasks
  const allowed = new Set(visibleIds)
  const rows = tasks.filter((t) => allowed.has(t.id))
  if (rows.length !== visibleIds.length || rows.some((t, i) => t.id !== visibleIds[i] || t.reset !== rows[0].reset))
    return tasks
  rows.splice(to, 0, rows.splice(from, 1)[0])
  let index = 0
  return tasks.map((t) => (allowed.has(t.id) ? rows[index++] : t))
}

export function restoreMissing(tasks: Task[]) {
  const existing = new Set(tasks.map((t) => t.id))
  return [...tasks, ...standardTasks.filter((t) => !existing.has(t.id))]
}
