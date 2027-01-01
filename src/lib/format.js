// Display text shared by the views.
import { formatDay } from './dates.js'

export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

// Title Case for headings: "tuna pouch and apple" -> "Tuna Pouch and Apple".
// Units stay lowercase, and capitals already in the text are kept.
const SMALL = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'from', 'in', 'of', 'on', 'or', 'over', 'the', 'to', 'with', 'g', 'oz', 'ml', 'lb', 'tsp', 'tbsp', 'kcal'])
export const titleCase = (s) => cap(s.replace(/[\p{L}\d'’]+/gu, (w) => (SMALL.has(w) ? w : cap(w))))

export const num = (n) => (n == null ? '—' : (Math.round(n * 10) / 10).toLocaleString('en-US'))

// "2026-12-29 dinner" -> "Tue 12/29 dinner"
export const formatMeal = (key) => {
  const [date, slot] = key.split(' ')
  return `${formatDay(date)} ${slot}`
}

// What a meal's macros cover, when that isn't obvious: several dishes, or a batch
// whose ingredients are listed for every portion. Null for a plain single dish.
export function macrosCover(meal) {
  const parts = meal.dishes.length + meal.sides.length + meal.addOns.length
  const cover = [parts > 1 && 'whole meal', meal.kind === 'batch_cook' && 'one plate'].filter(Boolean)
  return cover.length ? cap(cover.join(', ')) : null
}

// "32 oz" -> "32 oz / 2 lb", for meat sold by weight. Pack sizes pass through.
export const withPounds = (buy) => {
  const oz = Number(buy.match(/^(\d+) oz$/)?.[1])
  return oz ? `${buy} / ${num(oz / 16)} lb` : buy
}

const FRACTIONS = [[0.25, '1/4'], [0.33, '1/3'], [0.375, '3/8'], [0.5, '1/2'], [0.67, '2/3'], [0.75, '3/4']]
function amountText(n) {
  if (typeof n !== 'number') return String(n)
  const whole = Math.trunc(n)
  const hit = FRACTIONS.find(([v]) => Math.abs(n - whole - v) < 0.006)
  return hit ? `${whole ? `${whole} ` : ''}${hit[1]}` : num(n)
}

const PLURALS = { clove: 'cloves', slice: 'slices', can: 'cans', cup: 'cups', scoop: 'scoops', head: 'heads', bunch: 'bunches', piece: 'pieces', pouch: 'pouches', container: 'containers' }
const unitText = (amount, unit) => (amount > 1 ? (PLURALS[unit] ?? unit) : unit)

// "75 g dry / ≈230 g cooked", from cookedWeight
export const formatCooked = ({ dry, cooked }) => (dry == null ? `${num(cooked)} g cooked` : `${num(dry)} g dry / ≈${num(cooked)} g cooked`)

// "9 oz (255 g)", "1/2 cup (40 g)", "150 g", "2"
export function formatAmount({ amount, unit, grams }) {
  const g = grams != null ? `${num(grams)} g` : null
  if (amount == null || unit === 'g') return g ?? (amount != null ? `${num(amount)} g` : '')
  const plain = typeof amount === 'string' || !unit || unit === 'ea' || unit === 'egg'
  const text = plain ? amountText(amount) : `${amountText(amount)} ${unitText(amount, unit)}`
  return g ? `${text} (${g})` : text
}
