import { describe, expect, it } from 'vitest'
import { formatDay } from './dates.js'
import { listText } from './listText.js'
import { buildShopping } from './shopping.js'
import { FIXTURE, fixtureVariant, grocery, loadWeek, rubyShopping, standing, weekPaths } from './test/ruby.js'

const build = (path, start) => buildShopping(loadWeek(path), standing, grocery, start)
const allItems = (list) => list.stores.flatMap((s) => s.classes.flatMap((c) => c.items))

// Renders the JS result the way shopping.rb prints it, so the two compare as text.
function asRuby(list) {
  const qty = (q) => (q.need ? `${q.buy}  (${q.need})` : q.buy)
  const oz = (g) => `${Math.round(g / 28.3495)} oz (${Math.round(g)} g)`
  const items = allItems(list)
  const shelf = ({ brands, spec, substitute }) => [
    ...brands.map((b) => (b.store ? `${b.store}: ${b.name}` : b.name)),
    ...(spec ? [spec] : []),
    ...(substitute ? [`if out: ${substitute.item}`] : []),
  ].join(' · ')
  return {
    main: items.filter((i) => i.now).map((i) => `${i.store} | ${i.name} | ${qty(i.now)}${i.restock ? `   [restock if low]${i.unplanned ? '' : '   [for this week]'}` : i.topper ? '   [topper]' : ''}`).sort(),
    pickups: items.flatMap((i) => i.later.map((l) => `${formatDay(l.date).toLowerCase()} ${i.store} | ${i.name} | ${qty(l.qty)}`)).sort(),
    thaw: list.thaw.map((t) => (t.method === 'cold-water'
      ? `${formatDay(t.doOn)}: quick-thaw ${t.name} ${oz(t.grams)}`
      : `${formatDay(t.doOn)} night: move ${t.name} ${oz(t.grams)}${t.freezeOn ? ` freeze ${formatDay(t.freezeOn)}` : ''}`)).sort(),
    have: list.have.map((h) => `${h.name} | ${qty(h.qty)}`).sort(),
    restock: list.restock.map((r) => `${r.name} | ${r.store}${r.topper ? ' [topper]' : ''}`).sort(),
    // Ruby repeats the detail under each trip an item is bought on.
    shelf: items.filter((i) => i.shelf).flatMap((i) =>
      Array(i.later.length + (i.now ? 1 : 0)).fill(`${i.name} | ${shelf(i.shelf)}`)).sort(),
    unmatched: [...list.unmatched].sort(),
  }
}
// Drops the thaw instructions' prose, keeping day, item, amount and freeze day.
const trimThaw = (s) => {
  const [, head] = s.match(/^(.*?\(\d+ g\))/)
  const freeze = s.match(/freeze it on arrival (\w+ \d+\/\d+)/)
  return head + (freeze ? ` freeze ${freeze[1]}` : '')
}

function expectSameAsRuby(path, start) {
  const js = build(path, start)
  const rb = rubyShopping(path, ...(start ? ['--from', start.date] : []))
  expect(asRuby(js)).toEqual({ ...rb, thaw: rb.thaw.map(trimThaw).sort() })
  expect(rb.main.length).toBeGreaterThan(0) // guards against parsing nothing
  return js
}

describe('full week matches shopping.rb', () => {
  it.each(weekPaths)('%s', (path) => {
    expectSameAsRuby(path)
  })

  it('with fresh sides on a batch cook, and an item missing from the catalog', () => {
    const path = fixtureVariant([
      ['        batch: { id: 2, portions: 3, carb_servings: 4 }\n', `        batch: { id: 2, portions: 3, carb_servings: 4 }
        sides:
          - id: greens
            name: "Greens"
            ingredients:
              - { item: "yu choy", amount: 250, unit: g, grams: 250, role: veg }
              - { item: "dragon fruit", amount: 1, unit: ea, grams: 200, role: other }
        sides_macros: { calories: 60, protein_g: 4, fat_g: 1, carbs_g: 10, fiber_g: 6 }
`],
    ])
    const js = expectSameAsRuby(path)
    expect(js.unmatched).toEqual(['dragon fruit'])
    expect(allItems(js).some((i) => i.id === 'yu-choy')).toBe(true)
  })
})

