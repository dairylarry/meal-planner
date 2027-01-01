// Derives the shopping list from a week file. Port of scripts/shopping.rb, with
// two deliberate differences in "from" mode: it can leave out some of the first
// day's meals, and a batch cooked before the start (or left out) counts as made, so none of it is bought again.
// Pure: takes data, imports no YAML.
import { createCatalog } from './catalog.js'
import { SLOTS, addDays, daysBetween, formatDay, isFrom } from './dates.js'

export const STORES = ['supermarket', 'chinatown', 'japanese', 'online']
export const CLASSES = ['meat', 'dairy', 'protein', 'other-protein', 'carb', 'veg', 'fruit', 'aromatic', 'other']

const COUNT_UNITS = new Set(['ea', 'egg', 'can', 'slice', 'head', 'bunch', 'clove', 'dozen', 'piece', 'pouch'])
const OZ = 28.3495
const clean = (n) => Math.round(n * 1e6) / 1e6
const ceilDiv = (a, b) => Math.ceil(clean(a / b))

// Protein splits by the catalog's protein_group. Without one, an item stays under
// plain 'protein', unless it's flagged as dairy.
const PROTEIN_CLASSES = { meat: 'meat', dairy: 'dairy', other: 'other-protein' }
function classOf(c) {
  if (c.category === 'protein') return PROTEIN_CLASSES[c.protein_group] ?? (c.dairy ? 'dairy' : 'protein')
  return CLASSES.includes(c.category) ? c.category : 'other'
}

// start: null for the full week, or { date, slots } for "from this day on" (see isFrom).
// Its `uncooked` lists batches that should be made by then but aren't: every serving
// still to be eaten is bought, to cook fresh. Any other batch is assumed made.
export function buildShopping(file, standing, grocery, start = null) {
  const catalog = createCatalog(grocery)
  const { uses: all, remade, earlier } = collectUses(file, standing.recipes ?? {}, catalog, start)
  const uses = all.filter((u) => !u.have)
  const shopDay = start?.date ?? file.week.id

  const byItem = new Map()
  for (const u of uses) {
    if (!byItem.has(u.id)) byItem.set(u.id, [])
    byItem.get(u.id).push(u)
  }

  const items = []
  const thaw = []
  for (const [id, list] of byItem) {
    const c = catalog.items[id]
    const plan = planPurchase(c, list, shopDay)
    thaw.push(...plan.thaw.map((t) => ({ id, name: c.name, ...t })))
    items.push({
      id,
      name: c.name,
      store: c.store,
      class: classOf(c),
      shelf: shelfDetail(c),
      restock: c.cadence === 'monthly', // a staple: buy it if it's low
      qty: quantity(c, list), // everything, if bought in one trip
      now: plan.now.length ? quantity(c, plan.now) : null,
      later: plan.later.map(({ date, uses: u }) => ({ date, qty: quantity(c, u), for: mealKeys(u) })),
    })
  }

  const byMeal = groupByMeal(file, all, catalog, start)
  const onHand = all.filter((u) => u.have)
  const have = haveList(catalog, onHand)
  for (const u of onHand) {
    const c = catalog.items[u.id]
    if (inFreezer(c)) thaw.push({ id: u.id, name: c.name, ...thawFor(u, shopDay, false) })
  }
  const planned = new Set(all.map((u) => u.id))
  if (byMeal.length) items.push(...unplannedItems(catalog, planned))

  return {
    shopDay,
    stores: groupItems(items),
    thaw: thaw.sort((a, b) => a.doOn.localeCompare(b.doOn) || a.name.localeCompare(b.name)),
    have,
    restock: restockList(catalog, planned),
    byMeal,
    earlier, // batches due before the start that later meals still need
    remade, // batches to cook again, with the rice they need
    unmatched: [...catalog.unmatched],
  }
}

// Listed every week even when no meal uses them, one pack each: the `main_list` staples,
// and shake toppers, so a shake is always possible. Only an unplanned topper carries
// `topper`. Other monthly items no meal uses are under restock.
function unplannedItems(catalog, planned) {
  return Object.entries(catalog.items)
    .filter(([id, c]) => !neverListed(c) && !planned.has(id) && (c.main_list || (c.topper && c.cadence !== 'monthly')))
    .map(([id, c]) => {
      const qty = { buy: c.pack?.unit ? `1 × ${c.pack.unit}` : '1', need: null }
      const tags = c.main_list ? { restock: true } : { restock: false, topper: c.topper }
      return { id, name: c.name, store: c.store, class: classOf(c), shelf: shelfDetail(c), ...tags, unplanned: true, qty, now: qty, later: [] }
    })
}

