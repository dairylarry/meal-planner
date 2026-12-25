# Weekly Meal Plan Template

## Targets
- **Daily Calorie Goal:** [e.g., 2,300 kcal]
- **Daily Protein Goal:** [e.g., 200–210 g]
- **Daily Fat / Carbs / Fiber:** [e.g., 55–65 g / remainder / 30–35 g]
- **Household / Servings:** [e.g., 1 person]

---

## SUNDAY
*[Training or rest · day type]*

### Daily Total
**[kcal] · [protein] g protein · [fat] g fat · [carbs] g carbs · [fiber] g fiber**

---

### Breakfast: [Meal Name]
- **Calories:** · **Protein:** g · **Fat:** g

**[Dish Name]**
- **Ingredients:**
  - [Quantity] [Unit] [Ingredient Name]
- **Carb:**
  - [Quantity] [Unit] [Carb Name]
- **Notes:**

---

### Lunch: [Meal Name]
- **Calories:** · **Protein:** g · **Fat:** g

**Dish 1 — [Name]**
- **Ingredients:**
  - [Quantity] [Unit] [Ingredient Name]
- **Carb:**
  - [Quantity] [Unit] [Carb Name]
- **Notes:** [terse imperative steps, then **active time**]

**Dish 2 — [Name]** *(optional: leafy green or side)*
- **Ingredients:**
  - [Quantity] [Unit] [Ingredient Name]
- **Notes:** [terse imperative steps, then **active time**]

**Soup** *(optional)*
- [Soup name, tofu quantity]

**HUEL SUB** *(fresh-cooked meals only — omit on batch portions)*
- [Huel + topper] → **[kcal] · [protein] g**
- Against the dish at [kcal] · [protein] g. Day lands ~[total].

---

### Snack
- **Calories:** · **Protein:** g — [protein source] · [produce]

---

### Dinner: [Meal Name] — batch cook variant
- **Calories:** · **Protein:** g · **Fat:** g

**Dish 1 — [Name]** *(Batch N — cook X portions, eat 1)*

- **Cook tonight, X portions:**
  - [Full batch quantity] [Ingredient] — [method]
  - [Full batch quantity] [Ingredient]
  - Portion into X containers. [X−1] go in the fridge for [which meals].

- **Ingredients, your portion:**
  - [Single-portion quantity] [Ingredient]
  - [Sauces added fresh at eating time, not into the batch]
- **Carb:**
  - [Single-portion quantity]
- **Notes:** **This is the batch cook. ~N min.** The header macros are your portion, not the batch.

**NO HUEL SUB.** This cook feeds X meals. If you don't want to cook tonight, move it earlier in the same day.

---

## MONDAY
*(Repeat structure through SATURDAY)*

---

## Week Summary

| Day | Type | Calories | Protein | Fat | Carbs | Fiber |
|---|---|---|---|---|---|---|
| Sunday | | | | | | |
| … | | | | | | |
| **Average** | | | | | | |

---

## Field notes

**Meals hold more than one dish.** A Chinese meal is typically a main, a green, and a soup over rice. Each gets its own block so it can be cooked, swapped or skipped independently.

- **Dish 1** is the main — the protein and whatever cooks with it.
- **Dish 2** is optional: a leafy green side, blanched or garlic stir-fried. One vegetable, one technique, under six minutes.
- **Soup** is optional and sits on its own line at the end.
- **Ingredients** is what goes in the pan for that dish.
- **Carb** is the starch the meal is served with — rice, pasta, sweet potato, bread, oats. It belongs to Dish 1 and is omitted when there is no starch.
- **Notes** carries the method and active time for that dish.

**Notes carry the actual instructions, written stupid-simple.** Terse imperatives, comma-separated, no prose. Assume nothing is obvious. Give the step, the time, and the cue to watch for. End with the active time in bold. Every dish gets them except ones with a full entry in `docs/recipes.md`, which are referenced instead.

The target register:

> Chicken into cold water, bring to a bare simmer, 15 min, kill the heat, leave it in the liquid 10 min, shred with two forks.

> Pan screaming hot, oil in, beef in one layer, 90 sec, out. Aromatics 30 sec. Veg 3 min. Beef back in, oyster sauce, toss.

> Water to a rolling boil. Greens in, 1–2 min. Drain hard. Soy, oyster sauce, drop of sesame oil.

**Macros appear at the meal header**, not per dish: calories, protein and fat. Fat is there because it steers by day type. Carbs and fiber roll up at the daily total, where all five are reported.

**Day order is fixed: Daily Total, Breakfast, Lunch, Snack, Dinner.** The total sits at the top so the day's numbers are visible before the meals, without scrolling past them. The snack sits between lunch and dinner because that's when it's eaten.

**No per-meal Servings field.** Everything is one serving; the Targets block says so once.

**Batch cook meals show two ingredient lists.** One for what you cook, one for what you eat. A block showing only the single portion is wrong — you'd shop and cook for a quarter of what you need. Give the full batch quantities under *Cook tonight, X portions*, the single portion under *Ingredients*, and state that the header macros are the portion. Name which meals the remaining portions feed. Sauces added fresh at eating time belong in the portion, not the batch.

**HUEL SUB goes on fresh-cooked meals only.** Batch portions already exist and reheat in five minutes, so swapping one saves nothing and strands the batch. Batch cook nights get a NO HUEL SUB note instead.

Name the meal after the main dish, not the dish plus its parts.
