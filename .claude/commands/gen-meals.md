---
description: Generate the next week's meal plan and matched shopping list
argument-hint: "[week-start Sunday, YYYY-MM-DD — omit to auto-pick the next week]"
---

Generate the next week's meal plan and matched shopping list by delegating to the `meal-planner` subagent.

1. **Pick the week.** Use `$ARGUMENTS` as the week-start **Sunday** if given — it must be a Sunday; if it isn't, stop and say so. Otherwise target the Sunday after the most recent `data/meals/meals-<date>.md` (its date + 7 days), or the upcoming Sunday if the folder is empty.
2. **Ask what he's cooking** this week, unless he's already said — he'll name anything out of the ordinary (a soup, a ribeye, more eating out). If he says nothing, the default standing rotation applies.
3. **Invoke the `meal-planner` subagent** to build the week. Pass it the target Sunday and whatever he said he's cooking. It reads the authority prompt, writes both `data/` files, and reports back.
4. **Relay** its summary — the week range, the two file paths, the dish lineup, and any day it flagged as out of band.
