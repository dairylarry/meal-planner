import { useNavigate, useParams } from 'react-router-dom'
import FixedToggle from '../components/FixedToggle'
import FreezeThaw from '../components/FreezeThaw'
import { MacroTotal } from '../components/Macros'
import Markdown from '../components/Markdown'
import MealCard from '../components/MealCard'
import Page, { NoWeek } from '../components/Page'
import WeekLabel from '../components/WeekLabel'
import { formatDay } from '../lib/dates'
import { cap, formatMeal, num, titleCase, withPounds } from '../lib/format'
import { proteinsFor, remindersFor, today, week } from '../lib/plan'
import { useFixedMode } from '../lib/saved'
import FixedMeals from './FixedMeals'

function Reminders({ day }) {
  const { buy, freeze, thaw, prepare } = remindersFor(day.date)
  return (
    <>
      {buy.length > 0 && (
        <ul className="reminders">
          {buy.map((b) => <li key={b.id}>Buy {b.name.toLowerCase()} today, {withPounds(b.qty.buy)} ({cap(b.store)}), for {b.for.map(formatMeal).join(', ')}</li>)}
        </ul>
      )}
      <FreezeThaw title="Freeze, Thaw, and Prepare" proteins={proteinsFor(day)} freeze={freeze} thaw={thaw} prepare={prepare} open />
    </>
  )
}

function Supplements({ macros }) {
  const parts = [macros.calories && `${num(macros.calories)} kcal`, ...[['protein_g', 'protein'], ['fat_g', 'fat'], ['carbs_g', 'carbs'], ['fiber_g', 'fiber']]
    .map(([k, label]) => macros[k] && `${num(macros[k])} g ${label}`)].filter(Boolean)
  return parts.length > 0 && <p className="supplements">*Total includes supplements: {parts.join(', ')}</p>
}

function Day({ day }) {
  const tags = [day.office && 'Office', day.holiday].filter(Boolean)
  return (
    <section className="day">
      <h2>{formatDay(day.date)}{day.date === today && ' · Today'}</h2>
      {tags.length > 0 && <p className="tags">{tags.map((t) => <span key={t} className="tag-chip tag-chip--badge badge">{t}</span>)}</p>}
      <MacroTotal macros={day.total} />
      <Reminders day={day} />
      {day.meals.map((m) => <MealCard key={m.key} meal={m} office={day.office} />)}
      {day.supplements && <Supplements macros={day.supplements} />}
    </section>
  )
}

function WeekMeals() {
  const { date } = useParams()
  const navigate = useNavigate()
  if (!week?.days.length) return <NoWeek />

  const showWeek = date === 'week'
  const day = week.days.find((d) => d.date === date) ?? week.days.find((d) => d.date === today) ?? week.days[0]
  const go = (to) => navigate(`/meals/${to}`, { replace: true })

  return (
    <>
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
          {week.average && <MacroTotal macros={week.average} label="Daily Average" />}
          {week.days.map((d) => <Day key={d.date} day={d} />)}
          {week.appendix.length > 0 && <h2>Notes</h2>}
          {week.appendix.map((a) => <section key={a.tag}><h3>{titleCase(a.tag)}</h3><Markdown>{a.text}</Markdown></section>)}
        </>
      ) : <Day key={day.date} day={day} />}
    </>
  )
}

export default function Meals() {
  const [fixed, setFixed] = useFixedMode()
  return (
    <Page title="Meals" shortcut={{ label: 'Shopping List', to: '/shopping' }} toggle={<FixedToggle on={fixed} onChange={setFixed} />}>
      {fixed ? <FixedMeals /> : <WeekMeals />}
    </Page>
  )
}
