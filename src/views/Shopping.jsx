import { useMemo, useState } from 'react'
import Page, { NoWeek } from '../components/Page'
import WeekLabel from '../components/WeekLabel'
import { SLOTS, formatDay } from '../lib/dates'
import { cap, formatAmount, formatMeal, num } from '../lib/format'
import { shoppingFrom, today, week, when } from '../lib/plan'

const STORES = {
  supermarket: ['Supermarket', 'Wegmans or Whole Foods'],
  chinatown: ['Chinatown', 'Closes around 7pm'],
  japanese: ['Japanese market'],
  online: ['Online'],
}
const CLASSES = { meat: 'Meat and fish', dairy: 'Dairy', protein: 'Protein', 'other-protein': 'Other protein', carb: 'Carbs', veg: 'Veg', fruit: 'Fruit', aromatic: 'Aromatics', other: 'Other' }

function Item({ item }) {
  const { shelf } = item
  const row = (
    <>
      <span>
        {item.name}
        {item.later.map((l) => (
          <span key={l.date} className="tag-chip tag-chip--badge badge badge--later">
            {item.now ? `${l.qty.buy} on ${formatDay(l.date)}` : `Buy ${formatDay(l.date)}`}
          </span>
        ))}
      </span>
      <span className="qty">{item.qty.buy}{item.qty.need && <small>{item.qty.need}</small>}</span>
    </>
  )
  if (!shelf) return <li>{row}</li>
  return (
    <li className="has-shelf">
      <details>
        <summary>{row}</summary>
        <div className="shelf">
          {shelf.brands.map((b) => <p key={b.name}>{b.store && <strong>{b.store}: </strong>}{b.name}</p>)}
          {shelf.spec && <p>{shelf.spec}</p>}
          {shelf.substitute && <p><strong>If it's out: </strong>{shelf.substitute.item}{shelf.substitute.note && ` (${shelf.substitute.note})`}</p>}
        </div>
      </details>
    </li>
  )
}

function mealStatus(meal) {
  if (meal.kind === 'open_slot') return 'Eating out, nothing to buy.'
  if (meal.kind === 'batch_leftover') return 'Leftover, nothing extra to buy.'
  return 'Nothing to buy.'
}

function ByMeal({ meals }) {
  return (
    <details className="card">
      <summary><span className="title">Ingredients by meal</span></summary>
      <div className="card-body">
        {meals.map((m) => (
          <section key={m.key}>
            <h4>{m.day} {m.slot}{m.title && ` · ${m.title}`}</h4>
            {m.ingredients.length === 0 ? <p>{mealStatus(m)}</p> : (
              <ul className="rows">
                {m.ingredients.map((i, n) => (
                  <li key={n}>
                    <span>{i.name}{i.batchCook != null && <small>whole batch</small>}{i.addOn && <small>{i.addOn.replaceAll('-', ' ')}</small>}</span>
                    <span className="qty">{formatAmount(i)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </details>
  )
}

function thawText(t) {
  const what = `${num(Math.round(t.grams))} g ${t.name.toLowerCase()}`
  if (t.freezeOn) {
    return `Freeze ${what} when you get home. ${formatDay(t.doOn)} night: move it to the fridge, for ${formatMeal(t.for)}.`
  }
  return t.method === 'overnight'
    ? `${formatDay(t.doOn)} night: move ${what} to the fridge, for ${formatMeal(t.for)}.`
    : `${formatDay(t.doOn)}: thaw ${what} in cold water, 30 min, for ${formatMeal(t.for)}.`
}

export default function Shopping() {
  const inWeek = when === 'current'
  const [fromToday, setFromToday] = useState(inWeek && today > week.start)
  const [start, setStart] = useState({ date: inWeek ? today : week?.start, slot: 'breakfast' })
  const list = useMemo(() => week && shoppingFrom(fromToday ? start : null), [fromToday, start])
  if (!week?.days.length) return <Page title="Shopping list"><NoWeek /></Page>

  return (
    <Page title="Shopping list">
      <WeekLabel />
      <div className="toggle">
        <button aria-pressed={!fromToday} onClick={() => setFromToday(false)}>Full week</button>
        <button aria-pressed={fromToday} onClick={() => setFromToday(true)}>From today</button>
      </div>
      {fromToday && (
        <div className="start">
          <label>From
            <select value={start.date} onChange={(e) => setStart({ ...start, date: e.target.value })}>
              {week.days.map((d) => <option key={d.date} value={d.date}>{formatDay(d.date)}{d.date === today ? ' (today)' : ''}</option>)}
            </select>
          </label>
          <label>Meal
            <select value={start.slot} onChange={(e) => setStart({ ...start, slot: e.target.value })}>
              {SLOTS.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
            </select>
          </label>
        </div>
      )}

      {list.unmatched.length > 0 && <p className="warning">Not on this list, because the catalog doesn't know them: {list.unmatched.join(', ')}</p>}
      {list.stores.length === 0 && <p>Nothing left to buy this week.</p>}
      {list.stores.map(({ store, classes }) => {
        const [name, hint] = STORES[store]
        return (
          <section key={store}>
            <h2>{name}{hint && <small>{hint}</small>}</h2>
            {classes.map((c) => (
              <div key={c.class}>
                <h3>{CLASSES[c.class]}</h3>
                <ul className="rows panel">{c.items.map((i) => <Item key={i.id} item={i} />)}</ul>
              </div>
            ))}
          </section>
        )
      })}

      {list.thaw.length > 0 && (
        <section>
          <h2>Freeze and thaw</h2>
          <ul className="reminders">{list.thaw.map((t, n) => <li key={n}>{thawText(t)}</li>)}</ul>
        </section>
      )}

      <h2>More</h2>
      <details className="card">
        <summary><span className="title">Restock if low</span></summary>
        <div className="card-body">
          <ul className="rows">
            {list.restock.map((r) => (
              <li key={r.id}><span>{r.name}<small>{STORES[r.store]?.[0]}</small></span><span className="qty">{r.weekUses && <small>uses {r.weekUses}</small>}</span></li>
            ))}
          </ul>
        </div>
      </details>
      <ByMeal meals={list.byMeal} />
    </Page>
  )
}
