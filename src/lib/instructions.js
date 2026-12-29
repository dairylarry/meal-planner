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

// A note's topics: a new one starts at each bold label that opens a sentence.
const topics = (text) => text.trim().split(/(?<=[.!?]\)?) (?=\*\*)/)

// Moves the "Soup swap" topic from a main's note to the soup's own, where it's looked for.
export function moveSoupSwap(main, soup) {
  const all = main.note ? topics(main.note) : []
  const swap = all.filter((t) => /^\*\*soup swap/i.test(t))
  if (!swap.length) return [main, soup]
  const join = (parts) => parts.filter(Boolean).join(' ') || null
  return [{ ...main, note: join(all.filter((t) => !swap.includes(t))) }, { ...soup, note: join([soup.note, ...swap]) }]
}

// Lays out a one-paragraph note as Markdown blocks: each bold topic is a bullet
// (a lone topic stays a paragraph), and "intro: a · b · c" becomes a list under it.
// A note with line breaks is left alone.
export function layOutNote(text) {
  if (text.trim().includes('\n')) return text
  const laidOut = topics(text).map((topic) => {
    const blocks = ['']
    for (const s of sentences(topic)) {
      const list = s.match(/^(.*?:(?:\*\*)?) (.+ · .+)$/)
      if (list) {
        blocks[blocks.length - 1] += ` ${list[1]}`
        blocks.push(list[2].replace(/\.$/, '').split(' · ').map((o) => `- ${o}`).join('\n'), '')
      } else blocks[blocks.length - 1] += ` ${s}`
    }
    return blocks.map((b) => b.trim()).filter(Boolean).join('\n\n')
  })
  if (laidOut.length === 1) return laidOut[0]
  return laidOut.map((t) => `- ${t.replace(/\n(?=.)/g, '\n  ')}`).join('\n')
}
