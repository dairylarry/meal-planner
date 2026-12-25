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
