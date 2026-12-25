---
description: Generate the next week's meal plan as a YAML week file (the shopping list derives from it)
argument-hint: "[week-start Sunday, YYYY-MM-DD — omit to auto-pick the next week]"
---

Generate the next week's meal plan by delegating to the `meal-planner` subagent. The output is one file, `data/weeks/<sunday>.yml`. There is no shopping-list file: `scripts/shopping.rb` derives the list from the week file.

1. **Pick the week.** Use `$ARGUMENTS` as the week-start **Sunday** if given — it must be a Sunday; if it isn't, stop and say so. Otherwise target the Sunday after the most recent `data/weeks/<date>.yml` (its date + 7 days), or the upcoming Sunday if the folder is empty.
2. **Ask what he's cooking** this week, unless he's already said — he'll name anything out of the ordinary (a soup, a ribeye, shrimp, more eating out, a holiday). If he says nothing, the default standing rotation applies.
3. **Invoke the `meal-planner` subagent** to build the week. Pass it the target Sunday and whatever he said he's cooking. It reads the authority prompt, writes the week file, and loops on the two scripts until both pass.
4. **Verify it yourself.** Run `ruby scripts/validate.rb data/weeks/<sunday>.yml` and `ruby scripts/shopping.rb data/weeks/<sunday>.yml` on the file it wrote rather than trusting its report. If either exits non-zero, send the errors back to the subagent to fix. Never relay a failing week.
5. **Relay:** the week range, the file path, the dish lineup by day, the gate's notices quoted with their numbers (any day off target), anything the subagent added to `data/grocery.yml` or `data/standing.yml`, and the derived shopping list.
