// Fixed Meals: the fallback week as an undated menu. Pick meals and quantities, and the
// shopping list covers those. Pure.
import { createCatalog } from './catalog.js'
import { SLOTS } from './dates.js'
import { buildShopping } from './shopping.js'
import { resolveWeek } from './week.js'

const slug = (s) => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '')

// Lunches and dinners are grouped by their meat or fish. By catalog id, because the
// catalog only says "meat". Sardines are left out on purpose: those meals go under Other.
// Huel comes last, as its own group.
export const PROTEINS = ['beef', 'poultry', 'seafood', 'other', 'huel']
const PROTEIN_OF = {
  'ground-beef': 'beef',
  'flank-steak': 'beef',
  ribeye: 'beef',
  'chicken-breast': 'poultry',
  'chicken-thigh': 'poultry',
  'ground-turkey': 'poultry',
  salmon: 'seafood',
  shrimp: 'seafood',
  'tuna-pouch': 'seafood',
  'huel-black': 'huel',
}

// The first meat or fish on the plate, or Huel; soup doesn't count. Null for a slot that isn't grouped.
function proteinOf(meal, catalog) {
  if (!['lunch', 'dinner'].includes(meal.slot)) return null
  const ids = meal.dishes.flatMap((d) => d.ingredients).flatMap((i) => catalog.resolve(i.item))
  return PROTEIN_OF[ids.find((id) => PROTEIN_OF[id])] ?? 'other'
}

// Each different meal once, by slot and then protein. `perWeek` is how often the week has
// it: 0 for one of the file's `extras`, which are on the menu but not on any day.
// Meals merge when slot, title, ingredients and add-ons match.
export function fixedMenu(file, standing, grocery) {
  const catalog = createCatalog(grocery)
  // Each extra gets a made-up day, so it resolves like any other meal.
  const extras = (file.extras ?? []).map((m, n) => ({ date: `extra-${n}`, meals: [m] }))
  const days = [...file.days, ...extras]
  const raw = new Map(days.flatMap((d) => d.meals.map((m) => [`${d.date} ${m.slot}`, m])))
  const byContent = new Map()
  for (const meal of resolveWeek({ ...file, days }, standing).days.flatMap((d) => d.meals)) {
    const source = raw.get(meal.key)
    const content = JSON.stringify([meal.slot, meal.title, source.ingredients, source.dishes?.map((d) => d.ingredients), source.add_ons])
    const seen = byContent.get(content)
    const perWeek = meal.date.startsWith('extra-') ? 0 : 1
    if (seen) seen.perWeek += perWeek
    else byContent.set(content, { id: `${meal.slot}-${slug(meal.title)}`, slot: meal.slot, protein: proteinOf(meal, catalog), perWeek, wantsVeg: Boolean(source.veg_side), hiKcal: Boolean(source.hi_kcal), meal, source })
  }
  return [...byContent.values()].sort((a, b) =>
    SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || PROTEINS.indexOf(a.protein) - PROTEINS.indexOf(b.protein))
}

// The vegetable sides, as entries that pick and shop like meals. A snack is the closest
// kind: ingredients and steps, no dishes.
export function vegSides(file, standing) {
  const items = file.veg_sides?.items ?? []
  const sources = items.map((i) => ({ ...i, slot: 'veg', kind: 'snack' }))
  const days = sources.map((m, n) => ({ date: `side-${n}`, meals: [m] }))
  return resolveWeek({ ...file, days }, standing).days.map((d, n) =>
    ({ id: items[n].id, slot: 'veg', protein: null, perWeek: 0, wantsVeg: false, hiKcal: false, meal: d.meals[0], source: sources[n] }))
}

// The saved quantities, without meals that have left the menu or numbers that make no sense.
export function cleanPicks(menu, saved) {
  return Object.fromEntries(menu.map(({ id }) => [id, saved?.[id]]).filter(([, n]) => Number.isInteger(n) && n > 0))
}

export const countPicks = (entries, picks) => entries.reduce((n, e) => n + (picks[e.id] ?? 0), 0)

const KEEPS_BRIEFLY = 3 // days

// There are no dates to plan pickups or thawing around, so say how long it keeps.
function keepText(c) {
  if (c.sold_frozen || c.perishable_days == null || c.perishable_days > KEEPS_BRIEFLY) return null
  const days = c.perishable_days === 1 ? '1 day' : `${c.perishable_days} days`
  return `Use within ${days}${c.freezable ? ' or freeze' : ''}`
}

// The list for the picked meals. Puts every serving on one made-up day, each in a slot of
// its own, so buildShopping adds them up as a single trip.
export function fixedShopping(menu, picks, standing, grocery) {
  const date = '2000-01-01'
  const picked = menu.filter((e) => picks[e.id])
  const servings = picked.flatMap((e) =>
    Array.from({ length: picks[e.id] }, (_, n) => ({ ...e.source, slot: `${e.id}/${n}` })))
  const list = buildShopping({ week: { id: date }, days: [{ date, meals: servings }] }, standing, grocery)
  const ingredients = new Map(list.byMeal.map((m) => [m.slot, m.ingredients]))
  return {
    ...list,
    thaw: [],
    stores: list.stores.map((s) => ({
      ...s,
      classes: s.classes.map((c) => ({ ...c, items: c.items.map((i) => ({ ...i, keep: keepText(grocery[i.id]) })) })),
    })),
    byMeal: picked.map((e) => ({ id: e.id, servings: picks[e.id], meal: e.meal, ingredients: ingredients.get(`${e.id}/0`) })),
  }
}
