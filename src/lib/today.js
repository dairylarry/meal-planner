import { addDays, isIsoDate } from './dates.js'

// Beta: act as if it's at least this day. No effect from that date on; delete then.
const BETA_FLOOR = '2026-12-27'

// The only place that reads the clock. `?today=YYYY-MM-DD` (before the #) overrides it.
export function getToday({ search = globalThis.location?.search ?? '', now = new Date() } = {}) {
  const override = new URLSearchParams(search).get('today')
  if (isIsoDate(override)) return override
  const pad = (n) => String(n).padStart(2, '0')
  const local = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  return local < BETA_FLOOR ? BETA_FLOOR : local
}

// The week containing today, else the nearest upcoming one, else the latest past one.
// `when` is 'current' | 'upcoming' | 'past'; null when there are no weeks.
export function pickWeek(weeks, today) {
  const sorted = [...weeks].sort((a, b) => a.week.id.localeCompare(b.week.id))
  const current = sorted.find((w) => w.week.id <= today && today <= addDays(w.week.id, 6))
  if (current) return { week: current, when: 'current' }
  const upcoming = sorted.find((w) => w.week.id > today)
  if (upcoming) return { week: upcoming, when: 'upcoming' }
  return sorted.length ? { week: sorted.at(-1), when: 'past' } : null
}
