# Cross-site compatibility · 8 December 2026

A second actual-clipboard browser pass broadened the earlier Good Food work. No publisher recipe text is committed or included in the preview's demo library.

| Source | Layout tested | Ingredient rows / cooking steps | Doubled quantity checked in Shopping |
|---|---|---:|---|
| [King Arthur Baking sourdough](https://www.kingarthurbaking.com/recipes/no-knead-sourdough-bread-recipe) | US/metric equivalents, loaf yield, long proof, embedded blog card | 5 / 15 | 1200 g bread flour |
| [Waitrose salted caramel tart](https://www.waitrose.com/ecom/recipe/quick-salted-caramel-chocolate-tart) | Ingredients first, separate topping, repeat ingredient | 8 / 5 | 600 ml double cream |
| [Tesco vegan chilli](https://www.tesco.com/recipes/en-GB/recipe/vegan-chilli-with-avocado-salad) | Combined paste, retail/nutrition panel, tin multipliers, inline tip | 19 / 3 | 800 g kidney beans |
| [RecipeTin Eats beef and broccoli noodles](https://www.recipetineats.com/chinese-beef-broccoli-noodles/) | Method first, quick fry, ingredient groups, dual-unit ranges | 17 / 7 | 4 tbsp dark soy sauce |
| [Budget Bytes cold peanut noodle salad](https://www.budgetbytes.com/cold-peanut-noodle-salad/) | Cost annotations, nested notes, dressing; manual timer | 13 / 5 | 6 tbsp peanut butter |

Browser flow: paste, review, save, plan for twice the original yield, check a scaled Shopping amount, open Chef Mode from Planner, walk through all steps, finish, reload, and check elapsed time. Safari and physical-device testing were not part of the second QA pass. US/metric amounts use explicit equivalents, and range quantities are left for the cook to choose rather than guessed.

Fixes backed by original regression fixtures: cost tags and parentheses stay out of product names; alternate-unit ranges stay out of product labels; promotion cards and recipe tips stay out of cooking slides; optional garnish headings remain headings; a mixed-fraction range starts at its exact lower bound (90 seconds in the wok recipe or 2 hours 30 minutes in the bread recipe). A recipe with no trustworthy timed cue still supports a manual timer.

Run `npm test`, `npm run lint`, `npm run build` and `npm run build:lab`. This is a protected preview, not production.
