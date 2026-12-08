# Chef Mode: step amounts

The guided view compiles divided amounts from the saved ingredient list and original
method order, using the servings passed by Recipe Detail or the Planner. It resolves
a stated portion of an unambiguous measured ingredient and calculates its remainder
when the earlier allocation is known. Confirmed amounts appear in the step text
and in “For this step”; a changed step has an “Original wording” toggle. Source
text, recipe timings, timer identities and persisted progress are unchanged.

If there are competing ingredient matches, an imprecise total, an unclear earlier
use or a sub-recipe with no measured yield, the original wording stays and Chef
Mode prompts the cook to check. A directly stated reservation can be measured;
subsequent reserved portions are not inferred. Unit conversion and general method
rewrites are deliberately outside this pass.

## Verification

- Nine focused regression tests cover scaling, fractions, named versus ambiguous
  ingredients, original text, timers and unknown remainders.
- Real clipboard import and save of a four-serving tray bake, plan for six, verify
  6 tbsp oil in Shopping, open **Cook this meal**, verify 3 tbsp per step, open
  original wording, start a timer, reload and revisit a step, then verify an
  unknown sauce remainder is flagged. Ran on touch-width (390 px) and desktop
  (1280 px) Chromium. Also checked the nine-serving lasagne demo against
  the authored temperatures, timings and two splits of oil.
