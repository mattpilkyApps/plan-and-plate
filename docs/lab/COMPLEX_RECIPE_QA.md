# Complex recipe QA · 8 December 2026

Only the protected preview branch contains the three original demos, tagged **Complex demo** in Recipes: Aubergine & lentil lasagne (10 steps), Squash & mushroom parcels with thyme gravy (9), and Spinach & lemon ricotta pasta rolls (9). The demos are not republished Good Food recipes and have not been cooked in a test kitchen.

## Full flow

Real clipboard events in Chromium at 320px and 390px used private scratch copies of the recipe-card text from:

| Good Food source | Paste | Saved steps | Shopping check with doubled servings |
|---|---|---:|---|
| [Classic Italian lasagne](https://www.bbcgoodfood.com/recipes/classic-italian-lasagne) | Whole card | 9 | 500 g fresh lasagne sheets |
| [Beef wellington](https://www.bbcgoodfood.com/recipes/beef-wellington) | Ingredients first | 19 | 1000 g puff pastry |
| [Spinach & ricotta rotolo](https://www.bbcgoodfood.com/recipes/spinach-ricotta-rotolo) | Method first | 10 | 1000 g ricotta |

Each went through save, change of planned servings, Shopping, Chef Mode from Planner, two independent timers, reload, every numbered step, and timer expiry without automatic advancement. Only links and independently authored short fixtures are saved in the repository.

The fresh clipboard text exposed wrapped pasta and herb names, author/preparation notes that became groceries, weights detached from names, and an equipment list item that showed up in Shopping. Targeted repairs preserve the original paste and keep identifiable amounts attached to the right product. Recipe detail and Chef Mode now use the same numbered steps rather than counting stage headings as extra steps.

Known limits: a linked dough or other sub-recipe remains a reference, not an invented ingredient list. Changing servings scales shopping quantities, not quantities embedded in the method, oven temperatures, or cooking times. These browser tests do not verify cooking results or alarms while the screen is locked.

Repeat local checks: `npm test`, `npm run lint`, `npm run build`, `npm run build:lab`.
