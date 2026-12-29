# Meal planner

Barry's weekly meal planning and shopping list system. One person, no collaborators. This is the live repo — the files here are the system of record, read directly by Claude Code, the meal-planner subagent, and (soon) a GitHub Pages app.

Training blocks and nutrition targets live in the separate [`workout-tracker`](../workout-tracker/markdown/) repo (a sibling of this one); the meal files reference `../workout-tracker/markdown/winter-2027.md` by relative path, so the two repos need to stay side by side.

**How it works in one paragraph.** Each week is one YAML file in `data/weeks/`. It holds only facts and the schedule: the meals, their ingredients with grams, each meal's macros, the batch cooks. Everything that can be computed is computed, never written: `scripts/validate.rb` derives the day totals, week average and batch accounting and checks them against the targets; `scripts/shopping.rb` derives the shopping list by joining the week's ingredients against the grocery catalog. A number nobody writes can't go stale.

---

## What's here

### Standing instructions

| File | Role |
|---|---|
| `CLAUDE.md` | **Loaded into every session automatically.** Who he is, the coaching role, where everything lives, and the handful of hard rules that have actually been broken before. |

### The agent

| File | Role |
|---|---|
| `.claude/agents/meal-planner.md` | **The Claude Code subagent.** Writes one week file to `data/weeks/`, then loops on the two scripts until both pass. Invoked by `/gen-meals`, `@meal-planner`, or any "build/generate/regenerate the meal plan" phrasing. Requires a Claude Code restart after being changed — agents are registered at session start. |
| `.claude/commands/gen-meals.md` | **The `/gen-meals` command.** Picks the target week, asks what he's cooking, hands off to the subagent, then reruns both scripts itself before relaying the result. |

### Prompts

| File | Role |
|---|---|
| `prompts/weekly-meal-plan.md` | **The authority.** Every rule, target, constraint and output requirement. The agent is a thin wrapper that reads this. **If anything disagrees with this file, this file wins.** Edit this when a rule changes. |
| `prompts/meal-decision-agent.md` | **Standalone, for the Claude UI.** Paste into a Project's custom instructions. Answers in-the-moment questions — "I need a meal at X kcal and Y protein", "where do I eat near the office", "what can I make with what's in the fridge". **It does not generate plans.** Self-contained: it carries its own macro tables and needs none of the other files. |

### Data (`data/`) — what the agent, the scripts and the app read

| File | Role |
|---|---|
| `data/weeks/<sunday>.yml` | One file per week, leaf-only. `2026-12-27.yml` is the pre-cut test week. |
| `data/fixtures/test-week.yml` | A frozen, verified week: the worked example for the generator. The app's tests also check it against the Ruby scripts (their main input is their own `src/lib/test/frozen-week.yml`). Refreshed deliberately, not on every regeneration. |
| `data/targets.yml` | Daily targets: 2,300 kcal (the one hard target), 200 g protein floor, 55 g fat floor, 30 g fiber floor, dairy caps. |
| `data/standing.yml` | Standing recipes by id (soups, breakfasts), the snack rule, supplements, the office eyeball guide. **Its recipe macros are the source of truth.** |
| `data/huel.yml` | Huel base and topper table, referenced by id from meal swaps. |
| `data/swaps.yml` | Equal-calorie carb swaps for a brown rice serving (sweet potato, potato, Banza, Barilla Protein+, oats, quinoa and the rice mixes), with sources. |
| `data/grocery.yml` | The grocery catalog: store, pack size, brand/spec, aliases, supermarket swaps, on-hand and monthly flags. |

### Human-readable masters (`docs/`)

| File | Role |
|---|---|
| `docs/grocery-list.md` | Master ingredient list. `data/grocery.yml` mirrors it, synced by hand. |
| `docs/breakfasts.md` | The approved breakfasts. Mirrored as `type: breakfast` recipes in `data/standing.yml`. |
| `docs/recipes.md` | Standing recipes. Mirrored in `data/standing.yml`, which is what the gate reads. |
| `docs/bodyspec-summary-2026-12-17-0951.md` | DEXA baseline and the TDEE estimate the 2,300 target is derived from. |
| `docs/archive/` | The old markdown plans and shopping lists, from before the YAML flow. Read only for rotation when no full YAML week exists yet. |
| `../workout-tracker/markdown/winter-2027.md` | Training split and the Cut 1 nutrition targets. Supersedes fall-2026. In the separate workout-tracker repo. |
| `../workout-tracker/markdown/fall-2026.md` | Prior block, superseded by winter-2027. Not read by the pipeline. |

### Scripts and templates

| File | Role |
|---|---|
| `scripts/validate.rb` | **The gate.** Derives totals, checks targets, batch and rice accounting, structure and references. Strict for `status: live`, notices only for `status: beta`. |
| `scripts/shopping.rb` | **Derives the shopping list.** `--from <date>` prorates for a late start; `--supermarket-only` skips Chinatown. Fails on any ingredient not in the catalog. |
| `templates/meals-week.template.yml` | Blank week template. Its header comment is the contract. |
| `templates/meals-template.md` | Legacy markdown template, kept for reference. Not used by the pipeline. |

### The app (`src/`)

| File | Role |
|---|---|
| `src/` | Static read-only web app (Vite + React). `src/lib/data.js` loads the YAML in `data/` at build time; views compute everything from it. |
| `STYLE.md` | UI style guide, shared with workout-tracker. |
| `.github/workflows/deploy.yml` | On every push to `main`: runs both scripts on every week file (a failing week blocks the deploy), builds, publishes to GitHub Pages at `https://dairylarry.github.io/meal-planner/`. |

Run locally with `npm install` then `npm run dev` (opens at `http://localhost:5173/meal-planner/`).

---

## The dependency chain

```
CLAUDE.md ── loaded every session, independent of the agent

/gen-meals ── picks the week, asks what he's cooking, then triggers:
        │
        ▼
.claude/agents/meal-planner.md
        │  (reads first, every time)
        ▼
prompts/weekly-meal-plan.md ── the authority
        │
        ├── templates/meals-week.template.yml          output shape
        ├── data/targets.yml                           targets
        ├── data/standing.yml                          soups, breakfasts, fixed macros
        ├── data/huel.yml                              swap toppers
        ├── data/grocery.yml                           what can be bought
        ├── data/weeks/<previous>.yml                  last week, for rotation
        ├── ../workout-tracker/markdown/winter-2027.md training split
        └── docs/bodyspec-*.md                         where 2,300 came from
                │
                ▼
        writes data/weeks/<sunday>.yml
                │
                ├── scripts/validate.rb  → totals, batch check, PASS/FAIL
                └── scripts/shopping.rb  → the shopping list
```

`prompts/meal-decision-agent.md` hangs off none of this. It's a separate artifact for a separate surface.

---

## Verifying a generated week

```
ruby scripts/validate.rb data/weeks/<sunday>.yml
ruby scripts/shopping.rb data/weeks/<sunday>.yml
```

Both must exit 0. The gate covers totals, targets, batches, rice servings and structure, so what's left to check by eye is:

1. **The dish lineup differs from the previous week.** At least half new, and not both batch dishes carried over.
2. **A meal's macros match its own ingredients**, and every action in its steps has its ingredient listed. The gate can't see either.

If the agent doesn't fire by name, it wasn't registered — restart Claude Code.