describe('spare sweet potato cooked with a batch', () => {
  // Batch 2 also cooks a sweet potato, and Friday's salmon eats that instead of rice.
  const potato = '{ item: "japanese sweet potato", amount: 200, unit: g, grams: 200, role: carb }'
  const path = fixtureVariant([
    ['                - { item: "sugar", amount: 1.5, unit: tsp, grams: 6, role: sauce }\n', `                - { item: "sugar", amount: 1.5, unit: tsp, grams: 6, role: sauce }\n                - ${potato}\n`],
    [`- { item: "brown rice", amount: 0.375, unit: cup, grams: 75, role: carb, basis: dry, note: "batch 2's 4th serving, cooked Wednesday" }`, `- ${potato}`],
  ])
  const grams = (list) => list.byMeal.flatMap((m) => m.ingredients.map((i) => ({ meal: m.key, ...i }))).filter((i) => i.id === 'japanese-sweet-potato')

  it('is bought once, under the cook, and matches Ruby', () => {
    const list = expectSameAsRuby(path)
    expect(grams(list).filter((i) => i.meal === '2026-12-30 dinner')).toHaveLength(1)
    expect(grams(list).filter((i) => i.meal === '2027-01-01 dinner')).toEqual([])
  })
  it('counts as made once the cook has passed', () => {
    const list = build(path, { date: '2026-12-31' })
    expect(grams(list).filter((i) => i.meal === '2027-01-01 dinner')).toEqual([])
  })
})

describe('from a day that splits no batch matches shopping.rb --from', () => {
  it.each(['2026-12-27', '2026-12-30', '2027-01-02'])('%s breakfast', (date) => {
    expectSameAsRuby(FIXTURE, { date })
  })
})

