// Port of scripts/lib/catalog.rb: matches an ingredient `item` to catalog ids by
// name, aka or generic substitute (case-insensitive). An unmatched "a/b" is split and each half matched.
const norm = (s) => String(s ?? '').toLowerCase().trim()

export function createCatalog(items) {
  const index = new Map()
  // Generics go in first, so a real name or aka wins a collision.
  for (const [id, c] of Object.entries(items ?? {})) {
    if (c.substitute?.item) index.set(norm(c.substitute.item), id)
  }
  for (const [id, c] of Object.entries(items ?? {})) {
    for (const n of [c.name, ...(c.aka ?? [])]) if (n) index.set(norm(n), id)
  }
  const unmatched = new Set()

  function resolve(item) {
    const hit = index.get(norm(item))
    if (hit) return [hit]
    const text = String(item ?? '')
    if (text.includes('/')) {
      const parts = text.split('/').map((p) => p.trim())
      const ids = parts.map((p) => index.get(norm(p))).filter(Boolean)
      for (const p of parts) if (!index.has(norm(p))) unmatched.add(p)
      if (ids.length) return ids
    }
    unmatched.add(text)
    return []
  }

  return { items: items ?? {}, resolve, unmatched }
}

// What an ingredient weighs once cooked, for food the catalog gives a `cooked_yield`
// (rice): { dry, cooked } in grams. The cooked weight is an estimate, so it's to the
// nearest 10 g. One already measured cooked has no dry weight. Null for anything else.
export function cookedWeight(catalog, { item, grams, basis }) {
  const ids = catalog.resolve(item)
  const times = ids.length === 1 && catalog.items[ids[0]].cooked_yield
  if (!times || !grams) return null
  return basis === 'cooked' ? { dry: null, cooked: grams } : { dry: grams, cooked: Math.round((grams * times) / 10) * 10 }
}
