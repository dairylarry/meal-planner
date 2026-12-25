// Carb swaps from swaps.yml. Pure.

// The best swap for one serving of rice: most protein for the same kcal, with its
// amount scaled to that serving. Null if the swaps aren't sized against this food.
export function bestCarbSwap(swaps, name, grams) {
  const { base, options } = swaps?.carbs ?? {}
  if (!base || base.item !== name) return null
  const best = options.reduce((a, b) => (b.macros.protein_g > a.macros.protein_g ? b : a))
  const scale = (g) => Math.round((g * grams) / base.dry_g)
  return { name: best.item, amount: best.dry_g ? `${scale(best.dry_g)} g dry` : `${scale(best.raw_g)} g raw` }
}
