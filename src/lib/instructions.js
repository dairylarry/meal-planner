// Cooking instructions as { time, steps, note, ordered }.
// Uses a `steps` list when the plan has one. Otherwise splits the notes paragraph
// by sentence, which can catch asides too, so those lines aren't numbered.
const isTime = (s) => /^\*\*[^*]*\d+\s*min[^*]*\*\*$/.test(s)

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

export function instructions({ steps, time, notes_md: notes }) {
  if (steps?.length) return { time: time ?? null, steps, note: notes ?? null, ordered: true }
  const all = sentences((notes ?? '').replace(/\s+/g, ' ').trim())
  const found = all.find(isTime)
  return {
    time: time ?? (found ? found.replaceAll('**', '').replace(/\.$/, '') : null),
    steps: all.filter((s) => !isTime(s)),
    note: null,
    ordered: false,
  }
}
