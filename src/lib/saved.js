// The only state the app keeps, in this browser's local storage: whether Fixed Meals is
// on, and the quantities picked. If storage is blocked, it lasts until you leave the page.
import { useState } from 'react'
import { startOfWeek } from './dates.js'
import { cleanPicks } from './fixed.js'
import { fixedEntries, fixedMeals, today, when } from './plan'

const read = (key) => {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* blocked or full */ }
}

const thisWeek = startOfWeek(today)

// On when no plan covers this week. The toggle overrides that until Sunday.
export function useFixedMode() {
  const [on, setOn] = useState(() => {
    if (!fixedMeals.length) return false
    const saved = read('fixed-mode')
    return saved?.week === thisWeek ? Boolean(saved.on) : when !== 'current'
  })
  return [on, (next) => { write('fixed-mode', { on: next, week: thisWeek }); setOn(next) }]
}

export function usePicks() {
  const [picks, setPicks] = useState(() => cleanPicks(fixedEntries, read('fixed-picks')))
  return [picks, (changes) => {
    const next = cleanPicks(fixedEntries, { ...picks, ...changes })
    write('fixed-picks', next)
    setPicks(next)
  }]
}
