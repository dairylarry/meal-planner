// Cooking instructions as { steps, note, ordered }.
// Uses a dish's `steps` list. Without one, splits the notes paragraph by sentence,
// which can catch asides too, so those lines aren't numbered.
function sentences(text) {
  const out = []
  let bold = false
  let from = 0
  for (let i = 0; i < text.length; i++) {
    if (text.startsWith('**', i)) { bold = !bold; i++ }
    // A sentence ends at ". " outside bold, or where a bold sentence closes.
    const closed = !bold && (/[.!?]/.test(text[i]) || /[.!?]\*\*$/.test(text.slice(from, i + 1)))
    if (closed && (i + 1 === text.length || text[i + 1] === ' ')) {
      out.push(text.slice(from, i + 1).trim())
      from = i + 1
    }
  }
  const rest = text.slice(from).trim()
  return rest ? [...out, rest] : out
}

export function instructions({ steps, notes_md: notes }) {
  if (steps?.length) return { steps, note: notes ?? null, ordered: true }
  return { steps: sentences((notes ?? '').replace(/\s+/g, ' ').trim()), note: null, ordered: false }
}
