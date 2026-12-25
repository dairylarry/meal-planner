// Breakfasts made the night before. Pure.
import { addDays } from './dates.js'

const MADE_AHEAD = ['overnight-oats'] // breakfast ids in standing.yml

// What to make on the evening of `date`. Back-to-back days are made together, the
// night before the first. Takes every week, so Saturday covers the next Sunday.
export function prepareOn(date, weeks) {
  return MADE_AHEAD.flatMap((id) => {
    const eaten = new Map(weeks.flatMap((w) => w.days ?? []).flatMap((d) =>
      (d.meals ?? []).filter((m) => m.dishes?.some((x) => x.id === id)).map((m) => [d.date, `${d.date} ${m.slot}`])))
    if (eaten.has(date)) return []
    const run = []
    for (let day = addDays(date, 1); eaten.has(day); day = addDays(day, 1)) run.push(eaten.get(day))
    return run.length ? [{ id, servings: run.length, for: run }] : []
  })
}
