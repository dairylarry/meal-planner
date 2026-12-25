import { targets } from '../lib/data'
import { targetRows } from '../lib/targets'

const PARTS = [['protein_g', 'Protein'], ['fat_g', 'Fat'], ['carbs_g', 'Carbs'], ['fiber_g', 'Fiber']]
const rows = targetRows(targets)
const goals = Object.fromEntries(rows.map((r) => [r.key, r.goal]))
const values = Object.fromEntries(rows.map((r) => [r.key, r.value]))

// Whole numbers. A "+" marks a total that's missing something.
const show = (macros, k, unit = '') => {
  if (macros[k] == null) return '—'
  return `${Math.round(macros[k]).toLocaleString('en-US')}${unit}${macros.partial?.includes(k) ? '+' : ''}`
}

// One row of number-over-label columns, for a meal or an option.
// `proteinFirst` bolds only calories and protein, for comparing options.
// `label` says what the numbers cover.
export default function Macros({ macros, proteinFirst = false, label }) {
  return (
    <>
      {label && <span className="macros-label">{label}</span>}
      <span className={proteinFirst ? 'macros macros--protein' : 'macros'}>
        <span><strong>{show(macros, 'calories')}</strong><small>kcal</small></span>
        {PARTS.map(([k, label]) => (
          <span key={k}><strong>{show(macros, k, ' g')}</strong><small>{label}</small></span>
        ))}
      </span>
    </>
  )
}

// Calories large, the rest in labeled columns. `parts` are [key, name, value, note].
function MacroBox({ label, calories, note, parts }) {
  return (
    <div className="total">
      {label && <small>{label}</small>}
      <p className="total-calories">
        <strong>{calories} <span>kcal</span></strong>
        {note && <small>{note}</small>}
      </p>
      <div className="total-parts">
        {parts.map(([k, name, value, under]) => (
          <span key={k}>
            <small>{name}</small>
            <strong>{value}</strong>
            {under !== undefined && <small>{under}</small>}
          </span>
        ))}
      </div>
    </div>
  )
}

// The day's total against target.
export const MacroTotal = ({ macros, label }) => (
  <MacroBox label={label} calories={show(macros, 'calories')} note={goals.calories}
    parts={PARTS.map(([k, name]) => [k, name, show(macros, k, ' g'), goals[k] ?? null])} />
)

// The targets themselves, in the same box.
export const MacroTargets = () => (
  <MacroBox calories={values.calories.replace(' kcal', '')}
    parts={PARTS.map(([k, name]) => [k, name, values[k] ?? '—'])} />
)
