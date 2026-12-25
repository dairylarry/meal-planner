import { describe, expect, it } from 'vitest'
import { formatAmount } from './format.js'
import { huelMenu, suggestHuel } from './huel.js'
import { instructions } from './instructions.js'
import { parseYaml } from './parse.js'
import { targetRows } from './targets.js'
import { FIXTURE, huel, loadWeek, standing } from './test/ruby.js'
import { resolveWeek } from './week.js'

const week = resolveWeek(loadWeek(FIXTURE), standing)
const suggest = (key, change = {}) =>
  suggestHuel({ ...week.days.flatMap((d) => d.meals).find((m) => m.key === key), ...change }, week, huel)

describe('Huel for a meal', () => {
  it('picks the closest protein for every meal but snacks', () => {
    for (const m of week.days.flatMap((d) => d.meals)) {
      const s = suggestHuel(m, week, huel)
      if (m.kind === 'snack') { expect(s).toBeNull(); continue }
      if (m.alt) continue
      const gaps = huelMenu(huel).filter((o) => o.id !== 'plain').map((o) => Math.abs(o.macros.protein_g - m.ownMacros.protein_g))
      expect(Math.abs(s.macros.protein_g - m.ownMacros.protein_g)).toBe(Math.min(...gaps))
    }
  })
  it('uses the add-on the plan names, with its note', () => {
    const s = suggest('2026-12-29 dinner')
    expect(s.id).toBe('fairlife')
    expect(s.notes).toContain('Chinatown')
  })
  it('gives the cost of skipping a batch meal', () => {
    expect(suggest('2026-12-29 lunch').batchCost).toEqual({ type: 'slides', nextDay: '2026-12-30' }) // day 3
    expect(suggest('2026-12-29 lunch', { date: '2026-12-30' }).batchCost.type).toBe('binned') // would be day 4
    expect(suggest('2026-12-27 dinner').batchCost).toEqual({
      type: 'cook', feeds: ['2026-12-28 lunch', '2026-12-28 dinner', '2026-12-29 lunch'],
    })
    expect(suggest('2026-12-28 dinner').batchCost).toBeNull()
  })
})

it('shows minimums, ranges and flat targets', () => {
  const rows = targetRows(parseYaml('{ calories: 2300, protein_g: { min: 200 }, fat_g: { floor: 55 }, carbs_g: remainder, fiber_g: { min: 30, max: 35 } }'))
  expect(rows.map((r) => r.value)).toEqual(['2,300 kcal', '200 g+', '55 g+', "What's left", '30–35 g'])
})

describe('instructions', () => {
  it('uses a steps list as is', () => {
    expect(instructions({ time: '5 min', steps: ['A.', 'B.'], notes_md: 'Why.' })).toEqual({ time: '5 min', steps: ['A.', 'B.'], note: 'Why.', ordered: true })
  })
  it('splits a paragraph, pulls out the time, and keeps bold sentences whole', () => {
    expect(instructions({ notes_md: '**Batch cook. ~15 min active.** Add 1.5 tsp sugar, stir. Lid on (runs itself).\n**Don\'t boil it** after. **12 min.**' })).toEqual({
      time: 'Batch cook. ~15 min active', steps: ['Add 1.5 tsp sugar, stir.', 'Lid on (runs itself).', "**Don't boil it** after."], note: null, ordered: false,
    })
    expect(instructions({})).toMatchObject({ time: null, steps: [] })
  })
  it('loses no text from any dish', () => {
    const letters = (s) => s.replace(/[^\p{L}\p{N}]/gu, '')
    for (const d of loadWeek(FIXTURE).days.flatMap((x) => x.meals).flatMap((m) => m.dishes ?? [])) {
      if (d.steps) continue
      const how = instructions(d)
      const times = [...d.notes_md.matchAll(/\*\*[^*]*\d+\s*min[^*]*\*\*/g)].map((m) => m[0])
      const kept = letters(how.steps.join(' '))
      const expected = letters(times.filter((t) => !how.steps.some((s) => s.includes(t))).reduce((s, t) => s.replace(t, ''), d.notes_md))
      expect(kept).toBe(expected)
    }
  })
})

it('formats amounts', () => {
  expect(formatAmount({ amount: 9, unit: 'oz', grams: 255 })).toBe('9 oz (255 g)')
  expect(formatAmount({ amount: 0.375, unit: 'cup', grams: 75 })).toBe('3/8 cup (75 g)')
  expect(formatAmount({ amount: 1.5, unit: 'cup', grams: 300 })).toBe('1 1/2 cups (300 g)')
  expect(formatAmount({ amount: 150, unit: 'g', grams: 150 })).toBe('150 g')
  expect(formatAmount({ amount: 1, unit: 'ea', grams: 182 })).toBe('1 (182 g)')
  expect(formatAmount({ amount: '1/2 cup', unit: 'ml', grams: 120 })).toBe('1/2 cup (120 g)')
})
