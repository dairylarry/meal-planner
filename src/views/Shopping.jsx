import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CopyButton from '../components/CopyButton'
import FixedToggle from '../components/FixedToggle'
import FreezeThaw from '../components/FreezeThaw'
import Macros from '../components/Macros'
import Page, { NoWeek } from '../components/Page'
import WeekLabel from '../components/WeekLabel'
import { swaps } from '../lib/data'
import { SLOTS, formatDay } from '../lib/dates'
import { cap, formatAmount, formatMeal, macrosCover, titleCase, withPounds } from '../lib/format'
import { CLASS_NAMES, STORE_NAMES, laterText, listText } from '../lib/listText'
import { fixedShoppingFor, shoppingFrom, today, week, when } from '../lib/plan'
import { useFixedMode, usePicks } from '../lib/saved'
import { bestCarbSwap } from '../lib/swaps'

const STORE_HINTS = { supermarket: 'Wegmans or Whole Foods' }
// The two stores you walk around in; the rest go under More.
const TABS = ['supermarket', 'chinatown']

// Tags sit on their own line under the item's name, each kind in its own color.
function Tags({ tags }) {
  const shown = tags.filter((t) => t.text)
  if (!shown.length) return null
  return <span className="item-tags">{shown.map((t) => <span key={t.text} className={`tag-chip tag-chip--badge badge badge--${t.kind}`}>{t.text}</span>)}</span>
}

const itemTags = (item) => [
  { kind: 'restock', text: item.restock && 'Restock if low' },
  { kind: 'week', text: item.restock && !item.unplanned && 'For this week' },
  { kind: 'topper', text: item.topper },
  { kind: 'keep', text: item.keep }, // Fixed Meals only
  ...laterText(item).map((t) => ({ kind: 'later', text: cap(t) })),
]

function Item({ item }) {
  const { shelf } = item
  const row = (
    <>
      <span>
        {item.name}
        <Tags tags={itemTags(item)} />
      </span>
      <span className="qty">{withPounds(item.qty.buy)}{item.qty.need && <small>{item.qty.need}</small>}</span>
    </>
  )
  const unused = item.unplanned ? ' is-unused' : '' // on the list, but no meal needs it
  if (!shelf) return <li className={unused.trim() || undefined}>{row}</li>
  return (
    <li className={`has-shelf${unused}`}>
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
      <h3>{CLASS_NAMES[c.class]}</h3>
      <ul className="rows panel">{c.items.map((i) => <Item key={i.id} item={i} />)}</ul>
    </div>
  ))
}

const mealAt = (date, slot) => week.days.find((d) => d.date === date)?.meals.find((m) => m.slot === slot)

// "Dinner (Batch)" is cooked that day; "Lunch (Prepped, 2 left)" comes from a batch that's
// already cooked, with the servings of it left from that day on.
function slotLabel(date, slot, cooked) {
  const meal = mealAt(date, slot)
  if (meal?.kind === 'batch_cook') return `${cap(slot)} (Batch)`
  if (meal?.kind !== 'batch_leftover' || !cooked.includes(meal.batchId)) return cap(slot)
  const left = week.days.filter((d) => d.date >= date).flatMap((d) => d.meals).filter((m) => m.batchId === meal.batchId)
  return `${cap(slot)} (Prepped, ${left.length} left)`
}

const startOn = (date) => ({ date, slots: SLOTS })

// "For Tue 12/29 lunch. Its brown rice is also for Tue 12/29 dinner."
function batchUse({ for: meals, spare }) {
  const list = (keys) => keys.map(formatMeal).join(', ')
  const rice = spare && `Its ${(spare.name || 'starch').toLowerCase()} is ${meals.length ? 'also ' : ''}for ${list(spare.for)}`
  return [meals.length > 0 && `For ${list(meals)}`, rice].filter(Boolean).join('. ')
}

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

