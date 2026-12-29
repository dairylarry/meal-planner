# UI Style Guide

Copied from `../workout-tracker/STYLE.md` so the two apps look and behave alike. If a rule changes in one, change it in both. The base CSS is copied too: `src/styles/App.css` (global), `Home.css`, and `Page.css` (workout-tracker's `Plan.css`).

## Interactive Labels

- **Prefer × over text labels** for removal actions in compact spaces (e.g., list rows, inline tag management). Use text labels (`Remove`, `Delete`) only when space is ample or × would be ambiguous.
- Use "Add" for creation, not "Create" or "New".
- Use "Edit" for inline editing, not "Modify" or "Change".
- Use "Save" to confirm edits, "Cancel" to discard.

## Buttons

- Primary actions: filled dark (`background: #111; color: #fff; border: 2px solid #111`)
- Secondary/outline actions: white with dark border (`background: #fff; color: #111; border: 2px solid #111`)
- Destructive actions: red border/text (`color: #dc2626; border: 1px solid #dc2626`)
- All tappable elements: `min-height: 44px` for iOS tap targets (a control may look smaller if an invisible `::after` extends its tap area to 44px, as the Include buttons do); `-webkit-tap-highlight-color: transparent`

## Edit & Save Flows

The app never edits the plan. Its only saved state is the Fixed Meals switch and quantities, which save on each tap, so they have no Save button. The rules below apply only if it ever gains an edit state.

- **Page-level edit/save actions go at the bottom** of the page content, full-width, and static (never sticky/fixed).
- **Co-locate entry and exit.** An edit-mode trigger and the control that ends it (`Save`/`Cancel`/`Done`) live in the same bottom action zone — never put the trigger at the top and the save at the bottom.
- **Inline per-item edits** confirm in place with square icon buttons (32–36px): `✓` to confirm (green `#16a34a` border/text), `×` to cancel. Do not mix an icon with a text label in the same inline action group.
- **Per-field saves** keep their `Save` inline next to the field they commit.
- **`Save` vs `Done`:** use `Save` when the action commits pending edits; use `Done` only to leave an edit mode whose changes already persisted immediately. The label signals whether a write is pending.
- **Back navigation** from a page reachable via multiple entry points uses `← Back` with `navigate(-1)`; use a named target (`← Back to X`) only when the page has exactly one parent.

## Tags & Chips

- User-defined tags use pill shape (`border-radius: 12px`). workout-tracker colors them from an 11-color palette in its `frontend/src/constants/tags.js`; copy that file here if this app gets user tags.
- Inactive (unselected) chips: outlined in `#ddd`, text `#999`
- Active (selected) chips: filled with tag color
- System controls styled as pills: use dark fill when active to distinguish from user tags
- Display-only badges use `border-radius: 3px` (square corners) to differentiate from interactive pills

## Titles (this app only)

- Page titles, menu items, section headings and meal names use Title Case. Names from the data go through `titleCase()` in `src/lib/format.js`.
- Buttons, labels and body text stay in sentence case.

## Units (this app only)

- Energy is always `kcal` after a number: "2,300 kcal". Never "cal", "cals", "Cal" or "calories" after a number.
- "Calories" is the name of the nutrient, for a row label or in a sentence ("calories are the hard target").
- Macros are written out: Protein, Fat, Carbs, Fiber, in that order after kcal, in grams with a space ("23 g").
- Text that comes from `data/` follows the same rules.

## Color Fills (this app only)

- Each meal has one fill everywhere it appears: breakfast `#fff3d1`, lunch `#e3f1df`, snack `#fbe6e4`, dinner `#e8e4f5`. Vegetable sides in Fixed Meals use `#d9eeea`. In Fixed Meals, a meal that wants a side ends its title with "[+VEG]", highlighted teal (`#c5e4dd`); the Hi kcal tag is sand (`#e8dabd`) and the Soup tag, also on generated meals, is blue (`#cbdff0`).
- The Shopping List's Include buttons use the same fills when on, with a check. Off is white with an empty circle, so state never depends on color alone.
- In Fixed Meals, a row is white until it's picked, then takes its meal's fill. The number beside it says the same thing, so state never depends on color alone.
- Fill the card's header only. Ingredients and steps stay on white, and so does the day's macro total.
- Freeze and thaw is a slim, borderless `#e4e4e4` bar, so it doesn't read as a meal.
- Text on a fill stays `#111` or `#555`.
- Shopping List items that no meal needs (unused staples and shake toppers) have a light gray row (`#ebebeb`). Needed items are white.
- Shopping List tags sit on their own line under the item's name. Restock if low is peach (`#fde5cf`), For this week blue (`#d9e9f7`), Shake topper lilac (`#f0e0f0`), each with darker text in the same hue. A date to buy on ("For Tue 12/29") is black, so it stands out.

## Spacing

- Section separation: `margin-bottom: 1.5rem` between major blocks
- Button groups: `gap: 0.6rem` within a flex column container
- Inline action rows: `gap: 0.4rem`

## iOS Considerations

- Font size on inputs/selects/textareas must be `≥ 16px` (enforced globally via `!important` in `src/styles/App.css`) to prevent Safari zoom on focus
- All interactive elements should have `-webkit-tap-highlight-color: transparent`
