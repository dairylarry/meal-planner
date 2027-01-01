# App architecture

Status: v1 is built. The logic in `src/lib/` is tested against the Ruby scripts. The week schema is still changing; `templates/meals-week.template.yml` is the contract.

## What it is

A static, read-only, phone-first site on GitHub Pages, used while shopping and cooking. There is no server, no login and no checkboxes. The only saved state is the Fixed Meals switch and quantities, kept in the browser. The YAML is bundled at build time and every view is computed in the browser. Each push to `main` redeploys.

## Views

Routing uses `HashRouter`, because GitHub Pages returns a 404 for deep links.

| Route | View | Source |
|---|---|---|
| `#/` | Home: links to the seven views | none |
| `#/meals/:date?` | Meals | week file, `standing.yml`, `huel.yml`, `targets.yml` |
| `#/shopping` | Shopping list | week file, `grocery.yml`, `standing.yml` |
| `#/historical` | Historical: a placeholder for recipes and ingredient lists from past weeks | none yet |
| `#/targets` | Daily Macro Targets | `targets.yml` |
| `#/master-list` | Master Shopping List | `docs/grocery-list.md`, rendered as is |
| `#/swaps` | Swaps | `huel.yml`, `swaps.yml` |
| `#/eating-out` | Eating Out | `standing.yml` |

Meals and Shopping List link to each other from the top right corner. Under that link, both have the "Fixed meals" switch.

### Meals

- Opens on today, with all four meals shown at once.
- A Sun–Sat strip switches days. A "Week" button shows all seven days.
- A meal card shows the slot, title and macros. Tapping it shows ingredients, steps and the Huel option. A meal with more than one dish (a side or soup) has an expandable section for each, with the first open. Macros then say what they cover: "Whole meal", "This dish only", or that a dish is counted in the whole meal, when the data has no numbers for it alone. A batch cook's say "one plate".
- Card macros include soup and sides. The day total sits in its own box, calories large and against target. A line below says what supplements add, so the cards add up to it. Macros are rounded to whole numbers on screen only.
- Rice in an ingredient list shows its dry and cooked weight ("75 g dry / ≈230 g cooked"). The cooked weight is worked out from the catalog's `cooked_yield`, to the nearest 10 g, so changing the yield updates every recipe.
- Instructions show as one step per line. The app uses a dish's `steps` list when there is one, and otherwise splits its notes by sentence. A note under the steps is laid out for reading: each bold topic ("Carb swap", "Sodium") is a bullet, and options separated by " · " become a list under it. A note with one topic stays a paragraph. A "Soup swap" topic moves from the main dish's note to the soup's section.
- A leftover is tagged "Prepped". It takes its macros and ingredients from its cook meal, and shows its own reheat steps.
- A snack has no title in the data, so its title is built from its ingredients.
- An open slot shows its target macros, then its options. On office days it also shows the eyeball guide for catered food (`eating_out.eyeball_guide` in `standing.yml`).
- A day's header shows any office or holiday flag.
- The "Week" view opens with the week's banner and ends with its appendix notes.
- "Freeze, Thaw, and Prepare" shows reminders on the day they're due, assuming a Sunday shop. It starts expanded and can be closed, with a separate list for each. First comes "Proteins for This Day": the meat and fish on each meal, and whether to cook it, batch cook it (raw weight of the whole batch, and servings) or that it's already prepped. Canned fish, eggs, dairy, tofu and powders are left out. Prepare covers overnight oats, with the number of servings: back-to-back days are made together, the night before the first. Each night after that, the servings still to come are listed again with "if not already made". Saturday covers the next week's Sunday once that week's file exists. Food with `thaw_reminder: false` in the catalog has none. A "buy today" reminder can't be closed.

#### Huel on a meal

- Every meal except snacks offers Huel. The plan names the add-on on cooked lunches and dinners. For the rest the app picks by the same rule as `validate.rb`: the closest calories among the base and add-ons that have at most 10 g less protein than the meal, or the most protein if none do. Every ingredient of the swap is listed with its amount. The meal's own macros exclude soup.
- If the week file names an add-on in `alt`, that one wins and its note is shown.
- A batch meal shows the cost of skipping first. A leftover moves to the next day if that is within 3 days of the cook; otherwise it's thrown out. On a cook night, the advice is to cook earlier and have Huel at the other meal.

