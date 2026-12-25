import { formatDay } from '../lib/dates'
import { formatMeal, num } from '../lib/format'
import { today } from '../lib/plan'

const food = (t) => `${num(Math.round(t.grams))} g ${t.name.toLowerCase()}`
const byDate = (key) => (a, b) => a[key].localeCompare(b[key])

function thawWhen(t, dates) {
  const isToday = !dates && t.doOn === today
  if (t.method === 'cold-water') return `${isToday ? 'Today' : formatDay(t.doOn)}, in cold water`
  return isToday ? 'Tonight' : `${formatDay(t.doOn)} night`
}

// Collapsed by default. `freeze` and `thaw` are entries from the shopping list.
// `dates` writes out every date instead of "Tonight", for a list spanning days.
export default function FreezeThaw({ freeze, thaw, dates = false }) {
  if (!freeze.length && !thaw.length) return null
  const counts = [freeze.length && `${freeze.length} to freeze`, thaw.length && `${thaw.length} to thaw`].filter(Boolean)
  return (
    <details className="card card--freeze">
      <summary>
        <span className="title">Freeze and Thaw</span>
        <small>{counts.join(' · ')}</small>
      </summary>
      <div className="card-body">
        {freeze.length > 0 && (
          <section>
            <h4>Freeze When You Get Home</h4>
            <ul>{[...freeze].sort(byDate('for')).map((t) => <li key={t.id + t.for}>{food(t)}, for <strong>{formatMeal(t.for)}</strong></li>)}</ul>
          </section>
        )}
        {thaw.length > 0 && (
          <section>
            <h4>Thaw in the Fridge</h4>
            <ul>{[...thaw].sort(byDate('doOn')).map((t) => <li key={t.id + t.for}><strong>{thawWhen(t, dates)}:</strong> {food(t)}, for {formatMeal(t.for)}</li>)}</ul>
          </section>
        )}
      </div>
    </details>
  )
}
