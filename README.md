# Meal planner

Barry's weekly meal planning and shopping list system. One person, no collaborators. This is the live repo — the files here are the system of record, read directly by Claude Code and the meal-planner subagent.

Training blocks and nutrition targets live in the separate [`workout-tracker`](../workout-tracker/markdown/) repo (a sibling of this one); the meal files reference `../workout-tracker/markdown/winter-2027.md` by relative path, so the two repos need to stay side by side.

---

## What's here

### Standing instructions

| File | Role |
|---|---|
| `CLAUDE.md` | **Loaded into every session automatically.** Who he is, the coaching role, where everything lives, and the handful of hard rules that have actually been broken before. |

### The agent

| File | Role |
|---|---|
| `.claude/agents/meal-planner.md` | **The Claude Code subagent.** Generates a plan + shopping list and writes both to `data/`. Invoked by `/gen-meals`, `@meal-planner`, or any "build/generate/regenerate the meal plan" phrasing. Requires a Claude Code restart after being added — agents are registered at session start. |
| `.claude/commands/gen-meals.md` | **The `/gen-meals` command.** Thin trigger: picks the target week, asks what he's cooking, then hands off to the `meal-planner` subagent. |

### Prompts

| File | Role |
|---|---|
| `prompts/weekly-meal-plan.md` | **The authority.** Every rule, target, constraint and output requirement. The agent is a thin wrapper that reads this. **If anything disagrees with this file, this file wins.** Edit this when a rule changes. |
| `prompts/meal-decision-agent.md` | **Standalone, for the Claude UI.** Paste into a Project's custom instructions. Answers in-the-moment questions — "I need a meal at X kcal and Y protein", "where do I eat near the office", "what can I make with what's in the fridge". **It does not generate plans.** Self-contained: it carries its own macro tables and needs none of the other files. |

### Sources the agent reads

| File | Role |
|---|---|
| `docs/grocery-list.md` | Master ingredient list with store-specific products. Any week is a subset. |
| `docs/breakfasts.md` | The only approved breakfasts. The agent picks from here and does not invent. |
| `docs/recipes.md` | Standing recipes. **Its macros are the source of truth** — not recomputed from ingredients. |
| `../workout-tracker/markdown/winter-2027.md` | Training split and the Cut 1 nutrition targets. Supersedes fall-2026. In the separate workout-tracker repo. |
| `../workout-tracker/markdown/fall-2026.md` | Prior block. Kept only because the prompt flags drift against it. |
| `data/bodyspec-summary-2026-12-17-0951.md` | DEXA baseline and the TDEE estimate the 2,300 target is derived from. |

### Templates

| File | Role |
|---|---|
| `templates/meals-template.md` | Required output structure, plus field notes explaining why each part exists. |
| `templates/meals-template-yml.md` | Unused alternate format. Referenced by nothing; kept for reference only. |

### Worked examples

| File | Role |
|---|---|
| `data/meals/meals-2027-01-03.md` | A complete, verified week. |
| `data/shopping list/shopping-list-2027-01-03.md` | Its matched list. |

These aren't decoration. The agent **reads the most recent plan in `data/meals/` to rotate dishes against it** — with an empty folder it has no baseline and will repeat itself. They're also the only end-to-end example of the format, which specifies more precisely than prose does.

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
        ├── docs/grocery-list.md                        what can be bought
        ├── docs/breakfasts.md                          what breakfast can be
        ├── docs/recipes.md                             fixed macros, don't recompute
        ├── ../workout-tracker/markdown/winter-2027.md  targets and training split
        ├── data/bodyspec-*.md                       where 2,300 came from
        ├── templates/meals-template.md                 output shape
        └── data/meals/*.md                          last week, for rotation
                │
                ▼
        writes data/meals/ + data/shopping list/
```

`prompts/meal-decision-agent.md` hangs off none of this. It's a separate artifact for a separate surface.

---

## Verifying a generated week

Ask for a week and check four things in the output:

1. **Daily totals sum from their own meals.** The most common failure, and it usually appears after an edit rather than in the first draft.
2. **Week-summary rows match their day sections.** Same failure, one table removed.
3. **The dish lineup differs from `data/meals/meals-2027-01-03.md`.** At least half should be new, and not both batch dishes carried over.
4. **Every shopping quantity traces to meals that consume it.** The list is derived from the finished plan, not from memory.

If the agent doesn't fire by name, it wasn't registered — restart Claude Code.