describe('from a given meal', () => {
  const full = build(FIXTURE)
  const need = (list, id) => {
    const item = allItems(list).find((i) => i.id === id)
    return item ? (item.qty.need ?? item.qty.buy) : null
  }
  const mealFoods = (list, key) => list.byMeal.find((m) => m.key === key)?.ingredients.filter((i) => !i.addOn).map((i) => i.id)

  it('Sunday breakfast is the full week', () => {
    expect(build(FIXTURE, { date: '2026-12-27' })).toEqual(full)
  })

  it('Sunday dinner: all of batch 1, no salmon for Sunday lunch', () => {
    const list = build(FIXTURE, { date: '2026-12-27', slots: ['dinner'] })
    expect(need(list, 'chicken-breast')).toBe('1275 g') // 765 batch + 255 Thu + 255 Sat
    expect(need(full, 'salmon')).toBe('454 g needed')
    expect(need(list, 'salmon')).toBe('227 g needed') // Friday's only
    expect(list.byMeal[0].key).toBe('2026-12-27 dinner')
  })

  it('Monday: nothing from batch 1, including Monday dinner\'s rice', () => {
    const list = build(FIXTURE, { date: '2026-12-28' })
    expect(need(list, 'chicken-breast')).toBe('510 g')
    expect(need(list, 'napa-cabbage')).toBe('300 g') // Friday's side dish only
    expect(mealFoods(list, '2026-12-28 lunch')).toEqual([])
    expect(mealFoods(list, '2026-12-28 dinner')).not.toContain('brown-rice')
    expect(need(list, 'brown-rice')).toBe('300 g needed') // batch 2's
  })

  it('Tuesday dinner: flank steak bought today and all of batch 2, no breakfast sardines', () => {
    const list = build(FIXTURE, { date: '2026-12-29', slots: ['dinner'] })
    const flank = allItems(list).find((i) => i.id === 'flank-steak')
    expect(flank.later).toEqual([])
    expect(flank.now).toEqual({ buy: '8 oz', need: '227 g' })
    expect(need(list, 'ground-beef')).toBe('454 g needed')
    expect(need(list, 'ground-turkey')).toBe('454 g needed')
    expect(allItems(list).some((i) => i.name.includes('Brisling'))).toBe(false)
  })

  it('Thursday: batch 2 is made, but its fresh green beans are still bought', () => {
    const list = build(FIXTURE, { date: '2026-12-31' })
    expect(need(list, 'ground-beef')).toBeNull()
    expect(need(list, 'ground-turkey')).toBeNull()
    expect(allItems(list).find((i) => i.id === 'brown-rice').unplanned).toBe(true)
    expect(allItems(list).find((i) => i.name === 'Frozen green beans').qty.need).toBe('400 g needed')
  })

  it('leaves out only the unselected meals of the first day', () => {
    const all = build(FIXTURE, { date: '2026-12-29' })
    const some = build(FIXTURE, { date: '2026-12-29', slots: ['breakfast', 'dinner'] })
    const keys = (list) => list.byMeal.map((m) => m.key)
    expect(keys(some)).toEqual(keys(all).filter((k) => !['2026-12-29 snack', '2026-12-29 lunch'].includes(k)))
    expect(mealFoods(some, '2026-12-29 breakfast')).toEqual(mealFoods(all, '2026-12-29 breakfast'))
  })

  it('counts a batch as made when its cook is unselected', () => {
    const list = build(FIXTURE, { date: '2026-12-27', slots: ['breakfast', 'lunch', 'snack'] })
    expect(need(list, 'chicken-breast')).toBe('510 g') // no batch 1
    expect(need(list, 'salmon')).toBe('454 g needed') // Sunday lunch's is still bought
  })

  it('with nothing selected, buys nothing for that day', () => {
    const list = build(FIXTURE, { date: '2026-12-29', slots: [] })
    expect(list.byMeal.filter((m) => m.key.startsWith('2026-12-29')).flatMap((m) => m.ingredients)).toEqual([])
  })

  it('buys every serving left of an uncooked batch, with the rice', () => {
    const mon = build(FIXTURE, { date: '2026-12-28', uncooked: [1, 2] })
    expect(need(mon, 'chicken-breast')).toBe('1020 g') // 510 without it, plus 255 for Mon and Tue lunch
    expect(mealFoods(mon, '2026-12-28 dinner')).toContain('brown-rice') // the batch's spare rice
    expect(mon.remade).toEqual([{
      id: 1, title: 'Chicken and Napa Braise with Shiitake', servings: 2,
      rice: [{ id: 'brown-rice', name: 'Brown rice', servings: 3, need: 225, cook: 300, scoops: 2 }],
    }])
    const tue = build(FIXTURE, { date: '2026-12-29', uncooked: [1, 2] })
    expect(need(tue, 'chicken-breast')).toBe('765 g')
    expect(tue.remade[0]).toMatchObject({ servings: 1, rice: [{ servings: 1, need: 75 }] })
  })

  it('buys fresh extras once when a batch is made again', () => {
    const list = build(FIXTURE, { date: '2026-12-31', slots: ['lunch'], uncooked: [2] })
    expect(need(list, 'ground-beef')).toBe('302 g needed')
    expect(allItems(list).find((i) => i.name === 'Frozen green beans').qty.need).toBe('400 g needed') // same as when it's made
  })

  it('still buys an uncooked batch for later days when that day\'s leftover is off', () => {
    const start = { date: '2026-12-31', slots: ['breakfast', 'snack', 'dinner'] }
    const list = build(FIXTURE, { ...start, uncooked: [2] })
    expect(need(list, 'ground-beef')).toBe('151 g needed') // Friday lunch only
    expect(list.byMeal.some((m) => m.key === '2026-12-31 lunch')).toBe(false)
    // Either way, it says which meals are counting on the batch.
    const asked = build(FIXTURE, start).earlier
    expect(asked).toMatchObject([{ id: 2 }])
    expect(asked[0].for).toEqual(['2027-01-01 lunch'])
  })

  it('keeps meals that only use a batch\'s spare rice apart from its leftovers', () => {
    const [mon] = build(FIXTURE, { date: '2026-12-28' }).earlier
    expect(mon.for).toEqual(['2026-12-28 lunch', '2026-12-29 lunch'])
    expect(mon.spare).toEqual({ name: 'Brown rice', for: ['2026-12-28 dinner'] })
  })

  it.each(weekPaths)('names only a batch\'s own meals, from any day: %s', (path) => {
    const week = loadWeek(path)
    const meals = new Map(week.days.flatMap((d) => d.meals.map((m) => [`${d.date} ${m.slot}`, m])))
    const asked = week.days.flatMap((d) => build(path, { date: d.date }).earlier)
    if (path === FIXTURE) expect(asked.length).toBeGreaterThan(0)
    for (const b of asked) {
      for (const key of b.for) expect([key, meals.get(key).batch?.id ?? meals.get(key).batch_ref]).toEqual([key, b.id])
      for (const key of b.spare?.for ?? []) expect([key, meals.get(key).carb_from]).toEqual([key, b.id])
    }
  })

  it('asks about a batch only while a meal still needs it', () => {
    expect(full.earlier).toEqual([])
    expect(build(FIXTURE, { date: '2026-12-27' }).earlier).toEqual([])
    expect(build(FIXTURE, { date: '2026-12-28' }).earlier.map((b) => b.id)).toEqual([1])
    expect(build(FIXTURE, { date: '2026-12-31' }).earlier.map((b) => b.id)).toEqual([2])
    expect(build(FIXTURE, { date: '2027-01-02' }).earlier).toEqual([])
  })

  it('assumes a batch is made unless it is uncooked', () => {
    expect(build(FIXTURE, { date: '2026-12-28' }).remade).toEqual([])
    expect(full.remade).toEqual([])
  })

  it('never shops an open slot', () => {
    expect(mealFoods(full, '2026-12-30 lunch')).toEqual([])
  })

  it('after the last meal, or with no days, buys nothing', () => {
    expect(build(FIXTURE, { date: '2027-01-03' }).stores).toEqual([])
    expect(buildShopping({ week: { id: '2026-12-27' } }, standing, grocery).stores).toEqual([])
  })
})

