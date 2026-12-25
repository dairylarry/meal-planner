import Macros from './Macros'
import Markdown from './Markdown'
import Steps from './Steps'
import { formatDay } from '../lib/dates'
import { cap, formatAmount, formatMeal, titleCase } from '../lib/format'
import { eyeballGuide, huelFor } from '../lib/plan'

function Ingredients({ items }) {
  if (!items.length) return null
  return (
    <ul className="rows">
      {items.map((i, n) => (
        <li key={n}>
          <span>{i.item}{i.note && <small>{i.note}</small>}</span>
          <span className="qty">{formatAmount(i)}</span>
        </li>
      ))}
    </ul>
  )
}

function Dish({ dish, showName }) {
  return (
    <section>
      {showName && <h4>{titleCase(dish.name)}</h4>}
      {dish.cook && (
        <>
          <h5>Whole Batch</h5>
          <Ingredients items={dish.cook.ingredients} />
          <h5>Your Plate</h5>
        </>
      )}
      <Ingredients items={dish.ingredients} />
      <Steps how={dish.how} />
      {dish.cook?.storage && <><h5>Storage</h5><Markdown>{dish.cook.storage}</Markdown></>}
    </section>
  )
}

function Option({ option }) {
  return (
    <section className="option">
      <h4>
        {titleCase(option.label)}
        {option.tags.map((t) => <span key={t} className="tag-chip tag-chip--badge badge">{t}</span>)}
      </h4>
      {option.macros && <Macros macros={option.macros} />}
      <Markdown>{option.spec}</Markdown>
      <Markdown>{option.notes}</Markdown>
    </section>
  )
}

function costText(cost) {
  if (cost.type === 'slides') return `This portion is already cooked. If you skip it, eat it by ${formatDay(cost.nextDay)}.`
  if (cost.type === 'binned') return "This portion is already cooked and won't keep another day. If you skip it, throw it out."
  return `Skipping this cook also empties ${cost.feeds.map(formatMeal).join(', ')}. Cook it earlier today and have Huel at the other meal.`
}

function Huel({ meal }) {
  const h = huelFor(meal)
  if (!h) return null
  return (
    <section className="huel">
      <h4>Swap for Huel</h4>
      {h.batchCost && <p>{costText(h.batchCost)}</p>}
      <p>{h.name}</p>
      <Macros macros={h.macros} />
      <Markdown>{h.notes}</Markdown>
    </section>
  )
}

export default function MealCard({ meal, office }) {
  const several = meal.dishes.length + meal.sides.length > 1
  return (
    <details className={`card card--${meal.slot}`}>
      <summary>
        <span className="slot">
          {cap(meal.slot)}
          {meal.kind === 'batch_cook' && <span className="tag-chip tag-chip--badge badge">Batch cook</span>}
          {meal.kind === 'batch_leftover' && <span className="tag-chip tag-chip--badge badge">Prepped</span>}
        </span>
        <span className="title">{titleCase(meal.title)}{meal.addOns.map((a) => ` + ${titleCase(a.name)}`)}</span>
        <Macros macros={meal.macros} />
      </summary>
      <div className="card-body">
        {meal.kind === 'open_slot' && <p>The macros above are the target for this meal.</p>}
        <Ingredients items={meal.ingredients} />
        {meal.how && <Steps how={meal.how} />}
        <Markdown>{meal.notes}</Markdown>
        {[...meal.dishes, ...meal.sides].map((d, n) => <Dish key={d.id ?? n} dish={d} showName={several} />)}
        {meal.addOns.map((a) => (
          <section key={a.id}>
            <h4>{titleCase(a.name)}</h4>
            {a.macros && <Macros macros={a.macros} />}
            <Ingredients items={a.ingredients} />
            <Steps how={a.how} />
          </section>
        ))}
        {meal.options.map((o) => <Option key={o.id} option={o} />)}
        {meal.kind === 'open_slot' && office && eyeballGuide && (
          <section>
            <h4>Judging a Catered Plate</h4>
            <Markdown>{eyeballGuide.note}</Markdown>
            <ul className="rows stacked">
              {eyeballGuide.rows.map((r) => <li key={r.item}><span>{r.item}</span><span className="qty">{r.estimate}</span></li>)}
            </ul>
          </section>
        )}
        {meal.noSwapNote && <Markdown>{meal.noSwapNote}</Markdown>}
        <Huel meal={meal} />
      </div>
    </details>
  )
}
