# Meal-kit paste: inline tips and portion labels

## Reproduced

With a phone paste from the Gousto Christmas dinner card, the earlier build
left recipe name and servings blank. The grey “Spaghetti Bolognese” was
example text in the name field, not imported data. A layout-only error hid a
separate, serious problem: the method ended at the inline parsnip tip before
the rest of the cooking directions.

## Fixed

- Accept a sized Ingredients heading as evidence for title and original
  portions. A single standalone duration on that layout can fill Total time.
- Treat an inline cooking tip as a note, not a stop, when an explicitly
  numbered method continues. Still stop at genuine notes/footer boundaries.
- Split the plain pantry list into individual grocery rows; preserve unknown
  amounts instead of guessing. Remove dangling ingredient footnote markers.
- In Chef Mode, hide the portion header and show the confirmed base measure
  when two measures appear together. The original wording stays available.
  At other serving sizes, flag unmapped amounts and keep both source values.
  Do not use a retrospective time as a new timer.

## Verification

The exact user-supplied paste was tested privately at 390px and 1280px,
not saved as a repository fixture. At 390px, both the original two portions
and a plan for four reached the end. Title, original yield and 55-minute
total filled without repair; all seven source groups remained, with 29
Chef Mode actions and 20 separate Shopping rows. The four ambiguous
quantity rows warned in the four-serving guide. Measured Shopping
ingredients scaled; unmeasured pantry extras did not acquire invented amounts.
No food was cooked as part of the check.

The suite uses independently written fixtures with the same structure.
Live app unchanged. The fix branch's private preview keeps the existing
ten demo recipes.
