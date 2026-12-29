import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { allowed, publish, watchProject, Paused, Retry } from '../scripts/publish.mjs'

function project(t) {
  const parent = mkdtempSync(join(tmpdir(), 'publish-test-'))
  t.after(() => rmSync(parent, { recursive: true, force: true }))
  const root = join(parent, 'site'),
    remote = join(parent, 'origin.git')
  const cmd = (cwd, ...args) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  cmd(parent, 'init', '--bare', '-b', 'main', remote)
  cmd(parent, 'init', '-b', 'main', root)
  const git = (...args) => cmd(root, ...args)
  const live = (...args) => cmd(remote, ...args)
  const write = (path, data) => writeFileSync(join(root, path), data)
  git('config', 'user.name', 'Local test')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'commit.gpgsign', 'false')
  git('config', 'core.hooksPath', '/dev/null')
  git('remote', 'add', 'origin', remote)
  for (const name of ['src', 'public', 'docs/reference', 'tests']) mkdirSync(join(root, name), { recursive: true })
  write('src/start.ts', 'export const count = 1\n')
  write('src/remove.ts', 'this file should be removed\n')
  git('add', 'src')
  git('commit', '-m', 'Initial source')
  git('push', '-u', 'origin', 'main')
  const initial = live('rev-parse', 'main')
  return { root, remote, git, write, live, initial, run: (check = () => {}) => publish({ root, remote, check }) }
}

test('published files are exactly the tested snapshot, including additions, deletes and binary data', (t) => {
  const { root, run, git, live, write, initial } = project(t)
  write('src/start.ts', 'export const count = 2\n')
  write('src/added.ts', 'export const add = true\n')
  write('public/gear.png', Buffer.from('89504e470d0a1a0a00000000', 'hex'))
  rmSync(join(root, 'src/remove.ts'))
  for (const name of [
    '.env',
    '.dev.vars',
    'src/credentials.json',
    'docs/reference/screen.png',
    'public/backup.json',
    'src/local.sqlite',
  ])
    write(name, 'local fixture')
  const result = run((folder) => {
    assert.notEqual(root, folder)
    assert.equal(readFileSync(join(folder, 'src/added.ts'), 'utf8'), 'export const add = true\n')
    assert.deepEqual(readFileSync(join(folder, 'public/gear.png')), readFileSync(join(root, 'public/gear.png')))
    assert.equal(git('diff', '--cached', '--name-only'), '')
    assert.equal(live('rev-parse', 'main'), initial)
  })
  assert.equal(result, live('rev-parse', 'main'))
  assert.equal(result, git('rev-parse', 'HEAD'))
  assert.equal(live('rev-parse', 'main^'), initial)
  assert.deepEqual(live('ls-tree', '-r', '--name-only', 'main').split('\n'), [
    'public/gear.png',
    'src/added.ts',
    'src/start.ts',
  ])
  assert.equal(
    run(() => assert.fail('Unchanged work must not rebuild')),
    'clean',
  )
})

test('failed checks and edits arriving mid-build leave the index, branch and working files alone', (t) => {
  const { run, git, live, write, initial, root } = project(t)
  write('src/start.ts', 'draft\n')
  assert.throws(
    () =>
      run(() => {
        throw new Paused('Failed build')
      }),
    /Failed build/,
  )
  assert.throws(() => run(() => write('src/start.ts', 'newer edit\n')), Retry)
  assert.equal(readFileSync(join(root, 'src/start.ts'), 'utf8'), 'newer edit\n')
  assert.throws(() => run(() => write('src/another.ts', 'new file\n')), Retry)
  assert.equal(git('diff', '--cached', '--name-only'), '')
  assert.equal(git('rev-parse', 'HEAD'), initial)
  assert.equal(live('rev-parse', 'main'), initial)
  assert.equal(run(), live('rev-parse', 'main'))
})

test('manual staging and non-main branches are respected, completed main commits push once', (t) => {
  const { run, git, live, write, initial } = project(t)
  write('src/start.ts', 'approved\n')
  git('add', 'src/start.ts')
  assert.throws(() => run(), /Staged changes/)
  assert.equal(git('show', ':src/start.ts'), 'approved')
  git('commit', '-m', 'Manual commit')
  const manual = git('rev-parse', 'HEAD')
  git('switch', '-c', 'draft')
  assert.throws(() => run(), /Only main/)
  assert.equal(live('rev-parse', 'main'), initial)
  git('switch', 'main')
  assert.equal(run(), manual)
  assert.equal(live('rev-parse', 'main'), manual)
  assert.equal(run(), 'clean')
})

test('the publisher never overwrites newer work on GitHub', (t) => {
  const { run, git, live, write, initial, root, remote } = project(t)
  const other = join(root, '..', 'other')
  execFileSync('git', ['clone', '-q', remote, other])
  const there = (...args) => execFileSync('git', args, { cwd: other, stdio: 'ignore' })
  writeFileSync(join(other, 'src/theirs.ts'), 'their change\n')
  there('add', 'src/theirs.ts')
  there(
    '-c',
    'user.name=Other',
    '-c',
    'user.email=test@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-m',
    'Elsewhere',
  )
  write('src/start.ts', 'my change\n')
  assert.throws(() => run(() => there('push', 'origin', 'main')), /GitHub changed/)
  assert.throws(() => run(), /moved ahead/)
  assert.equal(git('rev-parse', 'HEAD'), initial)
  assert.equal(live('show', 'main:src/theirs.ts'), 'their change')
})

test('no links or obvious credentials are published, including secrets removed in later local commits', (t) => {
  const { run, git, write, live, initial, root } = project(t)
  const suspected = ['cf', 'ut_', 'a'.repeat(48)].join('')
  write('src/added.ts', 'const value = "' + suspected + '"\n')
  assert.throws(() => run(), /Possible credential/)
  rmSync(join(root, 'src/added.ts'))
  symlinkSync('start.ts', join(root, 'src/link.ts'))
  assert.throws(() => run(), /regular file/)
  rmSync(join(root, 'src/link.ts'))
  write('src/start.ts', suspected)
  git('commit', '-am', 'Temporary')
  write('src/start.ts', 'removed\n')
  git('commit', '-am', 'Removed')
  assert.throws(() => run(), /Possible credential/)
  assert.equal(live('rev-parse', 'main'), initial)
  assert.equal(allowed('docs/reference/planner/screen.png'), false)
  assert.equal(allowed('docs/sources/equipment-checks.json'), true)
  assert.equal(allowed('.github/workflows/production.yml'), false)
  assert.equal(allowed('src/.env.local'), false)
  assert.equal(allowed('server/.data/test.json'), false)
  assert.equal(allowed('src/../token.ts'), false)
})

test('watching catches offline edits and batches nested saves without watching private research or build output', async (t) => {
  const { root, write } = project(t)
  const finished = []
  const stop = watchProject(root, 90, async () => {
    finished.push(1)
    return 0
  })
  t.after(stop)
  async function until(count) {
    for (let i = 0; i < 100 && finished.length < count; i++) await wait(25)
    assert.equal(finished.length, count)
  }
  await until(1)
  mkdirSync(join(root, 'dist'))
  write('dist/index.html', 'ignored')
  write('docs/reference/screen.png', 'ignored')
  await wait(200)
  assert.equal(finished.length, 1)
  mkdirSync(join(root, 'src/nested'))
  write('src/nested/new.ts', 'one')
  write('src/nested/new.ts', 'two')
  await until(2)
  await wait(150)
  write('src/nested/new.ts', 'three')
  await until(3)
  await wait(180)
  assert.equal(finished.length, 3)
})
