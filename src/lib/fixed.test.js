import { describe, expect, it } from 'vitest'
import { startOfWeek } from './dates.js'
import { cleanPicks, countPicks, fixedMenu, fixedShopping, vegSides } from './fixed.js'
import { ROOT, grocery, loadWeek, rubyShopping, standing } from './test/ruby.js'

const PATH = 'data/fallback-week.yml'
const file = loadWeek(PATH)
const menu = fixedMenu(file, standing, grocery)
const everything = Object.fromEntries(menu.map((e) => [e.id, e.perWeek]))
const shop = (picks) => fixedShopping(menu, picks, standing, grocery)
const flankGrams = file.days.flatMap((d) => d.meals).flatMap((m) => m.dishes ?? []).flatMap((d) => d.ingredients).find((i) => i.item === 'flank steak').grams
const items = (list) => list.stores.flatMap((s) => s.classes.flatMap((c) => c.items))

describe('fixed menu', () => {
  it('has every meal of the week, with repeats merged under unique ids', () => {
    expect(countPicks(menu, everything)).toBe(file.days.flatMap((d) => d.meals).length)
    expect(new Set(menu.map((e) => e.id)).size).toBe(menu.length)
    expect(new Set(menu.map((e) => `${e.slot} ${e.meal.title}`)).size).toBe(menu.length)
    // Fixed Meals has no batches or open slots, so the list can treat every meal alone.
    expect(menu.filter((e) => !['standard', 'snack'].includes(e.meal.kind))).toEqual([])
  })
  it('groups lunches and dinners by meat or fish', () => {
    const group = (slot, title) => menu.find((e) => e.slot === slot && title.test(e.meal.title)).protein
    expect([/Beef/, /Flank/, /Lo Mein/, /Turkey/, /Salmon/, /Natto/].map((t) => group('dinner', t))).toEqual(['beef', 'beef', 'poultry', 'poultry', 'seafood', 'other'])
    expect([/Chicken/, /Tuna/, /Scramble/, /Sardines and Eggs/].map((t) => group('lunch', t))).toEqual(['poultry', 'seafood', 'other', 'other'])
    expect(menu.filter((e) => e.slot === 'lunch').at(-1)).toMatchObject({ protein: 'huel', perWeek: 0 }) // its own group, last
    expect(menu.filter((e) => ['breakfast', 'snack'].includes(e.slot)).map((e) => e.protein)).toEqual(menu.filter((e) => ['breakfast', 'snack'].includes(e.slot)).map(() => null))
  })
  it('adds extras: on the menu, bought when picked, not part of a full week', () => {
    const flank = file.days.flatMap((d) => d.meals).find((m) => /flank/i.test(m.title))
    const extras = ['Extra One', 'Extra Two'].map((title) => ({ ...flank, title }))
    const more = fixedMenu({ ...file, extras }, standing, grocery)
    const added = more.filter((e) => /^Extra/.test(e.meal.title))
    expect(added.map((e) => [e.id, e.protein, e.perWeek])).toEqual([['dinner-extra-one', 'beef', 0], ['dinner-extra-two', 'beef', 0]])
    expect(countPicks(more, Object.fromEntries(more.map((e) => [e.id, e.perWeek])))).toBe(28)
    const list = fixedShopping(more, { 'dinner-extra-one': 1, 'dinner-extra-two': 2 }, standing, grocery)
    expect(items(list).find((i) => i.id === 'flank-steak').qty.need).toBe(`${3 * flankGrams} g`)
  })
  it('marks the high-kcal meals', () => {
    const raw = [...file.days.flatMap((d) => d.meals), ...file.extras]
    const titles = (list) => [...new Set(list)].sort()
    expect(raw.some((m) => m.hi_kcal)).toBe(true)
    expect(titles(menu.filter((e) => e.hiKcal).map((e) => `${e.slot} ${e.meal.title}`))).toEqual(titles(raw.filter((m) => m.hi_kcal).map((m) => `${m.slot} ${m.title}`)))
  })
  it('drops saved picks it cannot use', () => {
    const { id } = menu[0]
    expect(cleanPicks(menu, { [id]: 2, gone: 3 })).toEqual({ [id]: 2 })
    for (const bad of [0, -1, 1.5, '2', null]) expect(cleanPicks(menu, { [id]: bad })).toEqual({})
    expect(cleanPicks(menu, null)).toEqual({})
  })
})

