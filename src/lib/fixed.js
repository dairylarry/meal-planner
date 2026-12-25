// Fixed Meals: the fallback week as an undated menu. Pick meals and quantities, and the
// shopping list covers those. Pure.
import { SLOTS } from './dates.js'
import { buildShopping } from './shopping.js'
import { resolveWeek } from './week.js'

const slug = (s) => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '')

// Each different meal once, by slot. `perWeek` is how often the week has it.
// Meals merge when slot, title, ingredients and add-ons match.
export function fixedMenu(file, standing) {
  const raw = new Map(file.days.flatMap((d) => d.meals.map((m) => [`${d.date} ${m.slot}`, m])))
  const byContent = new Map()
  for (const meal of resolveWeek(file, standing).days.flatMap((d) => d.meals)) {
    const source = raw.get(meal.key)
    const content = JSON.stringify([meal.slot, meal.title, source.ingredients, source.dishes?.map((d) => d.ingredients), source.add_ons])
    const seen = byContent.get(content)
    if (seen) seen.perWeek += 1
    else byContent.set(content, { id: `${meal.slot}-${slug(meal.title)}`, slot: meal.slot, perWeek: 1, meal, source })
  }
  return [...byContent.values()].sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot))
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
