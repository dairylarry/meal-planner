import { formatDay } from '../lib/dates'
import { cap, formatMeal, num, withPounds } from '../lib/format'
import { today } from '../lib/plan'

const food = (t) => `${num(Math.round(t.grams))} g ${t.name.toLowerCase()}`
const byDate = (key) => (a, b) => a[key].localeCompare(b[key])

const nightOf = (date, dates) => (!dates && date === today ? 'Tonight' : `${formatDay(date)} night`)

function thawWhen(t, dates) {
  if (t.method !== 'cold-water') return nightOf(t.doOn, dates)
  return `${!dates && t.doOn === today ? 'Today' : formatDay(t.doOn)}, in cold water`
}

const ounces = (g) => withPounds(`${Math.round(g / 28.3495)} oz`)

function Protein({ p }) {
  const detail = {
    cook: 'cook',
    batch: `batch cook${p.servings ? `, ${p.servings} servings` : ''}`,
    prepped: 'already prepped',
  }[p.status]
  return <li><strong>{cap(p.slot)}:</strong> {p.name}{p.status !== 'prepped' && p.grams > 0 && `, ${ounces(p.grams)}`} ({detail})</li>
}

// Collapsed unless `open`. `proteins` is the day's meat and fish. `freeze` and `thaw` are entries from the shopping list.
// `prepare` is food to make the night before. `dates` writes out every date instead
// of "Tonight", for a list spanning days.
export default function FreezeThaw({ title = 'Freeze and Thaw', proteins = [], freeze, thaw, prepare = [], dates = false, open = false }) {
  if (!proteins.length && !freeze.length && !thaw.length && !prepare.length) return null
  const counts = [freeze.length && `${freeze.length} to freeze`, thaw.length && `${thaw.length} to thaw`, prepare.length && `${prepare.length} to prepare`].filter(Boolean)
  return (
    <details className="card card--freeze" open={open}>
      <summary>
        <span className="title">{title}</span>
        <small>{counts.join(' · ')}</small>
      </summary>
      <div className="card-body">
        {proteins.length > 0 && (
          <section>
            <h4>Proteins for This Day</h4>
            <ul>{proteins.map((p) => <Protein key={p.slot + p.id} p={p} />)}</ul>
          </section>
        )}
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
        {prepare.length > 0 && (
          <section>
            <h4>Prepare the Night Before</h4>
            <ul>{prepare.map((p) => <li key={p.id}><strong>{nightOf(p.doOn, dates)}:</strong> {p.servings} {p.servings === 1 ? 'serving' : 'servings'} of {p.name.toLowerCase()}{p.ifNeeded && ', if not already made'}, for {p.for.map(formatMeal).join(' and ')}</li>)}</ul>
          </section>
        )}
      </div>
    </details>
  )
}
