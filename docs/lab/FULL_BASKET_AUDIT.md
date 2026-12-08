# Full-flow and weekly basket audit · 8 December 2026

This branch continues the cross-site preview; it is not a live release. Source text was pasted into an isolated browser, not added to the repository or republished.

| Source | Scenario and verified counts |
|---|---|
| [Jamie Oliver's salmon traybake](https://www.jamieoliver.com/recipes/fish/recipes/fish/summer-tray-baked-salmon/) | Whole page with nutrition and attribution ahead of the actual card; 11 ingredient lines / 6 Chef steps |
| [Smitten Kitchen's bean salad](https://smittenkitchen.com/2026/03/black-bean-confetti-salad-2-0/) | Headerless card and different meal/snack yields; 12 ingredient lines / 1 Chef step |
| [Serious Eats' crepe batter](https://www.seriouseats.com/basic-crepes-batter-recipe) | Directions first, metric in named trailing parentheses, interleaved photos and priority choices; 7 ingredients / 4 Chef steps |
| [Allrecipes' frosted brownies](https://www.allrecipes.com/recipe/10549/best-brownies/) | Ingredients first, two ingredient groups, scale controls and repeated ingredients; 13 ingredient lines / 4 Chef steps |

## Shopping invariants

- Compare the full 39-line browser basket, including a manual household item, with a hand-calculated list. Finish every Chef step for all four recipes.
- Match a checked row to its exact ingredient contributions, not just the first meal's row ID. A different serving requirement must be checked again. If a removed recipe contribution changes, it returns at its new full quantity; this is not a pantry-credit or net purchasing calculation.
- Merge compatible metric mass or volume, e.g. 500 g + 0.5 kg = 1000 g. Sum each unit separately if dimensions or units cannot safely be converted. Keep tinned/frozen products out of the fresh aisle.
- Check merged source names, quantity edits, removed meals, week isolation, reloads, and manual household items separately from recipe-derived items. Clearly optional items show a label; ranged or mixed-size quantities show “Check amount in recipe” instead of a guessed quantity.
- Automated regression fixtures are independently authored; run `npm test`, `npm run lint`, `npm run build` and `npm run build:lab`.

## Honest release critique

This is ready for another protected test, not sign-off. Ingredient timing text is preserved, not automatically rescaled with servings. Compound garnishes, linked sub-recipes, unknown amount and unit equivalents still need user review. Existing legacy checked/cleared state must be verified against real saved browser data before rollout. A real weekly shop on Android and Safari, using mixed recipes and a repeat after changing servings, is the next acceptance gate. Chef Mode cannot guarantee alarms while a phone is locked.
