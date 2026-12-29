import { useNavigate, useParams } from 'react-router-dom'
import Macros from '../components/Macros'
import Markdown from '../components/Markdown'
import { MealBody, SoupTag, hasSoup } from '../components/MealCard'
import { SLOTS } from '../lib/dates'
import { PROTEINS, countPicks } from '../lib/fixed'
import { cap, macrosCover, num, titleCase } from '../lib/format'
import { fixedMeals, fixedSides, sidesNote } from '../lib/plan'
import { usePicks } from '../lib/saved'

function Quantity({ name, n, onChange }) {
  return (
    <div className="quantity">
      {n > 0 && <button aria-label={`One less ${name}`} onClick={() => onChange(n - 1)}>−</button>}
      {n > 0 && <strong aria-live="polite">{n}</strong>}
      <button aria-label={`Add ${name}`} onClick={() => onChange(n + 1)}>+</button>
    </div>
  )
}

// One short row until it's opened. Picked rows take their meal's color.
function Row({ entry, n, onChange }) {
  const { meal } = entry
  const name = titleCase(meal.title)
  return (
    <div className={`pick meal--${entry.slot}${n > 0 ? ' is-picked' : ''}`}>
      <details>
        <summary>
          <span className="title">{name}{entry.wantsVeg && <> <span className="veg-mark">[+VEG]</span></>}</span>
          <small>{num(Math.round(meal.macros.calories))} kcal · {entry.slot === 'veg' ? `${Math.round(meal.macros.fiber_g)} g fiber` : `${Math.round(meal.macros.protein_g)} g protein`}</small>
          {(hasSoup(meal) || entry.hiKcal) && (
            <span className="item-tags">
              {hasSoup(meal) && <SoupTag />}
              {entry.hiKcal && <span className="tag-chip tag-chip--badge badge badge--hi-kcal">Hi kcal</span>}
            </span>
          )}
        </summary>
        <div className="card-body">
          {entry.hiKcal && <p className="hi-kcal-rule">Higher kcal: have at most two of these a day.</p>}
          <Macros macros={meal.macros} label={macrosCover(meal)} />
          <MealBody meal={meal} huelSwap={entry.protein !== 'huel'} />
        </div>
      </details>
      <Quantity name={name} n={n} onChange={onChange} />
    </div>
  )
}

// Picked separately and shared by lunch and dinner. Closed at first: it's a long list.
function VegSides({ picks, setPicks }) {
  return (
    <details className="card card--sides meal--veg">
      <summary>
        <span className="title">Vegetable Sides</span>
        <small>For lunch or dinner</small>
      </summary>
      <div className="card-body">
        <Markdown>{sidesNote}</Markdown>
        {fixedSides.map((e) => <Row key={e.id} entry={e} n={picks[e.id] ?? 0} onChange={(n) => setPicks({ [e.id]: n })} />)}
      </div>
    </details>
  )
}

// One kind of meal at a time, so there's about a screen of rows.
export default function FixedMeals() {
  const { date: param } = useParams()
  const navigate = useNavigate()
  const [picks, setPicks] = usePicks()
  const filter = param === 'all' || SLOTS.includes(param) ? param : SLOTS[0]
  const inSlot = (slot) => fixedMeals.filter((e) => slot === 'all' || e.slot === slot)
  const shown = inSlot(filter)
  const showSides = fixedSides.length > 0 && ['lunch', 'dinner', 'all'].includes(filter)
  const setAll = (entries, quantity) => setPicks(Object.fromEntries(entries.map((e) => [e.id, quantity(e)])))

  return (
    <>
      <nav className="slot-filter" aria-label="Choose a meal">
        {[...SLOTS, 'all'].map((s) => (
          <button key={s} className={`meal--${s}`} aria-pressed={s === filter} onClick={() => navigate(`/meals/${s}`, { replace: true })}>
            {s === 'breakfast' ? 'Bfast' : cap(s)}<small>{countPicks(inSlot(s), picks)} picked</small>
          </button>
        ))}
      </nav>
      <div className="pick-all">
        <button onClick={() => setAll(shown, (e) => e.perWeek || picks[e.id])}>Select all</button>
        <button onClick={() => setAll(filter === 'all' ? [...shown, ...fixedSides] : shown, () => 0)}>Deselect all</button>
        <small>All = a full week</small>
      </div>
      {showSides && (
        <p className="veg-count">Vegetable Sides · {countPicks(fixedSides, picks)} of {countPicks(fixedMeals.filter((e) => e.wantsVeg), picks)} picked</p>
      )}
      {(filter === 'all' ? SLOTS : [filter]).map((slot) => (
        <section key={slot}>
          {filter === 'all' && <h2>{cap(slot)}</h2>}
          {[null, ...PROTEINS].map((protein) => {
            const rows = inSlot(slot).filter((e) => e.protein === protein)
            return rows.length > 0 && (
              <div key={protein} className="pick-group">
                {protein && <h3>{cap(protein)}</h3>}
                {rows.map((e) => <Row key={e.id} entry={e} n={picks[e.id] ?? 0} onChange={(n) => setPicks({ [e.id]: n })} />)}
              </div>
            )
          })}
        </section>
      ))}
      {showSides && <VegSides picks={picks} setPicks={setPicks} />}
    </>
  )
}