// What a batch that isn't cooked adds.
function Remade({ batch }) {
  return (
    <ul className="reminders">
      {batch.servings > 0 && <li>Buying for <strong>{servings(batch.servings)}</strong> of {titleCase(batch.title ?? 'this batch')}, to cook fresh.</li>}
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

// sections: [{ key, heading, meal, ingredients, status }]
function ByMeal({ sections }) {
  return (
    <details className="card">
      <summary><span className="title">Ingredients by Meal</span></summary>
      <div className="card-body">
        {sections.map((m) => (
          <section key={m.key}>
            <h4>{m.heading}</h4>
            <MealMacros meal={m.meal} />
            {m.ingredients.length === 0 ? <p>{m.status}</p> : (
              <ul className="rows">
                {m.ingredients.map((i, n) => (
                  <li key={n}>
                    <span>{i.name}{i.batchCook != null && <small>whole batch</small>}{i.have && <small>already have</small>}{i.addOn && <small>{i.addOn.replaceAll('-', ' ')}</small>}</span>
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

// Under the switch, level with the week's dates. `dates` heads the copied text.
function CopyList({ list, dates }) {
  const text = listText(list, dates)
  return text && <CopyButton text={text} label="Copy list" />
}

// The list itself, the same for a dated week and for Fixed Meals.
function StoreList({ list, sections }) {
  const [store, setStore] = useState(TABS[0])
  const classesOf = (id) => list.stores.find((s) => s.store === id)?.classes ?? []
  const itemCount = (id) => classesOf(id).reduce((n, c) => n + c.items.length, 0)

  return (
    <>
      {list.unmatched.length > 0 && <p className="warning">Not on this list, because the catalog doesn't know them: {list.unmatched.join(', ')}</p>}
      <div className="tabs">
        {TABS.map((id) => (
          <button key={id} aria-pressed={store === id} onClick={() => setStore(id)}>
            {STORE_NAMES[id]} <small>{itemCount(id)}</small>
          </button>
        ))}
      </div>
      {STORE_HINTS[store] && <p className="store-hint">{STORE_HINTS[store]}</p>}
      {itemCount(store) > 0 ? <Classes classes={classesOf(store)} /> : <p>Nothing to buy here.</p>}

      <h2>More</h2>
      <FreezeThaw freeze={list.thaw.filter((t) => t.freezeOn)} thaw={list.thaw} dates />
      {Object.keys(STORE_NAMES).filter((id) => !TABS.includes(id) && itemCount(id) > 0).map((id) => (
        <details key={id} className="card">
          <summary><span className="title">{STORE_NAMES[id]}</span><small>{itemCount(id)} to buy</small></summary>
          <div className="card-body"><Classes classes={classesOf(id)} /></div>
        </details>
      ))}
      {list.have.length > 0 && (
        <details className="card">
          <summary><span className="title">Already Have</span><small>{list.have.length} to check</small></summary>
          <div className="card-body">
            <p>Check the freezer or pantry. These amounts aren't on the list above.</p>
            <ul className="rows">
              {list.have.map((h) => (
                <li key={h.id}>
                  <span>{h.name}<small>For {h.for.map(formatMeal).join(', ')}</small></span>
                  <span className="qty">{withPounds(h.qty.buy)}{h.qty.need && <small>{h.qty.need}</small>}</span>
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
      <details className="card">
        <summary><span className="title">Restock if low (bulk &amp; monthly)</span></summary>
        <div className="card-body">
          <ul className="rows">
            {list.restock.map((r) => (
              <li key={r.id}><span>{r.name}<Tags tags={[{ kind: 'topper', text: r.topper }]} /><small>{STORE_NAMES[r.store]}</small></span></li>
            ))}
          </ul>
        </div>
      </details>
      <ByMeal sections={sections} />
    </>
  )
}

function WeekShopping() {
  const inWeek = when === 'current'
  const [fromToday, setFromToday] = useState(inWeek && today > week.start)
  const [start, setStart] = useState(() => week && startOn(inWeek ? today : week.start))
  // Batches are bought until they're marked as cooked, so a missed question can't leave food off.
  const [cooked, setCooked] = useState([])
  const toggle = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])
  const list = useMemo(() => {
    const uncooked = week?.batches.map((b) => b.id).filter((id) => !cooked.includes(id))
    return week && shoppingFrom(fromToday ? { ...start, uncooked } : null)
  }, [fromToday, start, cooked])
  if (!week?.days.length) return <NoWeek />

  const sections = list.byMeal.map((m) => ({
    key: m.key,
    heading: `${m.day} ${cap(m.slot)}${m.title ? ` · ${titleCase(m.title)}` : ''}`,
    meal: mealAt(...m.key.split(' ')),
    ingredients: m.ingredients,
    status: mealStatus(m),
  }))

  return (
    <>
      <WeekLabel />
      <CopyList list={list} dates={`${formatDay(fromToday ? start.date : week.start)} – ${formatDay(week.end)}`} />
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
              {SLOTS.map((s) => <button key={s} className={`meal--${s}`} aria-pressed={start.slots.includes(s)} onClick={() => setStart({ ...start, slots: toggle(start.slots, s) })}>{slotLabel(start.date, s, cooked)}</button>)}
            </div>
          </div>
          {list.earlier.length > 0 && (
            <div role="group" aria-label="Already cooked?">
              Already cooked?
              <div className="include include--wide">
                {list.earlier.map((b) => (
                  <button key={b.id} aria-pressed={cooked.includes(b.id)} onClick={() => setCooked(toggle(cooked, b.id))}>
                    <span>{titleCase(b.title ?? 'Batch')}<small>{batchUse(b)}</small></span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {list.remade.map((b) => <Remade key={b.id} batch={b} />)}
        </div>
      )}

      <StoreList list={list} sections={sections} />
    </>
  )
}

function FixedShopping() {
  const navigate = useNavigate()
  const [picks] = usePicks()
  const list = useMemo(() => fixedShoppingFor(picks), [picks])
  if (!list.byMeal.length) {
    return (
      <>
        <p>No meals picked yet. The list is built from the meals you pick.</p>
        <button className="action" onClick={() => navigate('/meals')}>Pick meals</button>
      </>
    )
  }
  const sections = list.byMeal.map((m) => ({
    key: m.id,
    heading: `${m.meal.slot === 'veg' ? 'Vegetable Side' : cap(m.meal.slot)} · ${titleCase(m.meal.title)}${m.servings > 1 ? ` × ${m.servings} (amounts for one)` : ''}`,
    meal: m.meal,
    ingredients: m.ingredients,
    status: 'Nothing to buy.',
  }))
  return (
    <>
      <CopyList list={list} />
      <StoreList list={list} sections={sections} />
    </>
  )
}

export default function Shopping() {
  const [fixed, setFixed] = useFixedMode()
  return (
    <Page title="Shopping List" shortcut={{ label: 'Meals', to: '/meals' }} toggle={<FixedToggle on={fixed} onChange={setFixed} />}>
      {fixed ? <FixedShopping /> : <WeekShopping />}
    </Page>
  )
}