it('gives no thaw reminder to food the catalog marks as quick to thaw', () => {
  const catalog = { ...grocery, salmon: { ...grocery.salmon, thaw_reminder: false } }
  const list = buildShopping(loadWeek(FIXTURE), standing, catalog)
  expect(list.thaw.some((t) => t.id === 'salmon')).toBe(false)
  expect(allItems(list).find((i) => i.id === 'salmon').qty.need).toBe('454 g needed')
})

describe('protein groups', () => {
  const classOf = (catalog, id) => buildShopping(loadWeek(FIXTURE), standing, catalog).stores
    .flatMap((s) => s.classes).find((c) => c.items.some((i) => i.id === id)).class
  const without = Object.fromEntries(Object.entries(grocery).map(([id, { protein_group, ...c }]) => [id, c]))

  it('splits protein by protein_group', () => {
    const tagged = { ...without }
    for (const [id, g] of [['chicken-breast', 'meat'], ['kefir', 'dairy'], ['eggs', 'other']]) tagged[id] = { ...without[id], protein_group: g }
    expect(['chicken-breast', 'kefir', 'eggs'].map((id) => classOf(tagged, id))).toEqual(['meat', 'dairy', 'other-protein'])
  })
  it('keeps an ungrouped item on the list under protein', () => {
    expect(classOf(without, 'eggs')).toBe('protein')
    expect(classOf(without, 'kefir')).toBe('dairy')
  })
})

