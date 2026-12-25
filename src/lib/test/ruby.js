// Test helpers: load repo data, run the Ruby scripts, and parse what they print.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseYaml } from '../parse.js'

export const ROOT = resolve(fileURLToPath(import.meta.url), '../../../..')
const read = (p) => readFileSync(resolve(ROOT, p), 'utf8')

export const FIXTURE = resolve(ROOT, 'src/lib/test/frozen-week.yml')
export const loadWeek = (path) => parseYaml(read(path))
export const standing = parseYaml(read('data/standing.yml')).standing
export const huel = parseYaml(read('data/huel.yml')).huel
export const swaps = parseYaml(read('data/swaps.yml')).swaps
export const grocery = parseYaml(read('data/grocery.yml')).catalog

// The frozen week, the shared fixture and any real weeks.
export const weekPaths = [
  FIXTURE,
  resolve(ROOT, 'data/fixtures/test-week.yml'),
  ...readdirSync(resolve(ROOT, 'data/weeks')).filter((f) => f.endsWith('.yml')).map((f) => resolve(ROOT, 'data/weeks', f)),
]

// Writes an edited copy of the fixture to a temp file. Each edit must match once.
export function fixtureVariant(edits) {
  let text = read(FIXTURE)
  for (const [from, to] of edits) {
    if (text.split(from).length !== 2) throw new Error(`edit must match exactly once: ${from}`)
    text = text.replace(from, () => to)
  }
  const path = join(mkdtempSync(join(tmpdir(), 'week-')), 'week.yml')
  writeFileSync(path, text)
  return path
}

function ruby(script, ...args) {
  const r = spawnSync('ruby', [resolve(ROOT, 'scripts', script), ...args], { encoding: 'utf8' })
  if (r.error) throw r.error
  if (!r.stdout || r.stderr.includes('Error')) throw new Error(`${script} crashed: ${r.stderr}`)
  return r.stdout
}

const KEYS = { cal: 'calories', P: 'protein_g', F: 'fat_g', C: 'carbs_g', fib: 'fiber_g' }
function parseMacros(line) {
  const out = { partial: [] }
  for (const [, label, value, unknown] of line.matchAll(/\b(cal|P|F|C|fib) ([\d.]+)(\+\?)?/g)) {
    out[KEYS[label]] = Number(value)
    if (unknown) out.partial.push(KEYS[label])
  }
  return out
}

export function rubyValidate(path) {
  const out = ruby('validate.rb', path)
  const days = {}
  const batches = []
  let average = null
  for (const line of out.split('\n')) {
    if (/^\d{4}-\d\d-\d\d  cal /.test(line)) days[line.slice(0, 10)] = parseMacros(line)
    if (line.startsWith('WEEK AVG')) average = parseMacros(line.slice(line.indexOf(':')))
    const b = line.match(/^ {2}batch (\S+) \((.+?)\): cook (\S+), feeds (\d+)\/(\d+)(?:.*?carb servings (\d+)\/(\d+))?, day span (\d+) -> (.*)$/)
    if (b) {
      const feeds = b[9].split(', ')
      batches.push({
        id: b[1], dish: b[2], cookDate: b[3], portions: Number(b[5]),
        carbServings: b[7] ? Number(b[7]) : null, daySpan: Number(b[8]),
        eatenAt: feeds.filter((f) => !f.endsWith('(spare carb)')),
        spareEatenAt: feeds.filter((f) => f.endsWith('(spare carb)')).map((f) => f.replace(' (spare carb)', '')),
      })
    }
  }
  return { days, average, batches }
}

const byLongestName = Object.values(grocery).map((c) => c.name).sort((a, b) => b.length - a.length)

// -> { main, pickups, thaw, restock, shelf, unmatched }, each a sorted list of strings.
export function rubyShopping(path, ...args) {
  const out = { main: [], pickups: [], thaw: [], have: [], restock: [], shelf: [], unmatched: [] }
  let section = null
  let group = null
  let lastName = null
  for (const line of ruby('shopping.rb', path, ...args).split('\n')) {
    const head = ['MAIN TRIP', 'PICKUPS', 'FREEZE & THAW', 'ALREADY HAVE', 'Restock if low', 'NOT USED', '⚠ RULE', '⚠ UNMATCHED'].find((h) => line.startsWith(h))
    if (head) section = head
    else if (section === 'MAIN TRIP' && /^[A-Z]/.test(line)) group = line.split(' ')[0].toLowerCase()
    else if (section === 'PICKUPS' && /^ {2}\S/.test(line)) group = line.trim().split(' · ').map((s) => s.toLowerCase()).join(' ')
    else if (section === '⚠ UNMATCHED' && line.startsWith('    - ')) out.unmatched.push(line.slice(6))
    if (/^ {10}\S/.test(line)) out.shelf.push(`${lastName} | ${line.trim()}`)
    if (!line.startsWith('    [ ] ')) continue
    const text = line.slice(8)
    if (section === 'FREEZE & THAW') {
      out.thaw.push(text)
      continue
    }
    const name = byLongestName.find((n) => text.startsWith(`${n} `))
    lastName = name
    const rest = text.slice(name.length).trim().split('   — ')[0]
    if (section === 'ALREADY HAVE') out.have.push(`${name} | ${rest}`)
    else if (section === 'Restock if low') out.restock.push(`${name} | ${rest.replace(/\s+/g, ' ')}`)
    else out[section === 'PICKUPS' ? 'pickups' : 'main'].push(`${group} | ${name} | ${rest}`)
  }
  for (const k of Object.keys(out)) out[k].sort()
  return out
}
