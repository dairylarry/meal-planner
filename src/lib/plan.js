// The week the app is showing, resolved once from the bundled data.
import { cookedWeight, createCatalog } from './catalog.js'
import { catalog, fallbackWeek, huel, standing, weeks } from './data.js'
import { fixedMenu, fixedShopping, vegSides } from './fixed.js'
import { suggestHuel } from './huel.js'
import { prepareOn } from './prepare.js'
import { proteinsOn } from './proteins.js'
import { buildShopping } from './shopping.js'
import { getToday, pickWeek } from './today.js'
import { resolveWeek } from './week.js'

export const today = getToday()

const picked = pickWeek(weeks, today)

export const when = picked?.when ?? null // 'current' | 'upcoming' | 'past' | null
export const week = picked && resolveWeek(picked.week, standing)
const guide = standing.eating_out?.eyeball_guide
export const eyeballGuide = guide
  ? { note: guide.note_md, rows: guide.rows ?? [] }
  : null

export const shoppingFrom = (start) => buildShopping(picked.week, standing, catalog, start)
export const fixedMeals = fallbackWeek ? fixedMenu(fallbackWeek, standing, catalog) : []
export const fixedSides = fallbackWeek ? vegSides(fallbackWeek, standing) : []
export const sidesNote = fallbackWeek?.veg_sides?.note_md ?? null
export const fixedEntries = [...fixedMeals, ...fixedSides] // everything that can be picked
export const fixedShoppingFor = (picks) => fixedShopping(fixedEntries, picks, standing, catalog)
export const proteinsFor = (day) => proteinsOn(day, week, createCatalog(catalog))
const products = createCatalog(catalog)
export const cookedOf = (ingredient) => cookedWeight(products, ingredient)
// The Huel swap for a meal, its ingredients under the names on the shopping list.
export function huelFor(meal) {
  const h = suggestHuel(meal, week, huel)
  return h && { ...h, ingredients: h.ingredients.map((i) => ({ ...i, item: catalog[products.resolve(i.item)[0]]?.name ?? i.item })) }
}

// What to do on a day, assuming the main shop is on the first day of the week.
export function remindersFor(date) {
  const list = shoppingFrom(null)
  const items = list.stores.flatMap((s) => s.classes.flatMap((c) => c.items))
  return {
    buy: items.flatMap((i) => i.later.filter((l) => l.date === date).map((l) => ({ ...l, id: i.id, name: i.name, store: i.store }))),
    freeze: list.thaw.filter((t) => t.freezeOn === date),
    thaw: list.thaw.filter((t) => t.doOn === date),
    prepare: prepareOn(date, weeks).map((p) => ({ ...p, doOn: date, name: standing.recipes?.[p.id]?.name ?? p.id.replaceAll('-', ' ') })),
  }
}
