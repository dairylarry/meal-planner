import EyeballGuide from './EyeballGuide'
import Macros from './Macros'
import Markdown from './Markdown'
import Steps from './Steps'
import { formatDay } from '../lib/dates'
import { cap, formatAmount, formatCooked, formatMeal, macrosCover, titleCase } from '../lib/format'
import { cookedOf, eyeballGuide, huelFor } from '../lib/plan'

function Ingredients({ items }) {
  if (!items.length) return null
  return (
    <ul className="rows">
      {items.map((i, n) => {
        const cooked = cookedOf(i)
        return (
          <li key={n}>
            <span>{i.item}{i.note && <small>{i.note}</small>}</span>
            <span className="qty">{cooked ? formatCooked(cooked) : formatAmount(i)}</span>
          </li>
        )
      })}
    </ul>
  )
}

function Dish({ dish }) {
  return (
    <>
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
    </>
  )
}

// Each dish on the plate: the mains, fresh sides, then soup. With more than one,
// each gets its own expandable section, and the first starts open.
function Dishes({ meal }) {
  const parts = [
    // Macros are per meal, so a main has its own only when it's the only one.
    ...meal.dishes.map((d) => ({ ...d, macros: meal.dishes.length === 1 ? meal.ownMacros : null })),
    ...meal.sides,
    ...meal.addOns,
  ]
  if (parts.length === 1) return <section><Dish dish={parts[0]} /></section>
  return parts.map((d, n) => (
    <details key={d.id ?? n} className="part" open={n === 0}>
      <summary>
        <span className="title">{titleCase(d.name)}</span>
        {d.macros ? <Macros macros={d.macros} label="This dish only" /> : <small>Macros are counted in the whole meal</small>}
      </summary>
      <Dish dish={d} />
    </details>
  ))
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
  const extras = [...meal.sides, ...meal.addOns].map((d) => d.name.toLowerCase())
  return (
    <section className="huel">
      <h4>Swap for Huel</h4>
      {h.batchCost && <p>{costText(h.batchCost)}</p>}
      {h.ingredients.length > 0 ? <Ingredients items={h.ingredients} /> : <p>{h.name}</p>}
      <Macros macros={h.macros} label={extras.length > 0 && `Huel only, without the ${extras.join(' or ')}`} />
      <Markdown>{h.notes}</Markdown>
    </section>
  )
}

// Everything under a meal's header: ingredients, steps, options and the Huel swap,
// which a meal that is Huel turns off.
export function MealBody({ meal, office, huelSwap = true }) {
  return (
    <>
      {meal.kind === 'open_slot' && <p>The macros above are the target for this meal.</p>}
      <Ingredients items={meal.ingredients} />
      {meal.how && <Steps how={meal.how} />}
      <Markdown>{meal.notes}</Markdown>
      <Dishes meal={meal} />
      {meal.options.map((o) => <Option key={o.id} option={o} />)}
      {meal.kind === 'open_slot' && office && eyeballGuide && (
        <section>
          <h4>Judging a Catered Plate</h4>
          <EyeballGuide />
        </section>
      )}
      {meal.noSwapNote && <Markdown>{meal.noSwapNote}</Markdown>}
      {huelSwap && <Huel meal={meal} />}
    </>
  )
}

// Soups are the only add-ons.
export const hasSoup = (meal) => meal.addOns.length > 0
export const SoupTag = () => <span className="tag-chip tag-chip--badge badge badge--soup">Soup</span>

export default function MealCard({ meal, office }) {
  return (
    <details className={`card meal--${meal.slot}`}>
      <summary>
        <span className="slot">
          {cap(meal.slot)}
          {meal.kind === 'batch_cook' && <span className="tag-chip tag-chip--badge badge">Batch cook</span>}
          {meal.kind === 'batch_leftover' && <span className="tag-chip tag-chip--badge badge">Prepped</span>}
          {hasSoup(meal) && <SoupTag />}
        </span>
        <span className="title">{titleCase(meal.title)}{meal.addOns.map((a) => ` + ${titleCase(a.name)}`)}</span>
        <Macros macros={meal.macros} label={macrosCover(meal)} />
      </summary>
      <div className="card-body"><MealBody meal={meal} office={office} /></div>
    </details>
  )
}
