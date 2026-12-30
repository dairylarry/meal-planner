// The shopping list as plain text, to paste into Notes or give to an agent. So it says how
// much is needed, what to look for and what to buy if it's out. Pure.
import { formatDay } from './dates.js'
import { withPounds } from './format.js'

export const STORE_NAMES = { supermarket: 'Supermarket', chinatown: 'Chinatown', japanese: 'Japanese Market', online: 'Online' }
const HEADINGS = { supermarket: 'SUPERMARKET (Wegmans/Whole Foods)' } // others use the name
export const CLASS_NAMES = { meat: 'Meat and Fish', dairy: 'Dairy', protein: 'Protein', 'other-protein': 'Other Protein', carb: 'Carbs', veg: 'Veg', fruit: 'Fruit', aromatic: 'Aromatics', other: 'Other' }

// "for Tue 12/29", or "8 oz for Tue 12/29" when only part of it is bought later.
export const laterText = (item) =>
  item.later.map((l) => (item.now ? `${withPounds(l.qty.buy)} for ${formatDay(l.date)}` : `for ${formatDay(l.date)}`))

function line(item) {
  const notes = [item.restock && 'only if low', ...laterText(item)].filter(Boolean)
  // Food sold by weight is bought to the amount needed, so only packs say both.
  const need = item.qty.need?.endsWith('needed') ? `, ${item.qty.need}` : ''
  const { brands = [], spec, substitute } = item.shelf ?? {}
  return [
    `• ${item.name}: ${withPounds(item.qty.buy)}${need}${notes.length ? ` (${notes.join(', ')})` : ''}`,
    brands.length > 0 && `  ${brands.map((b) => (b.store ? `${b.store}: ${b.name}` : b.name)).join('; ')}`,
    spec && `  ${spec}`,
    substitute && `  If it's out: ${substitute.item}${substitute.note ? ` (${substitute.note})` : ''}`,
  ].filter(Boolean).join('\n')
}

// Every store, in the order the page has them, without items no meal needs.
// Null when there's nothing to buy.
export function listText(list, dates) {
  const stores = Object.keys(STORE_NAMES).flatMap((id) => {
    const classes = (list.stores.find((s) => s.store === id)?.classes ?? [])
      .map((c) => ({ name: CLASS_NAMES[c.class], items: c.items.filter((i) => !i.unplanned) }))
      .filter((c) => c.items.length)
    return classes.length ? [[HEADINGS[id] ?? STORE_NAMES[id].toUpperCase(), ...classes.map((c) => [c.name, ...c.items.map(line)].join('\n'))].join('\n\n')] : []
  })
  if (!stores.length) return null
  const missing = list.unmatched.length > 0 && `Not on this list: ${list.unmatched.join(', ')}`
  return [`Shopping List${dates ? `: ${dates}` : ''}`, ...stores, missing].filter(Boolean).join('\n\n')
}
