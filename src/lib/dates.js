// Dates are "YYYY-MM-DD" strings everywhere; they compare and sort as text.
const DAY_MS = 86400000
const toUtc = (iso) => Date.parse(`${iso}T00:00:00Z`)
const toIso = (ms) => new Date(ms).toISOString().slice(0, 10)

export const addDays = (iso, n) => toIso(toUtc(iso) + n * DAY_MS)
export const daysBetween = (from, to) => Math.round((toUtc(to) - toUtc(from)) / DAY_MS)

// The Sunday on or before a date.
export const startOfWeek = (iso) => addDays(iso, -new Date(toUtc(iso)).getUTCDay())

export function isIsoDate(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s ?? '') && !Number.isNaN(toUtc(s)) && toIso(toUtc(s)) === s
}

// "Sun 12/27"
export function formatDay(iso) {
  const d = new Date(toUtc(iso))
  const name = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]
  return `${name} ${d.getUTCMonth() + 1}/${d.getUTCDate()}`
}

export const SLOTS = ['breakfast', 'lunch', 'snack', 'dinner']

// Is this meal being shopped for? `start` is { date, slots }: `slots` picks which of
// that day's meals count (all, if left out), and every later day counts in full.
// No start means the whole week.
export function isFrom(start, date, slot) {
  if (!start) return true
  if (date !== start.date) return date > start.date
  return !start.slots || start.slots.includes(slot)
}
