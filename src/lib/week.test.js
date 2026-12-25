import { describe, expect, it } from 'vitest'
import { MACROS, resolveWeek } from './week.js'
import { FIXTURE, fixtureVariant, loadWeek, rubyValidate, standing, weekPaths } from './test/ruby.js'

function expectSameAsRuby(path) {
  const js = resolveWeek(loadWeek(path), standing)
  const rb = rubyValidate(path)

  const full = js.days.filter((d) => d.complete)
  expect(full.map((d) => d.date)).toEqual(Object.keys(rb.days))
  const compare = (a, b) => {
    for (const k of MACROS) {
      // Ruby prints some figures rounded to 0.1, so allow half of that.
      expect(Math.abs((a[k] ?? 0) - b[k]), k).toBeLessThan(0.0501)
    }
    expect([...a.partial].sort()).toEqual([...b.partial].sort())
  }
  for (const d of full) compare(d.total, rb.days[d.date])
  if (rb.average) compare(js.average, rb.average)
  else expect(js.average).toBeNull()

  expect(js.batches.map((b) => ({ ...b, id: String(b.id) }))).toEqual(rb.batches)
  return js
}

describe('matches validate.rb', () => {
  it.each(weekPaths)('%s', (path) => {
    const js = expectSameAsRuby(path)
    expect(js.days.length).toBeGreaterThan(0)
  })

  it('with a fresh side on a batch cook', () => {
    const path = fixtureVariant([
      ['        batch: { id: 2, portions: 3, carb_servings: 4 }\n', `        batch: { id: 2, portions: 3, carb_servings: 4 }
        sides:
          - id: blanched-gai-lan
            name: "Blanched gai lan"
            ingredients:
              - { item: "gai lan", amount: 250, unit: g, grams: 250, role: veg }
        sides_macros: { calories: 60, protein_g: 4, fat_g: 1, carbs_g: 10, fiber_g: 6 }
`],
    ])
    const js = expectSameAsRuby(path)
    const dinner = js.days[3].meals[3]
    expect(dinner.macros.calories).toBe(834 + 60 + 386) // main + side + soup
    expect(dinner.ownMacros.calories).toBe(834)
  })

  it('with an unknown macro, which marks the total partial', () => {
    const path = fixtureVariant([
      ['target: { calories: 520, protein_g: 45, fat_g: 18, carbs_g: 50, fiber_g: 8 }', 'target: { calories: 520, protein_g: 45, fat_g: 18, carbs_g: null, fiber_g: 8 }'],
    ])
    const js = expectSameAsRuby(path)
    expect(js.days[3].total.partial).toEqual(['carbs_g'])
    expect(js.days[3].meals[1].macros.carbs_g).toBeNull()
  })

  it('with a meal missing: the day is left out of the average', () => {
    const path = fixtureVariant([['      - slot: lunch\n        kind: open_slot', '      - slot: brunch\n        kind: open_slot']])
    const js = expectSameAsRuby(path)
    expect(js.days[3].complete).toBe(false)
  })
})

describe('resolved meals', () => {
  const week = resolveWeek(loadWeek(FIXTURE), standing)
  const meal = (key) => week.days.flatMap((d) => d.meals).find((m) => m.key === key)

  it('gives a leftover its cook meal\'s macros and ingredients, but its own notes', () => {
    const cook = meal('2026-12-27 dinner')
    const left = meal('2026-12-28 lunch')
    expect(left.ownMacros).toEqual(cook.ownMacros)
    expect(left.dishes[0].ingredients).toEqual(cook.dishes[0].ingredients)
    expect(left.dishes[0].notes).not.toEqual(cook.dishes[0].notes)
    expect(left.cookedOn).toBe('2026-12-27')
  })

  it('makes the meal cards plus supplements add up to the day total', () => {
    for (const d of week.days) {
      const cards = d.meals.reduce((n, m) => n + m.macros.calories, 0)
      expect(cards + d.supplements.calories).toBeCloseTo(d.total.calories, 6)
    }
  })

  it('titles a snack from its ingredients and fills in office orders', () => {
    expect(meal('2026-12-27 snack').title).toBe('tuna pouch, apple, baby carrots')
    expect(meal('2026-12-30 lunch').options.map((o) => o.label)).toEqual(['Office catering', 'Chipotle', 'Sweetgreen'])
    expect(meal('2026-12-30 lunch').options[1].macros).toEqual(standing.office_backups.chipotle.macros)
  })

  it('handles a week with no days', () => {
    const empty = resolveWeek({ week: { id: '2026-12-27' } }, standing)
    expect(empty).toMatchObject({ days: [], batches: [], average: null })
  })
})