describe('staples on the main list', () => {
  const STAPLES = ['brown-rice', 'salmon', 'shrimp', 'berries-frozen', 'fairlife-milk']
  const find = (list, id) => allItems(list).find((i) => i.id === id)

  it('are listed every week, tagged, and never under restock', () => {
    for (const start of [null, { date: '2026-12-31' }, { date: '2027-01-02' }]) {
      const list = build(FIXTURE, start)
      expect(STAPLES.filter((id) => !find(list, id)?.restock)).toEqual([])
      expect(list.restock.filter((r) => STAPLES.includes(r.id))).toEqual([])
    }
  })
  it('are joined by any other staple a meal uses', () => {
    const list = build(FIXTURE)
    expect(find(list, 'miso')).toMatchObject({ restock: true, store: 'japanese' })
    expect(list.restock.some((r) => r.id === 'miso')).toBe(false)
  })
  it('do not include white rice or supplements', () => {
    const list = build(FIXTURE)
    expect(find(list, 'white-rice')).toBeUndefined()
    expect(list.restock.map((r) => r.id)).toContain('white-rice')
    expect([...allItems(list), ...list.restock].filter((i) => grocery[i.id].category === 'supplement')).toEqual([])
  })
  it('show what the week needs, or one pack', () => {
    const list = build(FIXTURE)
    expect(find(list, 'fairlife-milk').qty.need).toBe('240 g needed')
    const later = build(FIXTURE, { date: '2027-01-02' })
    expect(find(later, 'brown-rice')).toMatchObject({ unplanned: true, qty: { buy: '1 × 2 lb bag', need: null } })
  })
})

describe('food marked on_hand in the plan', () => {
  const mark = (name, line) => [`${name}${line} }\n`, `${name}${line}, on_hand: true }\n`]
  const path = fixtureVariant([
    mark('            name: "Pan-seared salmon, skillet zucchini and peppers, kabocha"\n            ingredients:\n',
      '              - { item: "sockeye salmon", amount: 8, unit: oz, grams: 227, role: protein'),
    mark('', '          - { item: "kefir", amount: 0.5, unit: cup, grams: 120, role: protein'),
    mark('            name: "Velveted chicken stir-fry with Taiwan cabbage, Japanese sweet potato"\n            ingredients:\n',
      '              - { item: "chicken breast", amount: 9, unit: oz, grams: 255, role: protein'),
  ])

  it('is listed apart and only the rest is bought, as in Ruby', () => {
    const list = expectSameAsRuby(path)
    expect(list.have.map((h) => [h.id, h.for])).toEqual([['chicken-breast', ['2027-01-02 dinner']], ['salmon', ['2026-12-27 lunch']], ['kefir', ['2027-01-02 snack']]])
    expect(allItems(list).find((i) => i.id === 'salmon').qty.need).toBe('227 g needed') // Friday's
    expect(list.byMeal[1].ingredients.find((i) => i.id === 'salmon').have).toBe(true)
  })
  it('is thawed the night before, but not frozen again', () => {
    const thaw = build(path).thaw.filter((t) => t.for === '2027-01-02 dinner')
    expect(thaw).toMatchObject([{ id: 'chicken-breast', doOn: '2027-01-01', method: 'overnight', freezeOn: null }])
  })
  it('is no extra pack when it is a shake topper', () => {
    expect(allItems(build(path)).some((i) => i.id === 'kefir')).toBe(false)
  })
  it('drops off once its meal has passed', () => {
    expect(build(path, { date: '2026-12-28' }).have.map((h) => h.id)).toEqual(['chicken-breast', 'kefir'])
  })
})

