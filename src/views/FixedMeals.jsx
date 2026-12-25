import { useNavigate, useParams } from 'react-router-dom'
import Macros from '../components/Macros'
import { MealBody } from '../components/MealCard'
import { SLOTS } from '../lib/dates'
import { PROTEINS, countPicks } from '../lib/fixed'
import { cap, macrosCover, num, titleCase } from '../lib/format'
import { fixedMeals } from '../lib/plan'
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
          <span className="title">{name}</span>
          <small>{num(Math.round(meal.macros.calories))} kcal · {Math.round(meal.macros.protein_g)} g protein</small>
        </summary>
        <div className="card-body">
          <Macros macros={meal.macros} label={macrosCover(meal)} />
          <MealBody meal={meal} />
        </div>
      </details>
      <Quantity name={name} n={n} onChange={onChange} />
    </div>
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
  const setShown = (quantity) => setPicks(Object.fromEntries(shown.map((e) => [e.id, quantity(e)])))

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
        <button onClick={() => setShown((e) => e.perWeek || picks[e.id])}>Select all</button>
        <button onClick={() => setShown(() => 0)}>Deselect all</button>
        <small>All = a full week</small>
      </div>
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
    </>
  )
}
