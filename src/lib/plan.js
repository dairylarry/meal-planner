// The week the app is showing, resolved once from the bundled data.
import { catalog, huel, standing, weeks } from './data.js'
import { suggestHuel } from './huel.js'
import { buildShopping } from './shopping.js'
import { getToday, pickWeek } from './today.js'
import { resolveWeek } from './week.js'

export const today = getToday()

const picked = pickWeek(weeks, today)

export const when = picked?.when ?? null // 'current' | 'upcoming' | 'past' | null
export const week = picked && resolveWeek(picked.week, standing)
export const eyeballGuide = standing.eyeball_guide
  ? { note: standing.eyeball_guide.note_md, rows: standing.eyeball_guide.rows ?? [] }
  : null

export const shoppingFrom = (start) => buildShopping(picked.week, standing, catalog, start)
export const huelFor = (meal) => suggestHuel(meal, week, huel)

// What to do on a day, assuming the main shop is on the first day of the week.
export function remindersFor(date) {
  const list = shoppingFrom(null)
  const items = list.stores.flatMap((s) => s.classes.flatMap((c) => c.items))
  return {
    buy: items.flatMap((i) => i.later.filter((l) => l.date === date).map((l) => ({ ...l, id: i.id, name: i.name, store: i.store }))),
    freeze: list.thaw.filter((t) => t.freezeOn === date),
    thaw: list.thaw.filter((t) => t.doOn === date),
  }
}