describe('shake toppers', () => {
  const find = (list, id) => allItems(list).find((i) => i.id === id)

  it('adds one pack of a topper no meal uses, and says so', () => {
    const list = build(FIXTURE, { date: '2027-01-02' })
    expect(find(list, 'cottage-cheese-2pct')).toMatchObject({ topper: grocery['cottage-cheese-2pct'].topper, now: { buy: '1 × 16 oz', need: null } })
    expect(list.byMeal.flatMap((m) => m.ingredients).some((i) => i.id === 'cottage-cheese-2pct')).toBe(false)
  })
  it('lists one the plan uses as an ordinary item', () => {
    const kefir = find(build(FIXTURE), 'kefir')
    expect(kefir.qty.need).toBe('120 g needed')
    expect(kefir.topper).toBeUndefined()
  })
  it('leaves a monthly topper under restock when no meal uses it', () => {
    for (const start of [null, { date: '2026-12-27' }, { date: '2027-01-02' }]) {
      const list = build(FIXTURE, start)
      const used = list.byMeal.some((m) => m.ingredients.some((i) => i.id === 'orgain'))
      expect(Boolean(find(list, 'orgain'))).toBe(used)
      expect(list.restock.find((r) => r.id === 'orgain')?.topper).toBe(used ? undefined : grocery.orgain.topper)
    }
  })
})

describe('full week tags', () => {
  it('keeps the flank steak on the list, tagged to buy Tuesday', () => {
    const flank = allItems(build(FIXTURE)).find((i) => i.id === 'flank-steak')
    expect(flank.qty).toEqual({ buy: '8 oz', need: '227 g' })
    expect(flank.now).toBeNull()
    expect(flank.later.map((l) => l.date)).toEqual(['2026-12-29'])
  })
})

describe('the list as text', () => {
  const qty = (buy) => ({ buy, need: null })
  const item = (name, buy, more) => ({ name, qty: qty(buy), now: qty(buy), later: [], ...more })

  it('groups by store and class, with notes in brackets', () => {
    const tue = { date: '2026-12-29', qty: qty('8 oz') }
    const list = {
      unmatched: [],
      stores: [
        { store: 'chinatown', classes: [{ class: 'veg', items: [item('Gai lan', '600 g', { now: null, later: [tue] })] }] },
        { store: 'supermarket', classes: [
          { class: 'meat', items: [item('Chicken breast', '32 oz', { qty: { buy: '32 oz', need: '907 g' }, later: [tue] }), item('Frozen shrimp', '1 × bag', {
            qty: { buy: '1 × bag', need: '340 g needed' }, restock: true,
            shelf: { brands: [{ store: 'Wegmans', name: 'A' }, { name: 'B' }], spec: 'raw', substitute: { item: 'prawns', note: 'same weight' } },
          })] },
          { class: 'dairy', items: [item('Fairlife', '1 × bottle', { restock: true, unplanned: true })] },
        ] },
      ],
    }
    expect(listText(list, 'Sun 12/27 – Sat 1/2')).toBe([
      'Shopping List: Sun 12/27 – Sat 1/2', '',
      'SUPERMARKET (Wegmans/Whole Foods)', '', 'Meat and Fish', '• Chicken breast: 32 oz / 2 lb (8 oz / 0.5 lb for Tue 12/29)', '• Frozen shrimp: 1 × bag, 340 g needed (only if low)', '  Wegmans: A; B', '  raw', "  If it's out: prawns (same weight)", '',
      'CHINATOWN', '', 'Veg', '• Gai lan: 600 g (for Tue 12/29)',
    ].join('\n'))
    expect(listText({ ...list, unmatched: ['durian'] })).toMatch(/^Shopping List\n[^]*\n\nNot on this list: durian$/)
    expect(listText({ unmatched: [], stores: [] })).toBeNull()
  })
  it('has every planned item of a real list once, and nothing else', () => {
    const list = build(FIXTURE)
    const lines = listText(list).split('\n').filter((l) => l.startsWith('• '))
    const planned = allItems(list).filter((i) => !i.unplanned)
    expect(lines).toHaveLength(planned.length)
    for (const i of planned) expect(lines.filter((l) => l.startsWith(`• ${i.name}: `))).toHaveLength(1)
    expect(listText(list)).not.toMatch(/undefined|null/)
  })
})