// Pantry seasonings are always on hand, and supplements are bought separately.
const neverListed = (c) => Boolean(c.on_hand) || c.category === 'supplement'

// ---- what: every ingredient to buy, tagged with the meal that uses it ----------

function collectUses(file, recipes, catalog, start) {
  const uses = []
  const add = (ing, date, slot, extra = {}) => {
    const ids = catalog.resolve(ing.item)
    for (const id of ids) {
      if (neverListed(catalog.items[id])) continue
      uses.push({
        id,
        date,
        slot,
        // An "a/b" line can't say how its grams split, so only the count survives.
        grams: ids.length === 1 ? Number(ing.grams ?? 0) : 0,
        count: typeof ing.amount === 'number' && COUNT_UNITS.has(String(ing.unit)) ? ing.amount : 0,
        ingredient: ing,
        have: Boolean(ing.on_hand), // already in the freezer or pantry, for this plan only
        ...extra,
      })
    }
  }

  const meals = (file.days ?? []).flatMap((d) => (d.meals ?? []).map((m) => ({ ...m, date: d.date })))

  const batches = new Map()
  for (const m of meals) {
    if (!m.batch) continue
    const dish = (m.dishes ?? []).find((d) => d.cook)
    const cookIngredients = dish?.cook.cook_ingredients ?? []
    const cookIds = new Set(cookIngredients.flatMap((i) => catalog.resolve(i.item)))
    batches.set(m.batch.id, {
      cook: m,
      cookIngredients,
      cookIds,
      // Plated ingredients that aren't in the pot: bought fresh for each portion.
      extras: (dish?.ingredients ?? []).filter((i) => !catalog.resolve(i.item).some((id) => cookIds.has(id))),
    })
  }

  const remade = []
  const earlier = []
  for (const [id, b] of batches) {
    const made = !isFrom(start, b.cook.date, b.cook.slot)
    if (!made) for (const ing of b.cookIngredients) add(ing, b.cook.date, b.cook.slot, { batchCook: id })

    const { portions } = b.cook.batch
    const eaters = meals
      .filter((m) => (m.batch?.id ?? m.batch_ref) === id && isFrom(start, m.date, m.slot))
      .sort(byTime)
      .slice(0, portions)
    // A partial week can show fewer eaters than portions; the whole batch is still bought.
    while (!made && eaters.length < portions) eaters.push(b.cook)
    for (const m of eaters) for (const ing of b.extras) add(ing, m.date, m.slot)

    // Spare rice or sweet potato for another meal counts too.
    const spareFor = meals.filter((m) => m.carb_from === id && isFrom(start, m.date, m.slot))
    if (!made || !(eaters.length + spareFor.length)) continue
    const spareIds = spareFor.flatMap((m) => (m.dishes ?? []).flatMap((d) => d.ingredients ?? []))
      .filter((i) => i.role === 'carb').flatMap((i) => catalog.resolve(i.item)).filter((c) => b.cookIds.has(c))
    earlier.push({
      id,
      title: b.cook.title ?? null,
      for: mealKeys(eaters),
      // Other meals that only take its spare rice or sweet potato.
      spare: spareFor.length ? { name: [...new Set(spareIds)].map((c) => catalog.items[c].name).join(', '), for: mealKeys(spareFor) } : null,
    })
    if (!start.uncooked?.includes(id)) continue
    b.remade = true
    // One plate's worth of what was in the pot, for each serving left.
    const plate = (b.cook.dishes ?? []).find((d) => d.cook).ingredients ?? []
    const fromPot = plate.filter((i) => catalog.resolve(i.item).some((c) => b.cookIds.has(c)))
    for (const m of eaters) for (const ing of fromPot) add(ing, m.date, m.slot, { remade: id })
    remade.push({ id, title: b.cook.title ?? null, servings: eaters.length })
  }

  for (const m of meals) {
    if (!isFrom(start, m.date, m.slot)) continue
    for (const id of m.add_ons ?? []) {
      for (const ing of recipes[id]?.ingredients ?? []) add(ing, m.date, m.slot, { addOn: id })
    }
    if (m.kind === 'standard') {
      const batch = batches.get(m.carb_from)
      const spare = batch && !batch.remade ? batch.cookIds : new Set() // spare rice or sweet potato came with the batch
      const extra = batch?.remade ? { remade: m.carb_from } : {}
      for (const ing of (m.dishes ?? []).flatMap((d) => d.ingredients ?? [])) {
        if (ing.role === 'carb' && catalog.resolve(ing.item).some((id) => spare.has(id))) continue
        add(ing, m.date, m.slot, ing.role === 'carb' ? extra : {})
      }
    } else if (m.kind === 'batch_cook' || m.kind === 'batch_leftover') {
      for (const ing of (m.sides ?? []).flatMap((d) => d.ingredients ?? [])) add(ing, m.date, m.slot)
    } else if (m.kind === 'snack') {
      for (const ing of m.ingredients ?? []) add(ing, m.date, m.slot)
    }
    // open_slot: eaten out, never shopped
  }
  return { uses, earlier, remade: remade.map((r) => ({ ...r, rice: riceFor(uses.filter((u) => u.remade === r.id), catalog) })) }
}

