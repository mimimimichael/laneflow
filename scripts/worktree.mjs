#!/usr/bin/env node
// Worktrees live inside the repository, in .worktrees/<branch>, and are
// gitignored. See "Git workflow" in CONTRIBUTING.md.
//
// Usage:
//   node scripts/worktree.mjs new <type>/<slug> [--base <ref>] [--no-install]
//   node scripts/worktree.mjs remove <branch> [--force]
//   node scripts/worktree.mjs clean [--dry-run]

import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, readdirSync, rmdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

const TYPES = ['feat', 'fix', 'docs', 'refactor', 'test', 'perf', 'chore', 'ci', 'proposal']
const BRANCH = new RegExp(`^(${TYPES.join('|')})/[a-z0-9][a-z0-9._-]*$`)
const USAGE = `Usage:
  pnpm worktree new <type>/<slug> [--base <ref>] [--no-install]
  pnpm worktree remove <branch> [--force]
  pnpm worktree clean [--dry-run]

Branch types: ${TYPES.join(', ')}`

function fail(message) {
  console.error(`error: ${message}`)
  process.exit(1)
}

function git(args, options = {}) {
  const output = execFileSync('git', args, { encoding: 'utf8', ...options })
  return typeof output === 'string' ? output.trim() : ''
}

function tryGit(args, options = {}) {
  try {
    return git(args, options)
  } catch {
    return null
  }
}

/** The main worktree: git lists it first, whichever worktree we run from. */
function mainRoot() {
  const first = git(['worktree', 'list', '--porcelain'])
    .split('\n')
    .find((line) => line.startsWith('worktree '))
  if (!first) fail('not inside a git repository')
  return first.slice('worktree '.length)
}

function listWorktrees() {
  const list = []
  let current = null
  for (const line of git(['worktree', 'list', '--porcelain']).split('\n')) {
    if (line.startsWith('worktree ')) {
      current = { path: line.slice('worktree '.length), branch: null, detached: false }
      list.push(current)
    } else if (line === 'detached' && current) {
      current.detached = true
    } else if (line.startsWith('branch ') && current) {
      current.branch = line.slice('branch '.length).replace(/^refs\/heads\//, '')
    }
  }
  return list
}

function isClean(path) {
  return git(['-C', path, 'status', '--porcelain']) === ''
}

function isMerged(branch) {
  return tryGit(['merge-base', '--is-ancestor', branch, 'main']) !== null
}

function branchExists(branch) {
  return (
    tryGit(['show-ref', '--verify', '--quiet', `refs/heads/${branch}`]) !== null ||
    tryGit(['show-ref', '--verify', '--quiet', `refs/remotes/origin/${branch}`]) !== null
  )
}

/** Untracked, ignored .env files do not travel to a new worktree; copy them. */
function copyEnvFiles(root, path) {
  for (const name of readdirSync(root)) {
    if (name !== '.env' && !name.startsWith('.env.')) continue
    if (!statSync(join(root, name)).isFile()) continue
    if (tryGit(['-C', root, 'check-ignore', '-q', name]) === null) continue
    cpSync(join(root, name), join(path, name))
  }
}

function create(branch, flags) {
  if (!BRANCH.test(branch)) {
    fail(`invalid branch name "${branch}". Use <type>/<slug> with a type of: ${TYPES.join(', ')}`)
  }
  const root = mainRoot()
  const path = join(root, '.worktrees', branch)
  if (existsSync(path)) fail(`worktree already exists: ${path}`)

  console.log('Fetching origin...')
  git(['fetch', 'origin', '--prune'], { stdio: 'inherit' })
  if (branchExists(branch)) fail(`branch already exists: ${branch}`)

  const base = flags.base ?? 'origin/main'
  git(['worktree', 'add', '--no-track', '-b', branch, path, base], { stdio: 'inherit' })
  copyEnvFiles(root, path)

  if (!flags['no-install']) {
    console.log('Installing dependencies...')
    try {
      execFileSync('pnpm', ['install'], { cwd: path, stdio: 'inherit' })
    } catch {
      console.warn('warning: pnpm install failed; run it yourself in the new worktree')
    }
  }

  const shown = relative(process.cwd(), path) || '.'
  console.log(`\nCreated ${shown} on ${branch}`)
  console.log(`Next: cd ${shown} && pnpm build`)
}

function removeWorktree(worktree, force) {
  const args = ['worktree', 'remove', ...(force ? ['--force'] : []), worktree.path]
  git(args, { stdio: 'inherit' })
  // Remove now-empty .worktrees/<type> directories, but never .worktrees itself.
  const stop = join(mainRoot(), '.worktrees')
  for (let dir = dirname(worktree.path); dir.startsWith(stop) && dir !== stop; dir = dirname(dir)) {
    try {
      rmdirSync(dir)
    } catch {
      break
    }
  }
  if (worktree.branch) {
    // Merged into main was checked above, even if the main checkout is on another branch.
    git(['branch', '-D', worktree.branch], { stdio: 'inherit' })
  }
  console.log(`Removed ${worktree.branch ?? worktree.path}`)
}

function remove(target, flags) {
  const worktrees = listWorktrees()
  const resolved = join(process.cwd(), target)
  const worktree = worktrees.find(
    (candidate) =>
      candidate.branch === target || candidate.path === target || candidate.path === resolved,
  )
  if (!worktree) fail(`no worktree for "${target}"`)
  if (worktree === worktrees[0]) fail('refusing to remove the main worktree')

  if (!flags.force) {
    if (!isClean(worktree.path))
      fail(`worktree has uncommitted changes: ${worktree.path} (use --force)`)
    if (worktree.branch && !isMerged(worktree.branch)) {
      fail(`branch ${worktree.branch} is not merged into main (use --force)`)
    }
  }
  removeWorktree(worktree, flags.force)
}

function clean(flags) {
  git(['worktree', 'prune'])
  const [, ...linked] = listWorktrees()
  let removed = 0
  for (const worktree of linked) {
    if (worktree.detached || !worktree.branch) continue
    if (!isClean(worktree.path)) {
      console.log(`skip ${worktree.branch}: uncommitted changes`)
      continue
    }
    if (!isMerged(worktree.branch)) {
      console.log(`skip ${worktree.branch}: not merged into main`)
      continue
    }
    if (flags['dry-run']) {
      console.log(`would remove ${worktree.branch} at ${worktree.path}`)
      continue
    }
    removeWorktree(worktree, false)
    removed += 1
  }
  if (!flags['dry-run']) {
    console.log(removed === 0 ? 'Nothing to clean.' : `Removed ${removed} worktree(s).`)
  }
}

function parseFlags(args) {
  const flags = {}
  const rest = []
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    if (arg === '--force' || arg === '--no-install' || arg === '--dry-run') {
      flags[arg.slice(2)] = true
    } else if (arg === '--base') {
      const value = args[i + 1]
      if (!value) fail('--base needs a ref')
      flags.base = value
      i += 1
    } else if (arg.startsWith('--')) {
      fail(`unknown option ${arg}`)
    } else {
      rest.push(arg)
    }
  }
  return { flags, rest }
}

const [command, ...args] = process.argv.slice(2)
const { flags, rest } = parseFlags(args)

if (command === 'new') {
  if (rest.length !== 1) fail(USAGE)
  create(rest[0], flags)
} else if (command === 'remove') {
  if (rest.length !== 1) fail(USAGE)
  remove(rest[0], flags)
} else if (command === 'clean') {
  if (rest.length !== 0) fail(USAGE)
  clean(flags)
} else {
  console.error(USAGE)
  process.exit(command ? 1 : 0)
}