describe('fixed shopping list', () => {
  it('matches shopping.rb when every meal of the week is picked', () => {
    const rb = rubyShopping(`${ROOT}/${PATH}`)
    const line = (i) => `${i.store} | ${i.name} | ${i.qty.need ? `${i.qty.buy}  (${i.qty.need})` : i.qty.buy}`
    const plain = (s) => s.replace(/ {3}\[.*$/, '').replace(/^\w{3} \S+ /, '') // no tags, no pickup day
    expect(items(shop(everything)).map(line).sort()).toEqual([...rb.main, ...rb.pickups].map(plain).sort())
  })
  it('adds up servings and leaves out meals not picked', () => {
    const flank = menu.find((e) => /flank/i.test(e.meal.title))
    const grams = (list) => items(list).find((i) => i.id === 'flank-steak')?.qty.need
    expect([1, 2].map((n) => grams(shop({ [flank.id]: n })))).toEqual([`${flankGrams} g`, `${2 * flankGrams} g`])
    const list = shop({ [flank.id]: 2 })
    expect(items(list).some((i) => i.id === 'chicken-breast')).toBe(false)
    expect(list.byMeal).toHaveLength(1)
    expect(list.byMeal[0]).toMatchObject({ servings: 2, meal: { title: flank.meal.title } })
    expect(list.byMeal[0].ingredients.filter((i) => i.id === 'flank-steak')).toHaveLength(1)
  })
  it('says how long fresh meat keeps, with no dates', () => {
    const list = shop(everything)
    const keep = Object.fromEntries(items(list).map((i) => [i.id, i.keep]))
    expect(keep).toMatchObject({ 'chicken-breast': 'Use within 2 days or freeze', 'flank-steak': 'Use within 1 day or freeze', salmon: null, eggs: null })
    expect(items(list).flatMap((i) => i.later)).toEqual([])
    expect(list.thaw).toEqual([])
  })
  it('is empty with nothing picked', () => expect(items(shop({}))).toEqual([]))
})

describe('vegetable sides', () => {
  const sides = vegSides(file, standing)

  it('lists every side with its own macros, steps and id', () => {
    expect(sides.length).toBe(file.veg_sides.items.length)
    expect(new Set([...menu, ...sides].map((e) => e.id)).size).toBe(menu.length + sides.length)
    for (const s of sides) {
      expect(s.meal.macros.partial, s.id).toEqual([])
      expect(s.meal.how.steps.length, s.id).toBeGreaterThan(0)
    }
  })
  it('buys the picked sides, and nothing unknown', () => {
    const list = fixedShopping([...menu, ...sides], { 'veg-gai-lan': 2 }, standing, grocery)
    expect(items(list).find((i) => i.id === 'gai-lan').qty.buy).toBe('600 g')
    const all = fixedShopping(sides, Object.fromEntries(sides.map((s) => [s.id, 1])), standing, grocery)
    expect(all.unmatched).toEqual([])
    expect(all.byMeal.every((m) => m.ingredients.length)).toBe(true)
  })
  it('marks the meals that want one, without adding it to their numbers', () => {
    const raw = [...file.days.flatMap((d) => d.meals), ...file.extras].filter((m) => m.veg_side)
    const marked = menu.filter((e) => e.wantsVeg)
    expect(marked.map((e) => e.meal.title).sort()).toEqual([...new Set(raw.map((m) => m.title))].sort())
    for (const e of marked) expect(e.meal.ownMacros.calories).toBe(raw.find((m) => m.title === e.meal.title).macros.calories)
  })
})

it('finds the Sunday a week starts on', () => {
  expect(['2027-01-03', '2027-01-04', '2027-01-09'].map(startOfWeek)).toEqual(Array(3).fill('2027-01-03'))
})