// How much rice to cook for a batch being made again. Some rice is only cooked in set
// amounts (`batch_g`, smallest first), so round up to one of those.
function riceFor(uses, catalog) {
  const ids = [...new Set(uses.map((u) => u.id))].filter((id) => catalog.items[id].cooked_yield)
  return ids.map((id) => {
    const list = uses.filter((u) => u.id === id)
    const need = clean(list.reduce((n, u) => n + u.grams, 0))
    const sizes = catalog.items[id].batch_g
    const cook = sizes ? (sizes.find((g) => g >= need) ?? sizes.at(-1)) : need
    return { id, name: catalog.items[id].name, servings: list.length, need, cook, scoops: sizes ? cook / sizes[0] : null }
  })
}

const byTime = (a, b) => a.date.localeCompare(b.date) || SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot)
const mealKeys = (uses) => [...new Set([...uses].sort(byTime).map((u) => `${u.date} ${u.slot}`))]

// ---- when: buy now, buy later, or freeze and thaw --------------------------------

function thawFor(u, shopDay, freeze) {
  const sameDay = u.date === shopDay
  return {
    doOn: sameDay ? u.date : addDays(u.date, -1),
    method: sameDay ? 'cold-water' : 'overnight',
    grams: u.grams,
    freezeOn: freeze ? shopDay : null, // set aside and freeze when you get home
    for: `${u.date} ${u.slot}`,
  }
}

// Meat or fish that's already on hand is assumed to be frozen.
const inFreezer = (c) => c.category === 'protein' && Boolean(c.freezable || c.sold_frozen) && c.thaw_reminder !== false

function planPurchase(c, list, shopDay) {
  const plan = scheduleTrips(c, list, shopDay)
  // Some food thaws in minutes, so the catalog can switch its reminder off.
  return c.thaw_reminder === false ? { ...plan, thaw: [] } : plan
}

function scheduleTrips(c, list, shopDay) {
  const uses = [...list].sort(byTime)
  const thawOf = (u, freeze) => thawFor(u, shopDay, freeze)
  if (c.sold_frozen) return { now: uses, later: [], thaw: uses.map((u) => thawOf(u, false)) }

  const keeps = (u) => c.perishable_days == null || daysBetween(shopDay, u.date) <= c.perishable_days
  const now = uses.filter(keeps)
  let late = uses.filter((u) => !keeps(u))
  if (c.freezable && c.store !== 'chinatown') {
    return { now: [...now, ...late], later: [], thaw: late.map((u) => thawOf(u, true)) }
  }
  const later = []
  while (late.length) {
    const { date } = late[0]
    const covered = (u) => daysBetween(date, u.date) <= c.perishable_days
    later.push({ date, uses: late.filter(covered) })
    late = late.filter((u) => !covered(u))
  }
  return { now, later, thaw: [] }
}

// ---- how much: { buy: "1 × dozen", need: "7 needed" } ------------------------------

