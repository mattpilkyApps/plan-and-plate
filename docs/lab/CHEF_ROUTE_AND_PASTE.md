# Chef Mode: recipe choices and full-page paste

## What changed

- Keep recognisable component and phase labels as headings, not separate
  actions. For example, the wool roll switches from filling to assembly.
- When a recipe explicitly pairs a base recipe with separately labelled
  variations, select one. A recognised variation chosen on Recipe Detail
  follows the meal into Planner, Chef Mode and Shopping. If method sections
  do not match the ingredient groups, Chef Mode says so rather than claiming
  that its quantities and the shopping list match.
- Separate explicitly paired oven and air fryer instructions for the
  supported source structure. Keep the common work and show the original
  text on demand. If the two timings cannot be separated confidently, keep
  the wording, flag the conditional step and offer no ambiguous preset.
- Recover a full-page clipboard after site navigation when there's a
  corroborated title and explicit ingredient and method sections for one
  recipe. Do not assume a title if two candidate recipe cards qualify.
- Keep ingredient preparation and optional amounts with the source, e.g.
  the fillet size beside the salmon instead of an extra Shopping line.

## Browser checks

The previous 40 debug plus 10 reviewed imports were rerun against a local
production build, at 390px or 1280px Chromium. All 50 reached completion,
with 589 displayed cards, no flagged width overflow and no omissions under
the old measured-line/prose comparisons. Revisited the earlier 14 stage
defects and the multi-variation oats defect as specific checks; this is
regression, not an independent holdout. This does not verify every measure
or prove someone can cook those recipes without backtracking.

Five further recipe pages were tested in both clean-card and
whole-page clipboard forms (browser Select All and Copy on fetched publisher
HTML, without third-party assets). Each flow was assessed without silently
supplying missing fields. The raw source texts were not committed.

| Recipe | Clean recipe card | Whole-page clipboard |
| --- | --- | --- |
| [Good Food: chilli salmon and teriyaki noodles](https://www.bbcgoodfood.com/recipes/chilli-salmon-teriyaki-noodles) | Completes | Completes, both appliance routes |
| [King Arthur: everyday whole grain bread](https://www.kingarthurbaking.com/recipes/everyday-whole-grain-bread-recipe) | Completes, but treats loaves as servings | Same; hand-vs-machine not separated |
| [Good Food: lemon meringue pie](https://www.bbcgoodfood.com/recipes/ultimate-lemon-meringue-pie) | Completes | Missing a single servings value; no manual substitution |
| [King Arthur: bread flour English muffins](https://www.kingarthurbaking.com/recipes/bread-flour-english-muffins-recipe) | Completes, but treats muffins as servings | Saves, but misses a dough-dividing action |
| [RecipeTin Eats: sticky date pudding](https://www.recipetineats.com/sticky-toffee-pudding/) | Completes | Header is misidentified and servings are missing |

A clean-card fixture has known sections and a numeric yield; that removes
real-world ambiguity and must not count as a successful raw import. Tesco
tarte tatin and Simply Recipes pozole could not be fetched and were excluded
from the scored denominator. The first two cases above were development
fixtures. The remaining three were fetched after the behaviour was frozen
and were not used to tune these changes.

### Retest

Run the existing regression harness with `--baseline`. To audit a file
containing publisher extracts plus an actual clipboard sample in each record,
run `scripts/audit-chef-corpus.py` with `--clipboard --require-auto --shopping`;
repeat without `--clipboard` for the clean-card comparison. Use
`--servings N --route LABEL` to test each route in a fresh browser context.
For practical evidence, check the Shopping rows and the original wording,
timers and warnings on every cooking card, not just completion.

**Do not ship based on this audit.** Next: fix whole-page recipe boundaries
and represent loaves, muffins and serving ranges as yields rather than exact
diner servings. Test a real phone cook without reading the recipe first.
