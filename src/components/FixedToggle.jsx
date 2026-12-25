import { fixedMeals } from '../lib/plan'

export default function FixedToggle({ on, onChange }) {
  if (!fixedMeals.length) return null
  return <button className="switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}>Fixed meals</button>
}
