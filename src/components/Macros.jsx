import { targets } from '../lib/data'
import { targetRows } from '../lib/targets'

const PARTS = [['protein_g', 'Protein'], ['fat_g', 'Fat'], ['carbs_g', 'Carbs'], ['fiber_g', 'Fiber']]
const goals = Object.fromEntries(targetRows(targets).map((r) => [r.key, r.goal]))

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

// The day's total against target: calories large, macros in labeled columns.
export function MacroTotal({ macros, label }) {
  return (
    <div className="total">
      {label && <small>{label}</small>}
      <p className="total-calories">
        <strong>{show(macros, 'calories')} <span>kcal</span></strong>
        <small>{goals.calories}</small>
      </p>
      <div className="total-parts">
        {PARTS.map(([k, name]) => (
          <span key={k}>
            <small>{name}</small>
            <strong>{show(macros, k, ' g')}</strong>
            <small>{goals[k]}</small>
          </span>
        ))}
      </div>
    </div>
  )
}
