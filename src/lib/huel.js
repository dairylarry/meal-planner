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

// Amounts are text in the data ("2", "1¾"); as numbers they take their unit's plural.
const VULGAR = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 0.33, '⅔': 0.67 }
function toNumber(amount) {
  const m = String(amount).match(/^(\d*)([¼½¾⅓⅔]?)$/)
  return m && m[0] ? Number(m[1] || 0) + (VULGAR[m[2]] ?? 0) : amount
}

// Huel with fruit plus an add-on's own ingredients, with repeats (extra Huel) added up.
function ingredientsOf(...parts) {
  const out = []
  for (const i of parts.flatMap((p) => p?.ingredients ?? [])) {
    const amount = toNumber(i.amount)
    const same = out.find((o) => o.item === i.item && o.unit === i.unit)
    if (same) Object.assign(same, { amount: same.amount + amount, grams: same.grams + i.grams })
    else out.push({ ...i, amount })
  }
  return out
}

const baseOption = (h) => ({ id: 'none', name: 'Huel + frozen fruit', spec: h.base.spec_md, macros: h.base.macros, ingredients: ingredientsOf(h.base) })
const topperOptions = (h) =>
  Object.entries(h.toppers ?? {}).map(([id, t]) => ({ id, name: `Huel + fruit + ${t.name}`, addOn: t.name, macros: t.total, ingredients: ingredientsOf(h.base, t) }))

// Everything on the Huel page: plain, base, then the add-ons.
export function huelMenu(h) {
  return [
    ...(h.plain ? [{ id: 'plain', name: 'Huel + water', spec: h.plain.spec_md, macros: h.plain.macros }] : []),
    baseOption(h),
    ...topperOptions(h).sort(byProtein),
  ]
}

// The add-ons, with or without the fruit, shaken with water or Fairlife. Toppers marked
// `liquid: fairlife` are Fairlife combos, so the switch stands in for them.
// The shake with no add-on comes first.
export function huelAddOns(h, { fruit, fairlife }) {
  const shake = [fruit ? h.base : h.plain, ...(fairlife ? [{ macros: h.toppers.fairlife.add }] : [])]
  const addOns = Object.entries(h.toppers).filter(([, t]) => !t.liquid)
    .map(([id, t]) => ({ id, addOn: t.name, macros: sumMacros([...shake, { macros: t.add }]) }))
  return [{ id: 'none', name: 'Base Huel', macros: sumMacros(shake) }, ...addOns.sort(byProtein)]
}

// Each protein powder shaken with water, then with each topper it lists. Powders keep
// the data's order; toppers sort like Huel's.
export function shakeMenus(h) {
  return Object.entries(h.protein_shakes ?? {}).map(([id, s]) => {
    const withTopper = (s.toppers ?? []).filter((t) => h.toppers?.[t]).map((t) => ({
      id: t,
      addOn: h.toppers[t].name,
      macros: sumMacros([{ macros: s.macros }, { macros: h.toppers[t].add }]),
    }))
    return {
      id,
      name: s.name.split(',')[0], // "Orgain, water" -> "Orgain"
      menu: [{ id: 'plain', name: s.name, spec: s.spec_md, notes: s.notes_md, macros: s.macros }, ...withTopper.sort(byProtein)],
    }
  })
}

const MAX_PROTEIN_LOSS = 10 // g

// The Huel to offer in place of a meal: the add-on the plan names, else the closest to
// the main (soup and sides stay), by validate.rb's rule: closest in calories among those
// at most 10 g of protein short, or the most protein if none are. A dinner isn't offered
// one with caffeine, unless the plan names it. Null for a snack.
export function suggestHuel(meal, week, h) {
  if (meal.kind === 'snack') return null
  const options = [baseOption(h), ...topperOptions(h)]
  const named = meal.alt && options.find((o) => o.id === meal.alt.topper)
  const { calories, protein_g: protein } = meal.ownMacros
  if (!named && (protein == null || calories == null)) return null
  const offered = options.filter((o) => meal.slot !== 'dinner' || !h.toppers?.[o.id]?.caffeine)
  const gap = (o) => Math.abs(o.macros.calories - calories)
  const enough = offered.filter((o) => o.macros.protein_g >= protein - MAX_PROTEIN_LOSS)
  const moreProtein = (a, b) => b.macros.protein_g - a.macros.protein_g
  const option = named || (enough.length ? enough.sort((a, b) => gap(a) - gap(b) || moreProtein(a, b)) : offered.sort(moreProtein))[0]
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