### Shopping list

Two modes:

- **Full week:** everything for all seven days, as if bought on Sunday. A line under the buttons says "From Sun 12/27". An item that won't keep until it's eaten stays on the list, tagged "For Tue 12/29": the first day it's eaten, which is also the day to buy it.
- **From today:** only what the remaining meals need. A picker sets the first day (today by default). "Include" turns that day's meals on or off, and changing the day resets it. Everything starts on, and later days are always included in full. "Already cooked?" lists each batch that was due before then and that a remaining meal still needs, with those meals. A meal that only takes its spare rice is named apart from its leftovers. It starts unchecked, so the batch is bought until it's checked. A meal cooked as a batch that day is marked "(Batch)", and a leftover of a checked batch "(Prepped, 2 left)", with the servings left from that day on.

Layout:

- Supermarket and Chinatown are tabs, one shown at a time, with item counts. They keep their place when switching between Full week and From today. Online and the Japanese market sit under More.
- **Copy list**, under the Fixed meals switch, copies the list as plain text, for Notes or an agent: every store, grouped by class, for the mode and days chosen. Under each item are its brands, spec and substitute, when the catalog has them. Packs also say how much is needed. Monthly staples say "(only if low)", and items bought later keep their day. Items no meal needs, Already Have, Freeze and Thaw and the monthly restock list are left out.
- Within a store, grouped by class: meat and fish, dairy, other protein (from the catalog's `protein_group`), carbs, veg, fruit, aromatics, other.
- Each line has the product name and quantity. Meat sold by weight shows ounces and pounds. Tapping an item with shelf detail shows the brand for each store, the spec to match, and what to buy if it's out.
- A monthly staple that a meal uses is on the main list with the amount needed, tagged "Restock if low" and "For this week". The ones marked `main_list: true` in the catalog (brown rice, salmon, shrimp, frozen berries, Fairlife) are there every week: when no meal uses one, it shows one pack without the "For this week" tag. Anything on the main list that no meal needs, shake toppers included, has a light gray row. Other unused staples sit in their own "restock if low" section.
- Freeze and thaw reminders follow the list, collapsed.
- **Ingredients by meal**, at the bottom: each meal with its macros (soup and sides included, as on its card) and the ingredients being bought for it. A batch's ingredients appear once, under the cook.

Rules:

- **A batch due before the list starts is bought again unless it's checked as cooked.** That means its cook is before the first day, or is turned off under "Include". Unchecked, the list buys every serving the remaining meals still need, plus the rice or sweet potato other meals would have taken from it. Checked, only soup, fresh extras and sides are bought. A batch cooked on or after the first day is bought whole.
- **Turning a meal off only skips that meal.** It says nothing about whether a batch is cooked, so later meals from the same batch are still bought. (On 12/31 a lunch turned off took Friday's beef off the list.)
- **Rice for a batch made again** is rounded up to an amount the cooker does (`batch_g`; one scoop is the smallest). A note under Include says how much to cook. For a single serving it suggests the highest-protein carb swap instead.
- **Shake toppers are always listed** (`topper` in the catalog, which is also the tag's text), so a shake is always possible. One the meals use is an ordinary item. If no meal uses it, the list adds one pack, tagged "Shake topper". Monthly toppers stay under "Restock if low", with the tag only when no meal uses them.
- **Food marked `on_hand: true` on its line in the week file isn't bought.** It's listed under "Already Have", with the meals it's for, so it can be checked before shopping. Meat and fish are assumed to be in the freezer, so they still get a thaw reminder. This is separate from `on_hand` in the catalog, which hides an item completely.
- **Open slots are never shopped.** Their food is assumed to be in the pantry.
- **Seasonings are assumed on hand** (`on_hand: true`) and never listed. Neither are supplements (`category: supplement`), which are bought separately.
- **The app doesn't know what's in the fridge.** "From today" lists what the meals need, not what's missing.

### Daily Macro Targets

Calories are the one hard target. Protein, fat and fiber are minimums, shown as "200 g+", and carbs show the most that fits once protein and fat hit their minimums ("≤250 g"), worked out from the other targets. They sit in the same box as a day's total on Meals. The weekly dairy cap isn't shown; the plan check enforces it. Going over a minimum is never styled as a miss. The view handles a target with or without a maximum, since these rules have already changed once. The plan's assumptions (`targets.assumptions`), such as daily steps and lifting days, are listed below the box.

### Swaps

Three tabs:

- **Huel:** plain with water, the base (which includes a cup of frozen fruit), then each add-on with its full-meal total. All five macros come from `huel.yml` as stated. The list starts with "Base Huel", no add-on. Two switches above it change every total and aren't saved: "Frozen fruit" (on by default) and "Fairlife instead of water" (off). The toppers marked `liquid: fairlife` have no card of their own, because the switch covers them.
- **Protein Shakes:** a section for each powder in `protein_shakes`: the powder with water, then each topper it lists. The app adds the topper's `add` to the powder. A new powder there shows up without a code change.
- **Carbs:** the standard brown rice portion, then the amount of each other carb with about the same kcal, from `swaps.yml`.

### Eating Out

From `eating_out` in `standing.yml`: general rules, then the places grouped by area, then the eyeball guide. A place shows its name, where its macros come from, and the macros; tapping it shows what to order and notes. A new place there shows up without a code change. One with no macros shows none.

### Fixed Meals

`data/fallback-week.yml` as an undated menu, in place of the dated week on both Meals and Shopping List.

- **When it's on:** by itself when no plan covers this week, or when switched on. Flipping the switch overrides that until Sunday, so it can't hide a new plan. Switching it off with no plan for this week shows the nearest upcoming or latest past week, under the note "No meals generated for this week."
- **Meals:** each different meal is one row, with its title, kcal and protein, and a quantity. Meals merge when slot, title, ingredients and add-ons match, so repeats must stay identical in the file. Tapping a row opens the usual detail. One kind of meal shows at a time, starting with breakfast; "All" (`#/meals/all`) shows every kind. Lunches and dinners are grouped under Beef, Poultry, Seafood and Other, by the first meat or fish on the plate. Canned sardines don't count, so those meals are under Other. A Huel lunch comes last, under Huel, without the "Swap for Huel" section. The mapping is in `fixed.js`: a new meat in the catalog falls under Other until it's added there.
- **Select all** picks a full week: each meal as often as the file has it. A meal under the file's `extras` is on the menu but on no day, so Select all leaves its quantity alone. It and "Deselect all" change only the meals shown.
- **Hi kcal:** a meal with `hi_kcal: true` has that tag, and its detail says to have at most two a day. With that rule every combination stays close to the calorie target. Display only.
- **Soup:** a meal with an add-on has a "Soup" tag, because soups are the only add-ons. Generated meals have it too, beside the meal's slot. Display only.
- **Vegetable sides** (`veg_sides` in the file): picked with quantities like meals, in one section shared by Lunch, Dinner and All, closed at first. A meal with `veg_side: true` has "[+VEG]" at the end of its title, and its numbers leave the side out. The line under Select all counts sides picked against servings of those meals. It's display only: nothing enforces it. Select all doesn't pick sides; Deselect all clears them only on All.
- **Shopping List:** what the picked meals and sides need, as one trip. There are no dates, so no pickup days or thaw reminders. Fresh food that keeps 3 days or less is tagged, such as "Use within 2 days or freeze", from the catalog. Ingredients by Meal gives amounts for one serving.
- **Saved** in local storage on that device only: `fixed-mode` (with the week it applies to) and `fixed-picks`. Quantities stay until changed. Saved meals that have left the menu are ignored.
- There's no daily total: a mix isn't checked against the targets.

## Today's date

One function, `getToday()`, supplies the date to every view. Nothing else reads the clock.

1. A `?today=YYYY-MM-DD` override in the URL wins, for testing any day. It goes before the `#`: `/meal-planner/?today=2026-12-29#/shopping`.
2. Otherwise it returns the phone's local date, but never earlier than `2026-12-27`. This is the beta rule. It stops having any effect on that date and can then be deleted.

The current week is the one containing today. If there is none, Fixed Meals comes on. With it switched off, show the nearest upcoming week, then the latest past week, clearly labeled. Meals and Shopping List show the week's dates under the title, whatever day is picked. If there are no week files, show only the note. The test fixture is never shown on the live site.

## Code layout

```
src/lib/data.js       loads the YAML (the only file that imports from Vite)
src/lib/parse.js      YAML -> objects, keeping dates as strings
src/lib/dates.js      date and meal-order helpers
src/lib/today.js      getToday(), the beta rule, picking the week to show
src/lib/catalog.js    ingredient -> catalog item (port of scripts/lib/catalog.rb)
src/lib/week.js       resolved meals, day totals, week average (from validate.rb)
src/lib/listText.js   the shopping list as text to copy
src/lib/shopping.js   shopping list, buy-later tags, freeze and thaw (from shopping.rb)
src/lib/proteins.js   the meat and fish on a day's meals
src/lib/prepare.js    breakfasts to make the night before
src/lib/fixed.js      Fixed Meals: the menu, and the shopping list for what's picked
src/lib/saved.js      the two things kept in local storage
src/lib/huel.js       Huel menu and the suggestion for a meal
src/lib/instructions.js  cooking steps from a dish
src/lib/swaps.js      the carb swap to suggest for one serving of rice
src/lib/targets.js    targets as display rows
src/lib/format.js     display text
src/lib/plan.js       the week on screen, resolved once for the views
src/components/       pieces shared by views
src/views/            one component per route
```

- Views only use what `src/lib/` returns, never raw YAML field names. A schema change should stop at `src/lib/`.
- Everything in `src/lib/` except `data.js`, `plan.js` and `saved.js` takes data as arguments and doesn't import from Vite, so Node can run it later as the generator's gate.
- Dates stay `YYYY-MM-DD` strings. By default js-yaml turns an unquoted date into UTC midnight, which displays as the previous day in US time zones, so `parse.js` uses a schema without dates.
- The Home page shows the version from `src/constants/version.js`. The rule for bumping it is in `CLAUDE.md`.
- An unknown macro displays as "—", never 0, and marks its total as partial.
- `notes_md` and the master list need a Markdown renderer with table support.

## Testing

The main test input is `src/lib/test/frozen-week.yml`, called the fixture below. The tests name its meals and amounts, so it isn't refreshed with new plans, and it is never published. The Ruby scripts are the spec. `npm test` (needs Ruby) runs them and the JS on the fixture and on any files in `data/weeks/`, and compares:

- Day totals, week average and batch accounting against `validate.rb`.
- Full-week quantities against `shopping.rb`, with its main trip and pickups combined.
- Fixed Meals with a full week picked against `shopping.rb` on `data/fallback-week.yml`.

The deploy workflow runs `npm test`, so a mismatch blocks publishing.

"From today" deliberately differs from `shopping.rb --from`, which rebuys a share of a batch that's already cooked and can't leave out single meals. The two agree when the start day splits no batch, so Sunday, Wednesday and Saturday starts are checked against Ruby. The rest is worked out by hand from the fixture:

| Start | Expect |
|---|---|
| Sun 12/27 | Same quantities as Full week |
| Sun 12/27, dinner only | All of batch 1; no salmon for Sunday lunch |
| Mon 12/28 | Nothing from batch 1, including Monday dinner's rice |
| Tue 12/29, dinner only | Tuesday's flank steak, all of batch 2, no Tuesday breakfast sardines |
| Thu 12/31, batch 2 uncooked, no lunch | Friday lunch's share of batch 2 |
| Thu 12/31, batch 2 cooked | Nothing from batch 2, including Friday dinner's rice, except the fresh green beans for its leftovers |

Sides, unknown macros, a missing meal and an item not in the catalog aren't in the fixture. The tests make temporary edited copies of it for those, and compare them with Ruby too.

The JS doesn't port the scripts' pass/fail checks (target bands, dairy caps, whole packs). Those stay in Ruby until it's retired.

## Not in v1

- Past weeks (wanted; first thing after the MVP).
- Ingredient swaps with recalculated macros. The data has macros per meal, not per ingredient. V1 shows meal macros so whole meals can be compared.
- Offline support.
- Retiring the Ruby scripts in favor of the JS module.
