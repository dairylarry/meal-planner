import { useMemo, useState } from 'react'
import FreezeThaw from '../components/FreezeThaw'
import Macros from '../components/Macros'
import Page, { NoWeek } from '../components/Page'
import WeekLabel from '../components/WeekLabel'
import { swaps } from '../lib/data'
import { SLOTS, formatDay } from '../lib/dates'
import { cap, formatAmount, macrosCover, titleCase, withPounds } from '../lib/format'
import { shoppingFrom, today, week, when } from '../lib/plan'
import { bestCarbSwap } from '../lib/swaps'

const STORES = {
  supermarket: ['Supermarket', 'Wegmans or Whole Foods'],
  chinatown: ['Chinatown', 'Closes around 7pm'],
  japanese: ['Japanese Market'],
  online: ['Online'],
}
// The two stores you walk around in; the rest go under More.
const TABS = ['supermarket', 'chinatown']
const CLASSES = { meat: 'Meat and Fish', dairy: 'Dairy', protein: 'Protein', 'other-protein': 'Other Protein', carb: 'Carbs', veg: 'Veg', fruit: 'Fruit', aromatic: 'Aromatics', other: 'Other' }

function Item({ item }) {
  const { shelf } = item
  const row = (
    <>
      <span>
        {item.name}
        {item.later.map((l) => (
          <span key={l.date} className="tag-chip tag-chip--badge badge badge--later">
            {item.now ? `${withPounds(l.qty.buy)} for ${formatDay(l.date)}` : `For ${formatDay(l.date)}`}
          </span>
        ))}
      </span>
      <span className="qty">{withPounds(item.qty.buy)}{item.qty.need && <small>{item.qty.need}</small>}</span>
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

function Classes({ classes }) {
  return classes.map((c) => (
    <div key={c.class}>
      <h3>{CLASSES[c.class]}</h3>
      <ul className="rows panel">{c.items.map((i) => <Item key={i.id} item={i} />)}</ul>
    </div>
  ))
}

const mealAt = (date, slot) => week.days.find((d) => d.date === date)?.meals.find((m) => m.slot === slot)

// "Dinner (Batch)" is cooked that day; "Lunch (Prepped, 2 left)" comes from an earlier
// cook, with the servings of it left from that day on.
const servingsLeft = (date, meal) =>
  week.days.filter((d) => d.date >= date).flatMap((d) => d.meals).filter((m) => m.batchId === meal.batchId).length

function slotLabel(date, slot) {
  const meal = mealAt(date, slot)
  if (meal?.kind === 'batch_cook') return `${cap(slot)} (Batch)`
  if (meal?.kind !== 'batch_leftover') return cap(slot)
  return `${cap(slot)} (Prepped, ${servingsLeft(date, meal)} left)`
}

// Everything on, except food that's already made.
const startOn = (date) => ({ date, slots: SLOTS.filter((s) => mealAt(date, s)?.kind !== 'batch_leftover') })

const servings = (n) => `${n} ${n === 1 ? 'serving' : 'servings'}`

function RiceNote({ rice }) {
  const swap = rice.servings === 1 && bestCarbSwap(swaps, rice.name, rice.need)
  const amount = rice.scoops ? `${rice.scoops} ${rice.scoops === 1 ? 'scoop' : 'scoops'} (${rice.cook} g dry)` : `${rice.cook} g dry`
  const extra = rice.cook - rice.need
  return (
    <li>
      <strong>{rice.name}:</strong>{' '}
      {swap
        ? `only 1 serving, so use ${swap.amount} ${swap.name} instead. It has the same kcal, but it isn't on this list.`
        : `cook ${amount} for ${servings(rice.servings)}${extra > 0 ? `, ${extra} g extra` : ''}.`}
    </li>
  )
}

// Says what checking a prepped meal would do, while it's unchecked.
function PreppedHints({ start }) {
  return SLOTS.filter((s) => mealAt(start.date, s)?.kind === 'batch_leftover' && !start.slots.includes(s)).map((s) => (
    <p key={s} className="hint">
      {cap(s)} is already made. Don't have it? Check it to buy ingredients for {servings(servingsLeft(start.date, mealAt(start.date, s)))}.
    </p>
  ))
}

// What checking a prepped meal adds.
function Remade({ batch }) {
  return (
    <ul className="reminders">
      <li>Buying for <strong>{servings(batch.servings)}</strong> of {titleCase(batch.title ?? 'this batch')}, to cook fresh.</li>
      {batch.rice.map((r) => <RiceNote key={r.id} rice={r} />)}
    </ul>
  )
}

const MealMacros = ({ meal }) => <Macros macros={meal.macros} label={macrosCover(meal)} proteinFirst />

function mealStatus(meal) {
  if (meal.kind === 'open_slot') return 'Eating out, nothing to buy. The macros above are the target.'
  if (meal.kind === 'batch_leftover') return 'Already prepped, nothing extra to buy.'
  return 'Nothing to buy.'
}

function ByMeal({ meals }) {
  return (
    <details className="card">
      <summary><span className="title">Ingredients by Meal</span></summary>
      <div className="card-body">
        {meals.map((m) => (
          <section key={m.key}>
            <h4>{m.day} {cap(m.slot)}{m.title && ` · ${titleCase(m.title)}`}</h4>
            <MealMacros meal={mealAt(...m.key.split(' '))} />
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

export default function Shopping() {
  const inWeek = when === 'current'
  const [fromToday, setFromToday] = useState(inWeek && today > week.start)
  const [start, setStart] = useState(() => week && startOn(inWeek ? today : week.start))
  const [store, setStore] = useState(TABS[0])
  const toggleSlot = (s) => setStart({
    ...start,
    slots: start.slots.includes(s) ? start.slots.filter((x) => x !== s) : [...start.slots, s],
  })
  const list = useMemo(() => week && shoppingFrom(fromToday ? start : null), [fromToday, start])
  if (!week?.days.length) return <Page title="Shopping List"><NoWeek /></Page>

  const classesOf = (id) => list.stores.find((s) => s.store === id)?.classes ?? []
  const itemCount = (id) => classesOf(id).reduce((n, c) => n + c.items.length, 0)

  return (
    <Page title="Shopping List">
      <WeekLabel />
      <div className="toggle">
        <button aria-pressed={!fromToday} onClick={() => setFromToday(false)}>Full week</button>
        <button aria-pressed={fromToday} onClick={() => setFromToday(true)}>From today</button>
      </div>
      {!fromToday && <p className="store-hint">From {formatDay(week.start)}</p>}
      {fromToday && (
        <div className="start">
          <label>From
            <select value={start.date} onChange={(e) => setStart(startOn(e.target.value))}>
              {week.days.map((d) => <option key={d.date} value={d.date}>{formatDay(d.date)}{d.date === today ? ' (today)' : ''}</option>)}
            </select>
          </label>
          <div role="group" aria-label="Include">
            Include (For {formatDay(start.date)} only)
            <div className="include">
              {SLOTS.map((s) => <button key={s} className={`meal--${s}`} aria-pressed={start.slots.includes(s)} onClick={() => toggleSlot(s)}>{slotLabel(start.date, s)}</button>)}
            </div>
          </div>
          <PreppedHints start={start} />
          {list.remade.map((b) => <Remade key={b.id} batch={b} />)}
        </div>
      )}

      {list.unmatched.length > 0 && <p className="warning">Not on this list, because the catalog doesn't know them: {list.unmatched.join(', ')}</p>}
      <div className="tabs">
        {TABS.map((id) => (
          <button key={id} aria-pressed={store === id} onClick={() => setStore(id)}>
            {STORES[id][0]} <small>{itemCount(id)}</small>
          </button>
        ))}
      </div>
      <p className="store-hint">{STORES[store][1]}</p>
      {itemCount(store) > 0 ? <Classes classes={classesOf(store)} /> : <p>Nothing to buy here.</p>}

      <h2>More</h2>
      <FreezeThaw freeze={list.thaw.filter((t) => t.freezeOn)} thaw={list.thaw} dates />
      {Object.keys(STORES).filter((id) => !TABS.includes(id) && itemCount(id) > 0).map((id) => (
        <details key={id} className="card">
          <summary><span className="title">{STORES[id][0]}</span><small>{itemCount(id)} to buy</small></summary>
          <div className="card-body"><Classes classes={classesOf(id)} /></div>
        </details>
      ))}
      <details className="card">
        <summary><span className="title">Restock if Low</span></summary>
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
