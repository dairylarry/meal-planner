// Turns a leaf-only week file into resolved meals, day totals, the week average
// and batch accounting. Port of the derivations in scripts/validate.rb (not its
// checks: the Ruby gate still does those). Pure: takes data, imports no YAML.
import { SLOTS, addDays, daysBetween } from './dates.js'
import { instructions, moveSoupSwap } from './instructions.js'

export const MACROS = ['calories', 'protein_g', 'fat_g', 'carbs_g', 'fiber_g']

const clean = (n) => Math.round(n * 1e6) / 1e6 // drop float noise like 7.499999

// Sums macro objects. `partial` lists the macros whose sum is missing something.
// Each source is { macros, optional }: a gap in an optional one (supplements,
// soup) counts as zero, as in validate.rb.
export function sumMacros(sources) {
  const total = Object.fromEntries(MACROS.map((k) => [k, null]))
  const partial = new Set()
  for (const { macros, optional } of sources) {
    for (const k of MACROS) {
      const v = macros?.[k]
      if (v == null) {
        if (!optional) partial.add(k)
      } else {
        total[k] = clean((total[k] ?? 0) + v)
      }
    }
  }
  return { ...total, partial: [...partial] }
}

const toDish = (d) => ({
  id: d.id,
  name: d.name,
  ingredients: d.ingredients ?? [],
  how: instructions(d),
  cook: d.cook ? { ingredients: d.cook.cook_ingredients ?? [], storage: d.cook.storage_md ?? null } : null,
})

function resolveOption(opt, standing) {
  const base = opt.ref ? { ...standing.eating_out?.places?.[opt.ref], id: opt.ref } : opt
  return {
    id: base.id,
    label: base.label ?? base.id,
    tags: base.tags ?? [],
    macros: base.macros ?? null,
    spec: base.spec_md ?? null,
    notes: base.notes_md ?? null,
    huelTopper: base.source === 'huel' ? (base.topper ?? 'none') : null,
  }
}

export function resolveWeek(file, standing) {
  const days = file.days ?? []
  const recipes = standing.recipes ?? {}

  const cooks = new Map() // batch id -> the cook meal and its date
  for (const day of days) {
    for (const m of day.meals ?? []) if (m.batch) cooks.set(m.batch.id, { meal: m, date: day.date })
  }

  function resolveMeal(m, date) {
    const cook = m.batch_ref != null ? cooks.get(m.batch_ref) : null
    const own = m.kind === 'open_slot' ? m.target : (m.macros ?? cook?.meal.macros)
    const addOns = (m.add_ons ?? []).map((id) => {
      const r = recipes[id] ?? {}
      return { id, name: r.name ?? id, macros: r.macros ?? null, ingredients: r.ingredients ?? [], how: instructions(r) }
    })
    const sides = (m.sides ?? []).map(toDish)

    // A leftover shows its cook meal's plated ingredients under its own reheat notes.
    const cookDishes = new Map((cook?.meal.dishes ?? []).map((d) => [d.id, d]))
    const dishes = (m.dishes ?? []).map((d) =>
      toDish(cook ? { ...d, ingredients: d.ingredients ?? cookDishes.get(d.id)?.ingredients } : d),
    )

    const soup = addOns.find((a) => recipes[a.id]?.type === 'soup')
    if (soup) for (const d of dishes) [d.how, soup.how] = moveSoupSwap(d.how, soup.how)

    return {
      key: `${date} ${m.slot}`,
      date,
      slot: m.slot,
      kind: m.kind,
      title: m.title ?? (m.ingredients ?? []).map((i) => i.item).join(', '),
      ownMacros: sumMacros([{ macros: own }]), // the main alone: no soup, no sides
      macros: sumMacros([
        { macros: own },
        ...(sides.length ? [{ macros: m.sides_macros }] : []),
        ...addOns.map((a) => ({ macros: a.macros, optional: true })),
      ]),
      dishes,
      ingredients: m.ingredients ?? [],
      sides,
      addOns,
      options: (m.options ?? []).map((o) => resolveOption(o, standing)),
      notes: m.notes_md ?? null,
      how: m.steps ? instructions({ ...m, notes_md: null }) : null, // a snack that needs cooking
      noSwapNote: m.no_alt_md ?? null,
      alt: m.alt ? { topper: m.alt.topper ?? 'none', notes: m.alt.notes_md ?? null } : null,
      batchId: m.batch?.id ?? m.batch_ref ?? null,
      cookedOn: cook?.date ?? null,
      starchFromBatch: m.carb_from ?? null, // spare rice or sweet potato cooked with that batch
    }
  }

  const supplements = standing.supplements?.macros ?? null
  const resolvedDays = days.map((day) => {
    const meals = (day.meals ?? [])
      .map((m) => resolveMeal(m, day.date))
      .sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot))
    return {
      date: day.date,
      lifting: Boolean(day.lifting),
      office: Boolean(day.office),
      holiday: day.holiday ?? null,
      meals,
      supplements,
      complete: SLOTS.every((s) => meals.some((m) => m.slot === s)),
      total: sumDay(meals, supplements),
    }
  })

  const batches = [...cooks].map(([id, { meal, date }]) => {
    const all = resolvedDays.flatMap((d) => d.meals)
    const eaters = all.filter((m) => m.batchId === id)
    const spare = all.filter((m) => m.starchFromBatch === id)
    const last = [...eaters, ...spare].map((m) => m.date).sort().at(-1)
    return {
      id,
      dish: meal.dishes?.[0]?.id ?? null,
      cookDate: date,
      portions: meal.batch.portions,
      carbServings: meal.batch.carb_servings ?? null,
      eatenAt: eaters.map((m) => m.key),
      spareEatenAt: spare.map((m) => m.key),
      daySpan: daysBetween(date, last),
    }
  })

  return {
    id: file.week.id,
    start: file.week.id,
    end: addDays(file.week.id, 6),
    status: file.week.status ?? null,
    banner: file.week.banner_md ?? null,
    appendix: (file.appendix ?? []).map((a) => ({ tag: a.tag, text: a.md })),
    days: resolvedDays,
    average: averageDays(resolvedDays.filter((d) => d.complete)),
    batches,
  }
}

function sumDay(meals, supplements) {
  const sum = sumMacros([...meals.map((m) => ({ macros: m.macros })), { macros: supplements, optional: true }])
  // A meal's own total can be known-but-partial, so carry that through too.
  const partial = new Set([...sum.partial, ...meals.flatMap((m) => m.macros.partial)])
  return { ...sum, partial: [...partial] }
}

// Full days only, as in validate.rb. Null when there are none.
function averageDays(days) {
  if (!days.length) return null
  const avg = Object.fromEntries(
    MACROS.map((k) => [k, clean(days.reduce((n, d) => n + (d.total[k] ?? 0), 0) / days.length)]),
  )
  return { ...avg, partial: MACROS.filter((k) => days.some((d) => d.total.partial.includes(k))) }
}
