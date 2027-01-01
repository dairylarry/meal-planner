import { describe, expect, it } from 'vitest'
import { formatAmount, formatCooked, macrosCover, titleCase, withPounds } from './format.js'
import { huelAddOns, huelMenu, shakeMenus, suggestHuel } from './huel.js'
import { instructions, layOutNote, moveSoupSwap } from './instructions.js'
import { parseYaml } from './parse.js'
import { cookedWeight, createCatalog } from './catalog.js'
import { prepareOn } from './prepare.js'
import { proteinsOn } from './proteins.js'
import { bestCarbSwap } from './swaps.js'
import { targetRows } from './targets.js'
import { FIXTURE, grocery, huel, loadWeek, standing, swaps } from './test/ruby.js'
import { resolveWeek } from './week.js'

const week = resolveWeek(loadWeek(FIXTURE), standing)
const suggest = (key, change = {}) =>
  suggestHuel({ ...week.days.flatMap((d) => d.meals).find((m) => m.key === key), ...change }, week, huel)

describe('Huel for a meal', () => {
  it('picks the closest calories with enough protein, for every meal but snacks', () => {
    const pick = (calories, protein_g) => suggest('2026-12-29 dinner', { alt: null, ownMacros: { calories, protein_g } }).id
    expect(pick(400, 30)).toBe('none')
    expect(pick(548, 57.8)).toBe('orgain')
    expect(pick(659, 64.3)).toBe('huel-scoop')
    expect(pick(1100, 110)).toBe('cottage-fairlife') // none has enough, so the most protein
    for (const m of week.days.flatMap((d) => d.meals)) expect(suggestHuel(m, week, huel) === null).toBe(m.kind === 'snack')
  })
  it('offers no caffeine at dinner', () => {
    const caffeine = Object.entries(huel.toppers).filter(([, t]) => t.caffeine)
    expect(caffeine.length).toBeGreaterThan(0)
    for (const [id, t] of caffeine) {
      const same = { alt: null, ownMacros: t.total }
      expect(suggest('2026-12-29 lunch', same).id).toBe(id)
      expect(suggest('2026-12-29 dinner', same).id).not.toBe(id)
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

it('totals the add-ons for every mix of fruit and Fairlife', () => {
  const KEYS = ['calories', 'protein_g', 'fat_g', 'carbs_g', 'fiber_g']
  const menu = (fruit, fairlife) => huelAddOns(huel, { fruit, fairlife })
  const find = (list, id) => list.find((o) => o.id === id).macros
  const same = (got, want) => KEYS.forEach((k) => expect(got[k], k).toBeCloseTo(want[k], 5))
  const { toppers } = huel
  const own = Object.keys(toppers).filter((id) => !toppers[id].liquid)
  // With fruit and water these are the totals in the data; the Fairlife combos match theirs.
  expect(menu(true, false).map((o) => o.id).sort()).toEqual(['none', ...own].sort())
  same(find(menu(true, false), 'none'), huel.base.macros)
  same(find(menu(false, false), 'none'), huel.plain.macros)
  for (const id of own) same(find(menu(true, false), id), toppers[id].total)
  for (const fairlife of [false, true]) expect(menu(true, fairlife)[0].id).toBe('none')
  same(find(menu(true, true), 'none'), toppers.fairlife.total)
  same(find(menu(true, true), 'cottage'), toppers['cottage-fairlife'].total)
  // Without fruit, everything drops by exactly the fruit.
  for (const fairlife of [false, true]) {
    for (const o of menu(true, fairlife)) {
      for (const k of KEYS) expect(o.macros[k] - find(menu(false, fairlife), o.id)[k]).toBeCloseTo(huel.base.macros[k] - huel.plain.macros[k], 5)
    }
  }
})

it('lists everything in a Huel swap, with extra Huel added to the scoops', () => {
  const amounts = (topper) => suggest('2026-12-29 dinner', { alt: { topper } }).ingredients.map((i) => `${i.item} ${formatAmount(i)}`)
  expect(amounts('cottage-fairlife')).toEqual(['Huel Black 2 scoops (90 g)', 'frozen berry mix 1 cup (140 g)', 'cottage cheese 200 g', 'Fairlife fat-free milk 1 3/4 cups (414 g)'])
  expect(amounts('huel-scoop')).toEqual(['Huel Black 3 scoops (135 g)', 'frozen berry mix 1 cup (140 g)'])
  expect(amounts('none')).toHaveLength(2)
})

it('adds each topper a protein powder lists to its shake', () => {
  const m = (calories, protein_g) => ({ calories, protein_g, fat_g: 1, carbs_g: 1, fiber_g: 0 })
  const [boba, other] = shakeMenus({
    protein_shakes: {
      boba: { name: 'Boba, water', macros: m(150, 25), toppers: ['a', 'b', 'gone'] },
      other: { name: 'Other, water', macros: m(150, 21) },
    },
    toppers: { a: { name: 'A', add: m(140, 23) }, b: { name: 'B', add: m(110, 10) }, c: { name: 'C', add: m(1, 1) } },
  })
  expect(boba.name).toBe('Boba')
  expect(boba.menu.map((o) => [o.id, o.macros.calories, o.macros.protein_g])).toEqual([['plain', 150, 25], ['b', 260, 35], ['a', 290, 48]])
  expect(other.menu).toHaveLength(1)
  expect(shakeMenus({ toppers: {} })).toEqual([])
})

it('shows minimums, ranges and flat targets', () => {
  const rows = targetRows(parseYaml('{ calories: 2300, protein_g: { min: 200 }, fat_g: { floor: 55 }, carbs_g: remainder, fiber_g: { min: 30, max: 35 } }'))
  expect(rows.map((r) => r.value)).toEqual(['2,300 kcal', '200 g+', '55 g+', '≤250 g', '30–35 g'])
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

describe('notes', () => {
  it('gives each bold topic a bullet and lists the options under it', () => {
    expect(layOutNote('**Big one** (~1,180): fine. **Carb swap**, same as rice: 1 potato (8 min) · 81 g dry Banza. Banza adds ~13 g. **Sodium:** about 1.5 g. Go lighter.')).toBe(
      '- **Big one** (~1,180): fine.\n- **Carb swap**, same as rice:\n\n  - 1 potato (8 min)\n  - 81 g dry Banza\n\n  Banza adds ~13 g.\n- **Sodium:** about 1.5 g. Go lighter.')
    expect(layOutNote('**Carb swap:** 1 potato · 81 g dry Banza.')).toBe('**Carb swap:**\n\n- 1 potato\n- 81 g dry Banza') // one topic, no bullet
  })
  it('leaves a plain note or one with its own layout alone', () => {
    for (const s of ['Eat cold. A **bold** word stays put.', 'One.\n\n- a · b']) expect(layOutNote(s)).toBe(s)
  })
  it('moves the soup swap to the soup, and nothing else', () => {
    const main = { steps: ['A.'], note: '**Carb swap:** x. **Soup swap:** miso, 40 less. **Sodium:** y.' }
    const [m, s] = moveSoupSwap(main, { steps: ['B.'], note: 'Own note.' })
    expect([m.note, s.note]).toEqual(['**Carb swap:** x. **Sodium:** y.', 'Own note. **Soup swap:** miso, 40 less.'])
    expect(moveSoupSwap({ note: null }, s)).toEqual([{ note: null }, s])
  })
  it('shows the soup swap under the soup on every fixed meal that has one', () => {
    const meals = resolveWeek(loadWeek('data/fallback-week.yml'), standing).days.flatMap((d) => d.meals)
    const withSoup = meals.filter((x) => x.addOns.length)
    expect(withSoup.length).toBeGreaterThan(0)
    expect(withSoup.every((x) => /Soup swap/.test(x.addOns[0].how.note))).toBe(true)
    expect(meals.some((x) => x.dishes.some((d) => /Soup swap/.test(d.how.note)))).toBe(false)
  })
  it('keeps every word of the real notes', () => {
    const words = (s) => s.replace(/[·\-.\s]+/g, '')
    const notes = loadWeek('data/fallback-week.yml').days.flatMap((d) => d.meals).flatMap((m) => m.dishes ?? []).map((d) => d.notes_md).filter(Boolean)
    expect(notes.some((n) => layOutNote(n).includes('\n- '))).toBe(true)
    for (const n of notes) expect(words(layOutNote(n))).toBe(words(n))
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

it('shows rice dry and cooked, from the catalog\'s yield', () => {
  const catalog = createCatalog({ rice: { name: 'Rice', cooked_yield: 3.1 }, oats: { name: 'Oats' } })
  const text = (i) => { const w = cookedWeight(catalog, i); return w && formatCooked(w) }
  expect(text({ item: 'rice', grams: 75, basis: 'dry' })).toBe('75 g dry / ≈230 g cooked')
  expect(text({ item: 'rice', grams: 300, basis: 'dry' })).toBe('300 g dry / ≈930 g cooked')
  expect(text({ item: 'rice', grams: 200, basis: 'cooked' })).toBe('200 g cooked')
  expect(text({ item: 'oats', grams: 40, basis: 'dry' })).toBeNull()
  const real = createCatalog(grocery)
  for (const item of ['brown rice', 'white rice']) expect(cookedWeight(real, { item, grams: 75 }).cooked).toBeGreaterThan(150)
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

it('has swaps that match the rice in kcal, and add up', () => {
  const { base, options } = swaps.carbs
  expect(options.length).toBeGreaterThan(0)
  for (const o of [base, ...options]) {
    const m = o.macros
    expect(o.dry_g ?? o.raw_g, o.item).toBeGreaterThan(0)
    expect(Math.abs(m.calories - base.macros.calories), o.item).toBeLessThanOrEqual(10)
    const fromMacros = 4 * m.protein_g + 9 * m.fat_g + 4 * m.carbs_g
    expect(Math.abs(fromMacros - m.calories) / m.calories, o.item).toBeLessThan(0.15)
  }
})

it('scales the highest-protein carb swap to a serving of rice', () => {
  const data = { carbs: {
    base: { item: 'Brown rice', dry_g: 75 },
    options: [{ item: 'Potato', raw_g: 200, macros: { protein_g: 3 } }, { item: 'Pasta', dry_g: 80, macros: { protein_g: 19 } }],
  } }
  expect(bestCarbSwap(data, 'Brown rice', 60)).toEqual({ name: 'Pasta', amount: '64 g dry' })
  expect(bestCarbSwap(data, 'White rice', 75)).toBeNull()
  expect(bestCarbSwap(swaps, grocery['brown-rice'].name, 75)).not.toBeNull() // the real names line up
})

it('has protein shakes whose toppers all exist', () => {
  const shakes = Object.values(huel.protein_shakes)
  expect(shakes.length).toBeGreaterThan(0)
  expect(shakes.flatMap((s) => s.toppers).filter((id) => !huel.toppers[id])).toEqual([])
  expect(shakeMenus(huel).map((s) => s.menu.length)).toEqual(shakes.map((s) => 1 + s.toppers.length))
})

describe('overnight oats to prepare', () => {
  const oats = (...dates) => ({ days: dates.map((date) => ({ date, meals: [{ slot: 'breakfast', dishes: [{ id: 'overnight-oats' }] }] })) })

  it('makes back-to-back days together, then checks for the rest each night', () => {
    const plan = [loadWeek(FIXTURE)]
    const days = week.days.map((d) => d.date)
    expect(days.filter((d) => prepareOn(d, plan).length)).toEqual(['2026-12-31', '2027-01-01'])
    expect(prepareOn('2026-12-31', plan)).toEqual([{ id: 'overnight-oats', servings: 2, for: ['2027-01-01 breakfast', '2027-01-02 breakfast'], ifNeeded: false }])
    expect(prepareOn('2027-01-01', plan)).toEqual([{ id: 'overnight-oats', servings: 1, for: ['2027-01-02 breakfast'], ifNeeded: true }])
  })
  it('makes separate batches when there is a gap', () => {
    const plan = [oats('2027-01-05', '2027-01-07')]
    expect(['2027-01-04', '2027-01-05', '2027-01-06'].map((d) => prepareOn(d, plan)[0]?.servings)).toEqual([1, undefined, 1])
  })
  it('covers the next week from Saturday night', () => {
    expect(prepareOn('2027-01-02', [oats('2027-01-03', '2027-01-04'), oats('2026-12-28')])[0].servings).toBe(2)
  })
  it('names a breakfast that exists', () => {
    expect(standing.recipes['overnight-oats'].type).toBe('breakfast')
  })
})

describe('proteins for a day', () => {
  const on = (date) => proteinsOn(week.days.find((d) => d.date === date), week, createCatalog(grocery))
    .map((p) => [p.slot, p.id, p.status, p.status === 'prepped' ? null : p.grams, p.servings])

  it('gives a batch cook its whole raw weight, and skips canned fish, eggs and dairy', () => {
    expect(on('2026-12-27')).toEqual([['lunch', 'salmon', 'cook', 227, null], ['dinner', 'chicken-breast', 'batch', 765, 3]])
  })
  it('marks a leftover as prepped', () => {
    expect(on('2026-12-29')).toEqual([['lunch', 'chicken-breast', 'prepped', null, null], ['dinner', 'flank-steak', 'cook', 227, null]])
  })
  it('lists every meat in a mixed batch', () => {
    expect(on('2026-12-30').filter((p) => p[2] === 'batch').map((p) => p[1]).sort()).toEqual(['ground-beef', 'ground-turkey'])
  })
})
