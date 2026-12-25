import { useNavigate, useParams } from 'react-router-dom'
import Macros from '../components/Macros'
import Markdown from '../components/Markdown'
import MealCard from '../components/MealCard'
import Page, { NoWeek } from '../components/Page'
import WeekLabel from '../components/WeekLabel'
import { formatDay } from '../lib/dates'
import { targets } from '../lib/data'
import { cap, formatMeal, num } from '../lib/format'
import { remindersFor, today, week } from '../lib/plan'
import { targetRows } from '../lib/targets'

function Reminders({ date }) {
  const { buy, freeze, thaw } = remindersFor(date)
  const grams = (t) => `${num(Math.round(t.grams))} g ${t.name.toLowerCase()}`
  // In the order you'd do them.
  const lines = [
    ...thaw.filter((t) => t.method === 'cold-water').map((t) => `Thaw ${grams(t)}, sealed in cold water for 30 min, for ${formatMeal(t.for)}`),
    ...buy.map((b) => `Buy ${b.name.toLowerCase()} today, ${b.qty.buy} (${cap(b.store)}), for ${b.for.map(formatMeal).join(', ')}`),
    ...freeze.map((t) => `After shopping: freeze ${grams(t)} for ${formatMeal(t.for)}`),
    ...thaw.filter((t) => t.method === 'overnight').map((t) => `Tonight: move ${grams(t)} to the fridge for ${formatMeal(t.for)}`),
  ]
  if (!lines.length) return null
  return <ul className="reminders">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
}

function Day({ day }) {
  const tags = [day.workout, day.activity && cap(day.activity), day.office && 'Office', day.holiday].filter(Boolean)
  return (
    <section className="day">
      <h2>{formatDay(day.date)}{day.date === today && ' · Today'}</h2>
      {tags.length > 0 && <p className="tags">{tags.map((t) => <span key={t} className="tag-chip tag-chip--badge badge">{t}</span>)}</p>}
      <div className="total">
        <Macros macros={day.total} />
        <small>
          Target {targetRows(targets).filter((r) => ['calories', 'protein_g', 'fat_g', 'fiber_g'].includes(r.key))
            .map((r) => (r.key === 'calories' ? r.value : `${r.label.toLowerCase()} ${r.value}`)).join(' · ')}
        </small>
      </div>
      <Reminders date={day.date} />
      {day.meals.map((m) => <MealCard key={m.key} meal={m} office={day.office} />)}
      {day.supplements && <p className="supplements">Supplements <Macros macros={day.supplements} hideUnknown /></p>}
    </section>
  )
}

export default function Meals() {
  const { date } = useParams()
  const navigate = useNavigate()
  if (!week?.days.length) return <Page title="Meals"><NoWeek /></Page>

  const showWeek = date === 'week'
  const day = week.days.find((d) => d.date === date) ?? week.days.find((d) => d.date === today) ?? week.days[0]
  const go = (to) => navigate(`/meals/${to}`, { replace: true })

  return (
    <Page title="Meals">
      <WeekLabel />
      <nav className="day-strip" aria-label="Choose a day">
        {week.days.map((d) => {
          const [name, md] = formatDay(d.date).split(' ')
          return (
            <button key={d.date} className={d.date === today ? 'is-today' : undefined}
              aria-pressed={!showWeek && d === day} onClick={() => go(d.date)}>
              {name}<small>{md}</small>
            </button>
          )
        })}
        <button aria-pressed={showWeek} onClick={() => go('week')}>Week</button>
      </nav>
      {showWeek ? (
        <>
          <Markdown>{week.banner}</Markdown>
          {week.average && <div className="total"><small>Daily average</small><Macros macros={week.average} /></div>}
          {week.days.map((d) => <Day key={d.date} day={d} />)}
          {week.appendix.length > 0 && <h2>Notes</h2>}
          {week.appendix.map((a) => <section key={a.tag}><h3>{cap(a.tag)}</h3><Markdown>{a.text}</Markdown></section>)}
        </>
      ) : <Day key={day.date} day={day} />}
    </Page>
  )
}
