#!/usr/bin/env node
// Run from the project root. Only the installed copy is used by the login service.
import { spawn, spawnSync } from 'node:child_process'
import { isUtf8 } from 'node:buffer'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, rmSync, watch } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const target = 'https://github.com/Ludwiguwo/chronicallycronline.git'
const self = fileURLToPath(import.meta.url)
const roots = new Set(['src', 'server', 'worker', 'tests', 'docs', 'public', 'assets', 'migrations', 'scripts'])
const topFiles = new Set([
  'package.json',
  'package-lock.json',
  'index.html',
  'tsconfig.json',
  'vite.config.ts',
  'wrangler.jsonc',
  'README.md',
  'DESIGN.md',
  'PRODUCT.md',
  'cronline',
  '.gitignore',
  '.gitattributes',
  '.prettierrc.json',
  '.prettierignore',
])
const privateName =
  /(^|[./_-])(private|secrets?|credentials?|passwords?|tokens?|cookies?|session[-_]?storage|local[-_]?storage|backups?|dumps?|exports?|screenshots?|captures?|id_rsa|id_ed25519|\.env|\.dev\.vars)([./_-]|$)/i
const privateValue =
  /(?:cf[au]t_[a-z0-9_-]{24,}|gh[pousr]_[a-z0-9_]{28,}|github_pat_[a-z0-9_]{25,}|(?:AKIA|ASIA)[A-Z0-9]{16}|-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|https?:\/\/[^\s/:@]+:[^\s/@]+@|(?:CLOUDFLARE_API_TOKEN|DISCORD_CLIENT_SECRET|DISCORD_MARKET_BOT_TOKEN|GITHUB_TOKEN|GH_TOKEN|AWS_SECRET_ACCESS_KEY)\s*['"]?\s*[:=]\s*['"]?[a-zA-Z0-9_.+-]{12,})/i
const list = (buffer) => buffer.toString().split('\0').filter(Boolean)
const seconds = 1000
const minutes = 60 * seconds

export class Paused extends Error {}
export class Retry extends Error {}

export function allowed(path, tracked = false) {
  if (topFiles.has(path)) return true
  const parts = path.split('/')
  if (
    !roots.has(parts[0]) ||
    /^(docs\/reference|public\/(docs|market-data)|server\/snapshots\/localized\.json\.gz)(\/|$)/i.test(path)
  )
    return false
  if (
    parts.some(
      (x) =>
        !x || x.startsWith('.') || /^(node_modules|dist|coverage|test-results|playwright-report|tmp|temp)$/i.test(x),
    )
  )
    return false
  if (/[\x00-\x1f\\]/.test(path)) return false
  if (!tracked && privateName.test(path)) return false
  if (/\.(?:mjs|js|cjs|tsx?|jsx|css|html|jsonc?|md|webmanifest|sh|svg)$/i.test(path)) return true
  if (/^(public|assets)\/.+\.(webp|png|jpe?g|woff2?|ico)$/i.test(path)) return true
  if (/^server\/market\/snapshots\/[\w-]+\.json\.gz$/.test(path)) return true
  return /^migrations\/\d+_[\w-]+\.sql$/.test(path)
}

function validate(path, bytes) {
  if (privateValue.test(bytes.toString('latin1')))
    throw new Paused('Possible credential in ' + path + '. Review before publishing.')
  if (/\.webp$/i.test(path) && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP')
    return
  if (/\.png$/i.test(path) && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return
  if (/\.jpe?g$/i.test(path) && bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return
  if (/\.woff2?$/i.test(path) && /^wOF[F2]$/.test(bytes.toString('ascii', 0, 4))) return
  if (/\.ico$/i.test(path) && bytes.subarray(0, 4).toString('hex') === '00000100') return
  if (/\.json\.gz$/.test(path) && bytes.subarray(0, 2).toString('hex') === '1f8b') return
  if (bytes.includes(0) || !isUtf8(bytes)) throw new Paused('Unrecognized binary file in ' + path)
}

function run(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, { maxBuffer: 128 * 1024 * 1024, timeout: 2 * minutes, ...options })
  if (r.error || r.status !== 0) {
    const reason = r.error?.code || 'exit ' + r.status
    throw new Retry(
      cmd + ' ' + args[0] + ' failed (' + reason + '). Check network, authentication and repository access.',
    )
  }
  return r.stdout
}

function checkRelease(folder) {
  // Avoid carrying any deployment credentials into the build or tests.
  const env = {
    PATH: process.env.PATH,
    HOME: folder,
    TZ: 'Europe/Vienna',
    LANG: 'C.UTF-8',
    CI: 'true',
    npm_config_cache: join(homedir(), '.npm'),
    PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH || join(homedir(), '.cache', 'ms-playwright'),
    WRANGLER_SEND_METRICS: 'false',
  }
  const tests = readdirSync(join(folder, 'tests/worker'))
    .filter((f) => f.endsWith('.test.mjs'))
    .map((f) => 'tests/worker/' + f)
  const checks = [
    ['npm', 'ci', '--ignore-scripts', '--no-fund', '--no-audit', '--prefer-offline'],
    ['npm', 'run', 'build:client'],
    ['npm', 'test'],
    [process.execPath, '--test', ...tests],
    ['./node_modules/.bin/wrangler', 'deploy', '--dry-run', '--config', 'wrangler.jsonc'],
  ]
  for (const [command, ...args] of checks) {
    console.log('Checking', command, ...args)
    const result = spawnSync(command, args, { cwd: folder, env, timeout: 10 * minutes, maxBuffer: 16 * 1024 * 1024 })
    if (result.status !== 0 || result.error) {
      // Only report failing test titles or build locations. Test fixtures can contain personal data.
      const lines = (String(result.stdout) + '\n' + String(result.stderr)).split('\n')
      const details = lines.filter(
        (s) => /^(✖|not ok |.*error TS\d+:|npm error code )/.test(s) && !privateValue.test(s),
      )
      for (const line of details.slice(0, 5)) console.error(line.slice(0, 180))
      const ErrorType =
        args[0] === 'ci' && lines.some((s) => /EAI_AGAIN|ENOTFOUND|ECONNRESET|ETIMEDOUT/.test(s)) ? Retry : Paused
      throw new ErrorType('Checks stopped at ' + command + ' ' + args.join(' ') + '. No push. A new edit will retry.')
    }
  }
}

export function publish({ root = process.cwd(), remote = target, check = checkRelease } = {}) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GH_PROMPT_DISABLED: '1', GIT_OPTIONAL_LOCKS: '0' }
  const git = (args, opts = {}) => run('git', args, { cwd: root, env, ...opts })
  const read = (...args) => git(args).toString().trim()
  const ref = 'refs/heads/main'
  if (read('rev-parse', '--show-toplevel') !== root) throw new Paused('Unexpected working directory.')
  function safeState() {
    if (read('rev-parse', '--abbrev-ref', 'HEAD') !== 'main') throw new Paused('Only main publishes.')
    if (
      read('remote', 'get-url', '--all', 'origin') !== remote ||
      read('remote', 'get-url', '--push', '--all', 'origin') !== remote
    )
      throw new Paused('Origin changed. No push.')
    const dotGit = read('rev-parse', '--absolute-git-dir')
    if (
      [
        'MERGE_HEAD',
        'CHERRY_PICK_HEAD',
        'REVERT_HEAD',
        'BISECT_LOG',
        'rebase-apply',
        'rebase-merge',
        'sequencer',
        'index.lock',
      ].some((p) => existsSync(join(dotGit, p)))
    )
      throw new Retry('Git is busy. Waiting for the repository to be ready.')
    if (read('diff', '--cached', '--name-only', '--no-renames'))
      throw new Paused('Staged changes are reserved for a manual commit.')
    return read('rev-parse', 'HEAD')
  }
  function changes() {
    const records = list(git(['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all']))
    const paths = []
    for (const entry of records) {
      const code = entry.slice(0, 2),
        path = entry.slice(3)
      if (!['??', ' M', ' D'].includes(code)) throw new Paused('Git has staged changes or conflicts.')
      if (!allowed(path, code !== '??')) {
        if (code !== '??') throw new Paused('Review this tracked file manually: ' + path)
        continue
      }
      if (code !== ' D' && !lstatSync(join(root, path)).isFile()) throw new Paused('Not a regular file: ' + path)
      paths.push(path)
    }
    return paths
  }
  const head = safeState()
  const paths = changes()
  if (!paths.length && head === read('rev-parse', 'refs/remotes/origin/main')) return 'clean'
  git(['fetch', '--no-tags', '--no-recurse-submodules', 'origin', 'refs/heads/main:refs/remotes/origin/main'])
  const base = read('rev-parse', 'refs/remotes/origin/main')
  if (read('merge-base', base, head) !== base)
    throw new Paused('GitHub has moved ahead. Reconcile main before publishing.')
  if (!paths.length && head === base) return 'clean'
  const tmp = mkdtempSync(join(tmpdir(), 'cronline-publish-'))
  try {
    const index = (...args) => git(args, { env: { ...env, GIT_INDEX_FILE: join(tmp, 'index') } })
    function snapshot(files) {
      index('read-tree', head)
      if (files.length)
        git(['--literal-pathspecs', 'add', '-A', '--pathspec-from-file=-', '--pathspec-file-nul'], {
          env: { ...env, GIT_INDEX_FILE: join(tmp, 'index') },
          input: files.join('\0') + '\0',
        })
      return index('write-tree').toString().trim()
    }
    const tree = snapshot(paths)
    if (tree === read('rev-parse', base + '^{tree}') && head === base) return 'clean'
    function inspect(parent, candidate) {
      const names = list(git(['diff', '--no-renames', '--name-only', '-z', parent, candidate]))
      const table = new Map(
        list(git(['ls-tree', '-r', '-z', candidate])).map((line) => {
          const tab = line.indexOf('\t')
          return [line.slice(tab + 1), line.slice(0, tab).split(' ')]
        }),
      )
      const known = new Set(list(git(['ls-tree', '-r', '--name-only', '-z', parent])))
      if (names.filter((p) => !table.has(p)).length > Math.max(25, known.size / 10))
        throw new Paused('Large deletion requires review.')
      for (const path of names) {
        if (!allowed(path, known.has(path))) throw new Paused('Not a publishable path: ' + path)
        if (!table.has(path)) continue
        const [mode, kind, oid] = table.get(path)
        if (kind !== 'blob' || !['100644', '100755'].includes(mode))
          throw new Paused('Cannot automatically publish links or submodules.')
        validate(path, git(['cat-file', 'blob', oid]))
      }
    }
    for (const sha of read('rev-list', base + '..' + head)
      .split('\n')
      .filter(Boolean))
      inspect(sha + '^', sha)
    inspect(head, tree)
    const folder = join(tmp, 'build')
    mkdirSync(folder)
    index('checkout-index', '--all', '--prefix=' + folder + '/')
    console.log('Checking a separate copy of', paths.length, 'saved changes on', head.slice(0, 12))
    check(folder)
    if (safeState() !== head || snapshot(changes()) !== tree)
      throw new Retry('New edits arrived. Rechecking the latest copy.')
    if (read('ls-remote', '--exit-code', 'origin', ref).split('\t')[0] !== base)
      throw new Retry('GitHub changed during the checks.')
    let commit = head
    if (tree !== read('rev-parse', head + '^{tree}')) {
      const patch = index('diff', '--cached', '--binary', '--full-index', '--no-renames', '--no-ext-diff', head)
      // Apply only the tested bytes to the index. Never write into source files.
      if (safeState() !== head) throw new Retry('The branch moved during validation.')
      git(['apply', '--cached', '--whitespace=nowarn', '-'], { input: patch })
      if (read('write-tree') !== tree || read('rev-parse', 'HEAD') !== head)
        throw new Paused('The index changed. Review staged files.')
      const areas = [...new Set(paths.map((p) => (p.startsWith('src/features/') ? p.split('/')[2] : p.split('/')[0])))]
      const title = 'Publish ' + areas.slice(0, 4).join(', ') + (areas.length > 4 ? ' and related changes' : ' updates')
      git([
        'commit',
        '-m',
        title,
        '-m',
        'Checked the production build, application tests and Cloudflare Worker locally.',
      ])
      commit = read('rev-parse', 'HEAD')
      if (read('rev-parse', commit + '^') !== head || read('rev-parse', commit + '^{tree}') !== tree)
        throw new Retry('The commit changed during validation.')
    }
    if (safeState() !== commit) throw new Retry('A different commit is now checked out.')
    git(['-c', 'push.followTags=false', 'push', '--porcelain', 'origin', commit + ':' + ref])
    console.log('Pushed', commit, 'to main. GitHub Actions will check the release and verify production.')
    return commit
  } finally {
    rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
  }
}

export function watchProject(root, quietFor, onReady) {
  const handles = new Map()
  let timer,
    retry = quietFor,
    pending = false,
    running = false,
    closed = false,
    rescan
  const arm = (delay) => {
    clearTimeout(timer)
    if (!closed) timer = setTimeout(start, delay)
  }
  function changed() {
    pending = true
    retry = quietFor
    arm(quietFor)
  }
  async function start() {
    if (running || closed) return
    pending = false
    running = true
    let code
    try {
      code = await onReady()
    } finally {
      running = false
    }
    if (pending) arm(quietFor)
    else if (code === 75) {
      arm(retry)
      retry = Math.min(15 * minutes, retry * 2)
    }
  }
  function scan() {
    const seen = new Set()
    function add(dir) {
      const absolute = join(root, dir)
      const st = lstatSync(absolute, { throwIfNoEntry: false })
      if (!st?.isDirectory()) return
      seen.add(dir)
      if (handles.get(dir)?.inode !== st.ino) {
        handles.get(dir)?.watcher.close()
        const watcher = watch(absolute, (type, name) => {
          if (dir === '.git' || dir === '.git/refs/heads') {
            if (['main', 'HEAD', 'index', 'MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD'].includes(name)) changed()
            return
          }
          if (name && !dir && !roots.has(name) && !topFiles.has(name)) return
          if (name && dir === 'docs' && name === 'reference') return
          if (name?.startsWith('.') && (dir || !topFiles.has(name))) return
          if (type === 'rename') {
            clearTimeout(rescan)
            rescan = setTimeout(scan, Math.min(250, quietFor))
          }
          changed()
        })
        handles.set(dir, { watcher, inode: st.ino })
      }
      if (!dir || dir.startsWith('.git')) return
      for (const entry of readdirSync(absolute, { withFileTypes: true })) {
        if (
          !entry.isDirectory() ||
          entry.name.startsWith('.') ||
          ['node_modules', 'dist', 'coverage', 'test-results', 'playwright-report'].includes(entry.name)
        )
          continue
        if (dir === 'docs' && entry.name === 'reference') continue
        add(join(dir, entry.name))
      }
    }
    for (const dir of ['', ...roots, '.git', '.git/refs/heads']) add(dir)
    for (const [dir, value] of handles) {
      if (!seen.has(dir)) {
        value.watcher.close()
        handles.delete(dir)
      }
    }
  }
  scan()
  changed() // also pick up edits saved while the computer was offline
  return () => {
    closed = true
    clearTimeout(timer)
    clearTimeout(rescan)
    for (const { watcher } of handles.values()) watcher.close()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === self) {
  process.umask(0o077)
  if (process.argv[2] === '--watch') {
    console.log('Watching main. Saved edits are checked after two quiet minutes.')
    watchProject(
      process.cwd(),
      2 * minutes,
      () =>
        new Promise((resolve) => {
          const job = spawn(process.execPath, [self, '--once'], { stdio: 'inherit' })
          job.once('exit', (code) => resolve(code ?? 75))
          job.once('error', () => resolve(75))
        }),
    )
  } else if (process.argv[2] === '--once') {
    try {
      if (publish() === 'clean') console.log('No new release to publish.')
    } catch (error) {
      console.error(error.message)
      process.exitCode = error instanceof Paused ? 2 : 75
    }
  } else {
    console.error('Use --watch for the login service or --once to check and publish now.')
    process.exitCode = 64
  }
}
