import { num } from '../lib/format'

const PARTS = [['protein_g', 'P'], ['fat_g', 'F'], ['carbs_g', 'C'], ['fiber_g', 'Fiber']]

// "727 kcal · P 69.5 · F 14.5 · C 79 · Fiber 7.5". A "+" marks a total that's missing something;
// `hideUnknown` drops blanks where missing just means none.
export default function Macros({ macros, hideUnknown = false }) {
  const show = (k) => `${num(macros[k])}${macros[k] != null && macros.partial?.includes(k) ? '+' : ''}`
  return (
    <span className="macros">
      <strong>{show('calories')} kcal</strong>
      {PARTS.filter(([k]) => !hideUnknown || macros[k]).map(([k, label]) => (
        <span key={k}>{label} {show(k)}</span>
      ))}
    </span>
  )
}
