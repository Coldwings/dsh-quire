#!/usr/bin/env node

/**
 * Repository-level documentation and ADR checks.
 *
 * Hard gates fail the command. Advisory notes print but do not fail; the pull
 * request thread must record a disposition for each advisory (fixed or waived).
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const errors = []
const warnings = []

function fail(message) {
  errors.push(message)
}

function advise(message) {
  warnings.push(message)
}

function read(relativePath) {
  return readFileSync(join(root, relativePath), 'utf8')
}

function requireFile(relativePath) {
  if (!existsSync(join(root, relativePath))) {
    fail(`missing required file: ${relativePath}`)
  }
}

const required = [
  'README.md',
  'LICENSE',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'CODE_OF_CONDUCT.md',
  'GOVERNANCE.md',
  'AGENTS.md',
  'CLAUDE.md',
  '.cursorrules',
  'DESIGN.md',
  'docs/README.md',
  'docs/result-contract.md',
  'docs/security-model.md',
  'docs/adr/README.md',
  'docs/adr/template.md',
  '.github/PULL_REQUEST_TEMPLATE.md',
  '.github/ISSUE_TEMPLATE/bug_report.yml',
  '.github/ISSUE_TEMPLATE/feature_request.yml',
  '.github/ISSUE_TEMPLATE/adr_proposal.yml',
  '.github/ISSUE_TEMPLATE/config.yml',
  '.github/workflows/ci.yml',
]

for (const path of required) requireFile(path)

const license = read('LICENSE')
if (!license.includes('MIT License')) fail('LICENSE is not the MIT license')
if (!license.includes('Copyright (c) 2026 Coldwings')) {
  fail('LICENSE copyright line is missing or unexpected')
}

let packageJson
try {
  packageJson = JSON.parse(read('package.json'))
} catch (error) {
  fail(`package.json is not valid JSON: ${error.message}`)
}
if (packageJson) {
  if (packageJson.name !== 'dsh-quire') fail('package.json name must be dsh-quire')
  if (packageJson.license !== 'MIT') fail('package.json license must be MIT')
  if (!Array.isArray(packageJson.files) || !packageJson.files.includes('docs')) {
    fail('package.json files must include docs')
  }
}

// --- ADRs -----------------------------------------------------------------

const adrDir = join(root, 'docs', 'adr')
const indexText = read('docs/adr/README.md')
const indexRows = []
const indexPattern = /^\|\s*\[(\d{4})\]\(([^)]+)\)\s*\|\s*(.*?)\s*\|\s*([^|]+?)\s*\|\s*$/gm
for (const match of indexText.matchAll(indexPattern)) {
  indexRows.push({
    number: match[1],
    link: match[2],
    title: match[3],
    status: match[4].trim(),
  })
}

const adrFiles = readdirSync(adrDir)
  .filter(name => /^\d{4}-[a-z0-9-]+\.md$/.test(name))
  .sort()

if (adrFiles.length === 0) fail('no ADR files found under docs/adr')
if (indexRows.length !== adrFiles.length) {
  fail(`ADR index has ${indexRows.length} rows but ${adrFiles.length} ADR files exist`)
}

const indexByNumber = new Map()
for (const row of indexRows) {
  if (indexByNumber.has(row.number)) fail(`duplicate ADR index row: ${row.number}`)
  indexByNumber.set(row.number, row)
  const expectedFile = row.link.replace(/^\.\//, '')
  if (!adrFiles.includes(expectedFile)) {
    fail(`ADR index row ${row.number} points to a missing file: ${row.link}`)
  }
}

const seenNumbers = new Set()
for (const file of adrFiles) {
  const number = file.slice(0, 4)
  if (seenNumbers.has(number)) fail(`duplicate ADR number: ${number}`)
  seenNumbers.add(number)
  const row = indexByNumber.get(number)
  if (!row) {
    fail(`ADR file is missing from the index: ${file}`)
    continue
  }
  if (!row.link.endsWith(file)) {
    fail(`ADR index link ${row.link} does not match file ${file}`)
  }

  const text = read(join('docs/adr', file))
  const header = text.split('\n', 1)[0]
  if (!new RegExp(`^# ADR-${number}: \\S`).test(header)) {
    fail(`${file}: first line must be "# ADR-${number}: <title>"`)
  }

  const statusMatch = text.match(/^- Status:\s*(proposed|accepted|rejected|superseded by ADR-\d{4})\s*$/m)
  const dateMatch = text.match(/^- Date:\s*(\d{4}-\d{2}-\d{2})\s*$/m)
  const supersedesMatch = text.match(/^- Supersedes:\s*(.+?)\s*$/m)
  const bindsMatch = text.match(/^- Binds:\s*(.+?)\s*$/m)
  if (!statusMatch) fail(`${file}: missing or invalid "- Status:" line`)
  if (!dateMatch) fail(`${file}: missing or invalid "- Date:" line`)
  if (!supersedesMatch) fail(`${file}: missing "- Supersedes:" line`)
  if (!bindsMatch) fail(`${file}: missing "- Binds:" line`)
  for (const section of ['Context', 'Decision', 'Consequences', 'Alternatives considered']) {
    if (!new RegExp(`^## ${section}\\s*$`, 'm').test(text)) {
      fail(`${file}: missing "## ${section}" section`)
    }
  }
  if (statusMatch && row.status !== statusMatch[1]) {
    fail(`${file}: index status "${row.status}" does not match file status "${statusMatch[1]}"`)
  }
  const supersededBy = statusMatch?.[1].match(/^superseded by ADR-(\d{4})$/)
  if (supersededBy) {
    const target = indexByNumber.get(supersededBy[1])
    if (!target) fail(`${file}: superseded by unknown ADR-${supersededBy[1]}`)
    else if (!target.link) fail(`${file}: superseded target ADR-${supersededBy[1]} has no link`)
  }
}

const numbers = [...seenNumbers].map(Number).sort((a, b) => a - b)
for (let index = 0; index < numbers.length; index += 1) {
  if (numbers[index] !== index + 1) {
    fail(`ADR numbers must be sequential without gaps; found ${numbers.join(', ')}`)
    break
  }
}

// Advisory: every non-superseded ADR should be cited by a current-law document.
const currentLaw = [
  'README.md',
  'DESIGN.md',
  'AGENTS.md',
  'docs/result-contract.md',
  'docs/security-model.md',
].map(path => read(path)).join('\n')
for (const row of indexRows) {
  if (row.status.startsWith('superseded')) continue
  if (!currentLaw.includes(`ADR-${row.number}`)) {
    advise(`ADR-${row.number} is not back-referenced from current-law documentation`)
  }
}

// --- tracked data ----------------------------------------------------------

try {
  const tracked = execFileSync('git', ['-c', `safe.directory=${root}`, 'ls-files', '-z'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).split('\0').filter(Boolean)
  for (const path of tracked) {
    if (path.startsWith('.quire/') || path === '.quire') {
      fail(`result data must not be tracked: ${path}`)
    }
    if (path.startsWith('node_modules/') || path.startsWith('dist/') || path.startsWith('coverage/')) {
      fail(`generated directory must not be tracked: ${path}`)
    }
  }
} catch (error) {
  advise(`could not inspect tracked files with git: ${error.message}`)
}

// --- relative Markdown links ----------------------------------------------

const markdownFiles = [
  'README.md',
  'DESIGN.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'CODE_OF_CONDUCT.md',
  'GOVERNANCE.md',
  'AGENTS.md',
  'CLAUDE.md',
  'docs/README.md',
  'docs/result-contract.md',
  'docs/security-model.md',
  'docs/adr/README.md',
  ...adrFiles.map(name => join('docs/adr', name)),
]

for (const file of markdownFiles) {
  const text = read(file)
  for (const match of text.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    let target = match[1].replace(/^<|>$/g, '')
    if (/^(https?:|mailto:|#|\/)/i.test(target)) continue
    target = target.split('#')[0]
    if (!target) continue
    const absolute = resolve(root, dirname(file), target)
    if (!existsSync(absolute)) {
      fail(`${file}: broken relative link: ${match[1]}`)
      continue
    }
    try {
      statSync(absolute)
    } catch {
      fail(`${file}: unreadable link target: ${match[1]}`)
    }
  }
}

// --- output ---------------------------------------------------------------

for (const warning of warnings) console.warn(`advisory: ${warning}`)
for (const error of errors) console.error(`error: ${error}`)

if (errors.length > 0) {
  console.error(`\ncheck-docs: ${errors.length} error(s), ${warnings.length} advisory note(s)`)
  process.exitCode = 1
} else {
  console.log(`check-docs: ok (${adrFiles.length} ADRs, ${warnings.length} advisory note(s))`)
}