function quantity(c, uses) {
  const pack = c.pack ?? {}
  const g = clean(uses.reduce((n, u) => n + u.grams, 0))
  const n = clean(uses.reduce((t, u) => t + u.count, 0))
  const grams = `${Math.round(g)} g`
  const q = (buy, need = null) => ({ buy, need })

  if (c.category === 'aromatic') return q(g > 0 ? grams : 'as needed')
  if (pack.by === 'weight' && g > 0) {
    return c.category === 'protein' ? q(`${Math.round(g / OZ)} oz`, grams) : q(grams)
  }
  if (pack.grams && g > 0) return q(`${ceilDiv(g, pack.grams)} × ${pack.unit}`, `${grams} needed`)
  if (pack.count && n > 0) return q(`${ceilDiv(n, pack.count)} × ${pack.unit}`, `${Math.ceil(n)} needed`)
  if (pack.unit === 'ea' && n > 0) return q(String(Math.ceil(n)))
  if (pack.unit === 'ea' && g > 0 && pack.each_grams) return q(String(ceilDiv(g, pack.each_grams)), `${grams} needed`)
  if (['head', 'bunch'].includes(pack.unit)) return q(`1 × ${pack.unit}`)
  if (g > 0) return q(grams)
  if (n > 0) return q(`${Math.trunc(n)} × ${pack.unit ?? 'ea'}`)
  return q('as needed')
}

// ---- what to look for on the shelf: brand per store, spec, and what to buy if it's out

const BRAND_STORES = { wegmans: 'Wegmans', whole_foods: 'Whole Foods', any: null }

function shelfDetail(c) {
  const brands = Object.entries(c.products ?? {}).map(([k, name]) => ({
    store: k in BRAND_STORES ? BRAND_STORES[k] : k.replaceAll('_', ' '),
    name,
  }))
  const spec = c.spec_match ?? null
  const substitute = c.substitute?.item ? { item: c.substitute.item, note: c.substitute.note ?? null } : null
  return brands.length || spec || substitute ? { brands, spec, substitute } : null
}

// ---- output shapes --------------------------------------------------------------------

function groupItems(items) {
  return STORES.map((store) => ({
    store,
    classes: CLASSES.map((cls) => ({
      class: cls,
      items: items
        .filter((i) => i.store === store && i.class === cls)
        .sort((a, b) => a.name.localeCompare(b.name)),
    })).filter((g) => g.items.length),
  })).filter((s) => s.classes.length)
}

// Food the plan marks as already bought: not on the list, but worth checking for.
function haveList(catalog, uses) {
  return [...new Set(uses.map((u) => u.id))].map((id) => {
    const list = uses.filter((u) => u.id === id)
    return { id, name: catalog.items[id].name, qty: quantity(catalog.items[id], list), for: mealKeys(list) }
  }).sort((a, b) => a.name.localeCompare(b.name))
}

// Monthly staples no meal uses this week.
function restockList(catalog, planned) {
  return Object.entries(catalog.items)
    .filter(([id, c]) => c.cadence === 'monthly' && !neverListed(c) && !c.main_list && !planned.has(id))
    .map(([id, c]) => ({ id, name: c.name, store: c.store, topper: c.topper ?? null }))
    .sort((a, b) => STORES.indexOf(a.store) - STORES.indexOf(b.store) || a.name.localeCompare(b.name))
}

// Every meal in range with what is bought for it, or already on hand. A batch's ingredients sit under
// its cook; a leftover lists only its fresh extras, sides and soup.
function groupByMeal(file, uses, catalog, start) {
  return (file.days ?? []).flatMap((d) =>
    (d.meals ?? [])
      .filter((m) => isFrom(start, d.date, m.slot))
      .map((m) => ({
        key: `${d.date} ${m.slot}`,
        day: formatDay(d.date),
        slot: m.slot,
        kind: m.kind,
        title: m.title ?? null,
        ingredients: uses
          .filter((u) => u.date === d.date && u.slot === m.slot)
          .sort((a, b) => Boolean(a.addOn) - Boolean(b.addOn)) // the main first, then soup
          .map((u) => ({
            id: u.id,
            name: catalog.items[u.id].name,
            amount: u.ingredient.amount ?? null,
            unit: u.ingredient.unit ?? null,
            grams: u.ingredient.grams ?? null,
            have: u.have,
            batchCook: u.batchCook ?? null,
            addOn: u.addOn ?? null,
          })),
      })),
  )
}
