date_range:
  start: 2026-12-27
  end: 2027-01-03
days:
  - day: "Sunday"
    day_type: "Training or rest · day type"
    daily_total:
      calories: 0
      protein_g: 0
      fat_g: 0
      carbs_g: 0
      fiber_g: 0

    meals:
      - type: "Breakfast"
        name: "[Meal Name]"
        macros:
          calories: 0
          protein_g: 0
          fat_g: 0
        dishes:
          - name: "[Dish Name]"
            ingredients:
              - quantity: "[Quantity]"
                unit: "[Unit]"
                item: "[Ingredient Name]"
            carb:
              - quantity: "[Quantity]"
                unit: "[Unit]"
                item: "[Carb Name]"
            notes_md: |
              [Optional Markdown notes or steps]

      - type: "Lunch"
        name: "[Meal Name]"
        macros:
          calories: 0
          protein_g: 0
          fat_g: 0
        dishes:
          - name: "Dish 1 — [Name]"
            ingredients:
              - quantity: "[Quantity]"
                unit: "[Unit]"
                item: "[Ingredient Name]"
            carb:
              - quantity: "[Quantity]"
                unit: "[Unit]"
                item: "[Carb Name]"
            notes_md: |
              [Terse imperative steps, then **active time**]

          - name: "Dish 2 — [Name]"
            optional: true
            ingredients:
              - quantity: "[Quantity]"
                unit: "[Unit]"
                item: "[Ingredient Name]"
            notes_md: |
              [Terse imperative steps, then **active time**]

        soup:
          optional: true
          description_md: "[Soup name, tofu quantity]"

        huel_sub:
          available: true # Set to false / omit on batch portions
          swap: "[Huel + topper]"
          sub_calories: 0
          sub_protein_g: 0
          vs_dish_calories: 0
          vs_dish_protein_g: 0
          notes_md: |
            Against the dish at [kcal] · [protein] g. Day lands ~[total].

      - type: "Snack"
        macros:
          calories: 0
          protein_g: 0
        description_md: "[protein source] · [produce]"

      - type: "Dinner"
        name: "[Meal Name]"
        variant: "batch cook variant"
        macros: # Header macros are your single portion, not the batch
          calories: 0
          protein_g: 0
          fat_g: 0
        dishes:
          - name: "Dish 1 — [Name]"
            batch_info:
              batch_number: 1
              cook_portions: 4
              eat_now: 1
              storage_notes_md: |
                Portion into X containers. [X−1] go in the fridge for [which meals].
              cook_ingredients:
                - quantity: "[Full batch quantity]"
                  item: "[Ingredient]"
                  method: "[method]"
            ingredients_single_portion:
              - quantity: "[Single-portion quantity]"
                item: "[Ingredient]"
                note: "[e.g., Sauces added fresh at eating time, not into the batch]"
            carb:
              - quantity: "[Single-portion quantity]"
                item: "[Carb Name]"
            notes_md: |
              **This is the batch cook. ~N min.** The header macros are your portion, not the batch.

        huel_sub:
          available: false
          reason_md: |
            **NO HUEL SUB.** This cook feeds X meals. If you don't want to cook tonight, move it earlier in the same day.

  # Repeat structure for Monday through Saturday
  - day: "Monday"
    day_type: ""
    daily_total:
      calories: 0
      protein_g: 0
      fat_g: 0
      carbs_g: 0
      fiber_g: 0
    meals: []

# Tip: On a webpage, you can auto-generate the Week Summary table
# directly from `days[*].daily_total` instead of duplicating it here.
week_summary:
  average:
    calories: 0
    protein_g: 0
    fat_g: 0
    carbs_g: 0
    fiber_g: 0
