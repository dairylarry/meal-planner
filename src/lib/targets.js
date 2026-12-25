// Daily targets as display rows. Handles a minimum, a floor, a range or a flat number.
const value = (t, unit) => {
  if (t == null) return null
  if (typeof t === 'number') return `${t.toLocaleString('en-US')}${unit}`
  if (typeof t === 'string') return t === 'remainder' ? "What's left" : t
  const min = t.min ?? t.floor
  if (min != null && t.max != null) return `${min}–${t.max}${unit}`
  if (min != null) return `${min}${unit}+`
  return t.max != null ? `up to ${t.max}${unit}` : null
}

// The same target in a few characters, for under a number.
function goal(t, key) {
  if (typeof t === 'number') return `${key === 'calories' ? 'target ' : ''}${t.toLocaleString('en-US')}`
  const min = t?.min ?? t?.floor
  if (min != null) return t.max != null ? `${min}–${t.max}` : `min ${min}`
  return t?.max != null ? `max ${t.max}` : null
}

export const TARGET_LABELS = { calories: 'Calories', protein_g: 'Protein', fat_g: 'Fat', carbs_g: 'Carbs', fiber_g: 'Fiber' }

export function targetRows(targets) {
  const rows = Object.entries(TARGET_LABELS).map(([key, label]) => ({
    key,
    label,
    value: value(targets[key], key === 'calories' ? ' kcal' : ' g'),
    goal: goal(targets[key], key),
  }))
  if (targets.dairy_g?.week) {
    rows.push({ key: 'dairy_g', label: 'Dairy', value: `up to ~${targets.dairy_g.week.toLocaleString('en-US')} g a week` })
  }
  return rows.filter((r) => r.value)
}
