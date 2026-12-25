// Huel as a page of options and as a stand-in for a meal. Pure.
import { SLOTS, addDays, daysBetween } from './dates.js'
import { sumMacros } from './week.js'

const byTime = (a, b) => {
  const [da, sa] = a.split(' ')
  const [db, sb] = b.split(' ')
  return da.localeCompare(db) || SLOTS.indexOf(sa) - SLOTS.indexOf(sb)
}

// Protein, then calories, low to high.
const byProtein = (a, b) => a.macros.protein_g - b.macros.protein_g || a.macros.calories - b.macros.calories

const KEEP_DAYS = 3 // a cooked batch portion is good through day 3

const baseOption = (h) => ({ id: 'none', name: 'Huel + frozen fruit', spec: h.base.spec_md, macros: h.base.macros })
const topperOptions = (h) =>
  Object.entries(h.toppers ?? {}).map(([id, t]) => ({ id, name: `Huel + fruit + ${t.name}`, addOn: t.name, macros: t.total }))

// Everything on the Huel page: plain, base, then the add-ons.
export function huelMenu(h) {
  return [
    ...(h.plain ? [{ id: 'plain', name: 'Huel + water', spec: h.plain.spec_md, macros: h.plain.macros }] : []),
    baseOption(h),
    ...topperOptions(h).sort(byProtein),
  ]
}

// Boba Tea Protein on its own, then with each topper it lists. Same order as Huel's.
export function bobaMenu(h) {
  const b = h.boba_shake
  if (!b) return []
  const withTopper = (b.toppers ?? []).filter((id) => h.toppers?.[id]).map((id) => ({
    id,
    addOn: h.toppers[id].name,
    macros: sumMacros([{ macros: b.macros }, { macros: h.toppers[id].add }]),
  }))
  return [{ id: 'plain', name: b.name, spec: b.spec_md, notes: b.notes_md, macros: b.macros }, ...withTopper.sort(byProtein)]
}

// The Huel to offer in place of a meal: the add-on the plan names, else the one
// closest in protein to the main (soup and sides stay). Null for a snack.
export function suggestHuel(meal, week, h) {
  if (meal.kind === 'snack') return null
  const options = [baseOption(h), ...topperOptions(h)]
  const named = meal.alt && options.find((o) => o.id === meal.alt.topper)
  const protein = meal.ownMacros.protein_g
  if (!named && protein == null) return null
  const gap = (o) => Math.abs(o.macros.protein_g - protein)
  const option = named || options.reduce((best, o) => (gap(o) < gap(best) ? o : best))
  return { ...option, notes: named ? meal.alt.notes : null, batchCost: batchCost(meal, week) }
}

function batchCost(meal, week) {
  if (meal.kind === 'batch_leftover') {
    const next = addDays(meal.date, 1)
    const slides = meal.cookedOn && daysBetween(meal.cookedOn, next) <= KEEP_DAYS
    return { type: slides ? 'slides' : 'binned', nextDay: slides ? next : null }
  }
  if (meal.kind === 'batch_cook') {
    const batch = week.batches.find((b) => b.id === meal.batchId)
    return { type: 'cook', feeds: [...batch.eatenAt, ...batch.spareEatenAt].filter((k) => k !== meal.key).sort(byTime) }
  }
  return null
}
