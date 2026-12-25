import { describe, expect, it } from 'vitest'
import { formatAmount, macrosCover, titleCase, withPounds } from './format.js'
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

it('orders Huel add-ons by protein, then calories', () => {
  const total = (protein_g, calories) => ({ name: 'x', total: { protein_g, calories } })
  const menu = huelMenu({ base: huel.base, toppers: { a: total(60, 700), b: total(50, 900), c: total(60, 600) } })
  expect(menu.map((o) => o.id)).toEqual(['none', 'b', 'c', 'a'])
})

it('shows minimums, ranges and flat targets', () => {
  const rows = targetRows(parseYaml('{ calories: 2300, protein_g: { min: 200 }, fat_g: { floor: 55 }, carbs_g: remainder, fiber_g: { min: 30, max: 35 } }'))
  expect(rows.map((r) => r.value)).toEqual(['2,300 kcal', '200 g+', '55 g+', "What's left", '30–35 g'])
})

describe('instructions', () => {
  it('uses a steps list as is', () => {
    expect(instructions({ steps: ['A.', 'B.'], notes_md: 'Why.' })).toEqual({ steps: ['A.', 'B.'], note: 'Why.', ordered: true })
  })
  it('splits a paragraph, keeping decimals and bold sentences whole', () => {
    expect(instructions({ notes_md: "Add 1.5 tsp sugar, stir. Lid on (runs itself).\n**Don't boil it. Ever.** Serve" })).toEqual({
      steps: ['Add 1.5 tsp sugar, stir.', 'Lid on (runs itself).', "**Don't boil it. Ever.**", 'Serve'], note: null, ordered: false,
    })
    expect(instructions({}).steps).toEqual([])
  })
})

it('adds pounds to a weight in ounces, not to a pack size', () => {
  expect(['32 oz', '27 oz', '8 oz', '1 × 16 oz', '500 g'].map(withPounds)).toEqual(['32 oz / 2 lb', '27 oz / 1.7 lb', '8 oz / 0.5 lb', '1 × 16 oz', '500 g'])
})

it('says what a meal\'s macros cover', () => {
  const meal = (kind, dishes, addOns = 0) => ({ kind, dishes: Array(dishes).fill({}), sides: [], addOns: Array(addOns).fill({}) })
  expect(macrosCover(meal('standard', 1))).toBeNull()
  expect(macrosCover(meal('snack', 0))).toBeNull()
  expect(macrosCover(meal('standard', 2))).toBe('Whole meal')
  expect(macrosCover(meal('batch_cook', 1, 1))).toBe('Whole meal, one plate')
  expect(macrosCover(meal('batch_cook', 1))).toBe('One plate')
})

it('puts titles in Title Case', () => {
  expect(titleCase('Good Culture cottage cheese 2%, apple')).toBe('Good Culture Cottage Cheese 2%, Apple')
  expect(titleCase('flank stir-fry with pepper and onion')).toBe('Flank Stir-Fry with Pepper and Onion')
  expect(titleCase("+ 200 g cottage cheese + 1 bottle (14 oz) StarKist")).toBe('+ 200 g Cottage Cheese + 1 Bottle (14 oz) StarKist')
})

it('formats amounts', () => {
  expect(formatAmount({ amount: 9, unit: 'oz', grams: 255 })).toBe('9 oz (255 g)')
  expect(formatAmount({ amount: 0.375, unit: 'cup', grams: 75 })).toBe('3/8 cup (75 g)')
  expect(formatAmount({ amount: 1.5, unit: 'cup', grams: 300 })).toBe('1 1/2 cups (300 g)')
  expect(formatAmount({ amount: 150, unit: 'g', grams: 150 })).toBe('150 g')
  expect(formatAmount({ amount: 1, unit: 'ea', grams: 182 })).toBe('1 (182 g)')
  expect(formatAmount({ amount: '1/2 cup', unit: 'ml', grams: 120 })).toBe('1/2 cup (120 g)')
})

it('has a name, area and order for every eating-out place', () => {
  const places = Object.entries(standing.eating_out.places)
  expect(places.length).toBeGreaterThan(0)
  for (const [id, p] of places) {
    expect(p, id).toMatchObject({ label: expect.any(String), area: expect.any(String), spec_md: expect.any(String) })
  }
})
