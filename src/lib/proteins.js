// The meat and fish on a day's meals, to see at a glance what to get out. Pure.

// Shelf-stable fish needs no cooking or thawing, so only what's kept cold counts.
const isMeat = (c) => c.category === 'protein' && c.protein_group === 'meat' && Boolean(c.sold_frozen || c.freezable || c.perishable_days != null || c.pack?.by === 'weight')

// One entry per meat per meal, in meal order. `status` is 'cook', 'batch' (cooked that
// day for several meals; grams are the whole raw batch) or 'prepped' (cooked earlier).
export function proteinsOn(day, week, catalog) {
  const meats = (ingredients) => ingredients.flatMap((i) => {
    const ids = catalog.resolve(i.item)
    return ids.filter((id) => isMeat(catalog.items[id])).map((id) => ({ id, grams: ids.length === 1 ? (i.grams ?? 0) : 0 }))
  })
  const potOf = (batchId) => {
    const cook = week.days.flatMap((d) => d.meals).find((m) => m.kind === 'batch_cook' && m.batchId === batchId)
    return meats((cook?.dishes ?? []).flatMap((d) => d.cook?.ingredients ?? []))
  }

  return day.meals.flatMap((m) => {
    const inPot = m.batchId != null ? potOf(m.batchId) : []
    const plated = meats([...m.dishes, ...m.sides, ...m.addOns].flatMap((d) => d.ingredients).concat(m.ingredients))
    const fresh = plated.filter((p) => !inPot.some((b) => b.id === p.id))
    const fromPot = m.kind === 'batch_cook' ? inPot : plated.filter((p) => !fresh.includes(p))
    const batch = week.batches.find((b) => b.id === m.batchId)
    const entries = [
      ...fromPot.map((p) => ({ ...p, status: m.kind === 'batch_cook' ? 'batch' : 'prepped' })),
      ...fresh.map((p) => ({ ...p, status: 'cook' })),
    ]
    const merged = new Map()
    for (const e of entries) {
      const seen = merged.get(e.id)
      if (seen) seen.grams += e.grams
      else merged.set(e.id, { ...e, slot: m.slot, name: catalog.items[e.id].name.replace(/^Frozen (.)/, (_, x) => x.toUpperCase()), servings: e.status === 'batch' ? batch?.portions ?? null : null })
    }
    return [...merged.values()]
  })
}
