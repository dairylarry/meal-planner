# Open items

What's still undecided or unbuilt in the YAML pipeline and the app. Settled conventions live where they're used: the contract in `templates/meals-week.template.yml`, the rules in `prompts/weekly-meal-plan.md`, the layout in `README.md`. Delete an item here once it's done.

## App

1. **One implementation of the logic.** The plan is a static, read-only site that loads `data/weeks/*.yml` and the reference files and computes every view in the browser. That's viable; the catch is that the derivation then exists in both Ruby (the generator's gate) and JavaScript (the app). Pick one when building the app. The cleanest is to port `validate.rb` and `shopping.rb` to a JavaScript module the browser uses and the generator runs under Node, then delete the Ruby.
2. **Checkbox state.** On a static site this lives in `localStorage`, keyed by week id and catalog id. It won't sync across devices.
3. **Stable recipes for "past recipes".** A dish `id` is stable across weeks, but each week restates its ingredients and macros, so the same dish can differ between weeks. Fine as a history view; a dish library in `standing.yml` would make a single recipe page possible.

## Data

4. **Label vs lab figures for two snack items.** The prompt's tables (now in `standing.yml`) use 164 kcal / 25 g for 200 g Good Culture cottage cheese and 70 kcal / 17 g for a tuna pouch. CLAUDE.md says to prefer lab entries, and the prompt says cottage cheese and sardines have one: generic 2% cottage cheese is about 162 kcal / 21 g per 200 g, and light tuna in water about 86 kcal / 19 g per 74 g. Decide which he logs and align the tables.
5. **Missing macro detail.** Sweetgreen's carbs aren't known (`carbs_g: null` in `office_backups`). Huel toppers in `huel.yml` carry calories and protein only.

## Later

6. **Macros at the ingredient level.** Give each ingredient a food-database id alongside its grams, and the gate can compute meal macros instead of trusting stated ones. That shrinks the generator's job to picking foods and weights. It's the biggest reliability gain available, and the biggest build.
7. **YAML brittleness.** One dropped brace fails the whole file. The gate catches it, but block style instead of inline `{…}` for generated sections would make it rarer.
8. **Brand inside `item`.** Lines like "Good Culture cottage cheese 2%" mix the generic item with the brand. Matching works through catalog `aka`, so this is optional cleanup.
