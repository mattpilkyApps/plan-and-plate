# Chef Mode: 50 real recipes

## Results

| Cohort | Browser flow completed | No issue detected by these checks | Explicit review, no confirmed defect | Confirmed defect |
| --- | ---: | ---: | ---: | ---: |
| Debug and retest | 40/40 | 13 | 18 | 9 |
| Held-out checks | 10/10 | 2 | 2 | 6 |
| Total | 50/50 | 15 | 20 | 15 |

“Completed” means the browser reached the end, not that a person cooked it
without backtracking. The other columns are exclusive: a confirmed defect
takes priority over an app warning. “No issue detected” is **not** a guarantee
of ingredient or method accuracy. The held-out defects were mostly stage
labels treated as cooking cards, or a stage label carrying over too far.
A more consequential remaining problem on the debug batch is that the
overnight oats guide presents three flavour variations in sequence.

The 50 recipes covered six publishers, real cookbook cards with section labels
and recipe controls, 10 method-first two-clipboard imports, and 638 cooking
cards at touch-width (390 px) or desktop-width (1280 px) Chromium. The same
40 debug recipes were run on the earlier version and on the frozen revision.
A separate repeat on the held-out batch also changed servings for three cases.
No published recipe contents or copied traces are included in the repository.

## What changed

- An ingredient with a long substitution note no longer triggers the inferred
  Method boundary and drops following ingredients. Nikujaga recovered seven
  ingredient lines.
- Common plain-text recipe section headings are retained as groups, not
  ingredients. Known cooking phase headings no longer use a full cooking card.
- Direct serving directions and labelled storage or cleanup notes are retained.
  Post-cooking storage or used-oil disposal sections are offered after finishing.
- The original 40 had measured ingredient omissions or missing source rows in
  seven recipes under the text comparison. These checks found no remaining
  measured-ingredient or method/notes row omissions in the retest or holdout.
  This check does not establish correct allocation of every amount to each step.

The benchmark revision was frozen before acquiring the held-out recipe text.
Held-out candidates and ordered access-only reserves were predeclared; first ten
retrievable cards were included. A changed URL or non-recipe page was not
counted. No product changes were made in response to the holdout; those findings
belong in the next iteration with a fresh holdout. Preview only, not a production
release. Eight newly added regressions in the preceding audit plus four new
focused cases here contribute to the current 460 passing tests.

## Re-run

With Python lxml and Playwright/Chromium available, serve a production build
locally. Download public source cards into a temporary directory and drive the
same clipboard and browser controls:

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4192
# In another terminal:
python scripts/acquire-chef-corpus.py dev
python scripts/audit-chef-corpus.py /tmp/plan-and-plate-chef-audit/dev.json /tmp/plan-and-plate-chef-audit/dev-results.json --baseline
```

Repeat with `holdout` to regress this recorded set (not a new blind test).
Set `CHROMIUM_EXECUTABLE` for a custom browser. Source cards can change;
use the same fetched inputs for baseline and retest. The browser checks save,
source row retention, grounding against the saved method, navigation, and
visible warnings. Review semantics manually: heading-only cards, duplicate
paths, missing context, and incorrect quantities are distinct from UI completion.

## Every recipe

| Cohort | Recipe | Viewport | Cards | App warnings | Verdict |
| --- | --- | ---: | ---: | ---: | --- |
| Debug | [Chicken Biryani](https://www.recipetineats.com/biryani/) | 390 px | 20 | 3 | Defect: Component heading displayed as an action |
| Debug | [Butter Chicken](https://www.recipetineats.com/butter-chicken/) | 1280 px | 7 | 1 | Review flagged |
| Debug | [Beef Bourguignon (Beef Burgundy)](https://www.recipetineats.com/beef-bourguignon-beef-burgundy/) | 390 px | 21 | 1 | Review flagged |
| Debug | [Shepherd’s Pie](https://www.recipetineats.com/shepherds-pie/) | 1280 px | 11 | 0 | No issue detected by these checks |
| Debug | [Chicken Parmigiana](https://www.recipetineats.com/chicken-parmigiana/) | 390 px | 18 | 2 | Defect: Frying/assembly headings displayed as actions |
| Debug | [Beef Stroganoff](https://www.recipetineats.com/beef-stroganoff/) | 1280 px | 10 | 3 | Review flagged |
| Debug | [The ONLY Dumpling Recipe You’ll Ever Need](https://thewoksoflife.com/dumpling-recipe-youll-ever-need/) | 390 px | 8 | 0 | No issue detected by these checks |
| Debug | [Beef and Broccoli](https://thewoksoflife.com/beef-with-broccoli-all-purpose-stir-fry-sauce/) | 1280 px | 7 | 1 | Review flagged |
| Debug | [General Tso’s Chicken](https://thewoksoflife.com/takeout-places-general-tsos-chicken/) | 390 px | 7 | 0 | No issue detected by these checks |
| Debug | [Char Siu (Chinese BBQ Pork)](https://thewoksoflife.com/chinese-bbq-pork-cha-siu/) | 1280 px | 10 | 2 | Review flagged |
| Debug | [Kung Pao Chicken Recipe – Chinese Restaurant Quality](https://thewoksoflife.com/kung-pao-chicken/) | 390 px | 11 | 1 | Review flagged |
| Debug | [Hot and Sour Soup – A Chinese Takeout “Standard”](https://thewoksoflife.com/hot-sour-soup/) | 1280 px | 16 | 2 | Review flagged |
| Debug | [Gyudon (Japanese Beef Rice Bowl)](https://www.justonecookbook.com/gyudon/) | 390 px | 16 | 1 | Defect: Pan-layering heading displayed as an action |
| Debug | [Omurice (Japanese Omelette Rice)](https://www.justonecookbook.com/omurice-japanese-omelette-rice/) | 1280 px | 20 | 0 | Defect: Rice and shaping headings displayed as actions |
| Debug | [Nikujaga (Japanese Meat and Potato Stew)](https://www.justonecookbook.com/nikujaga/) | 390 px | 23 | 0 | Defect: Cook phase heading displayed as an action |
| Debug | [Tonkatsu (Japanese Pork Cutlet)](https://www.justonecookbook.com/tonkatsu/) | 1280 px | 30 | 1 | Defect: Bread/fry phase headings displayed as actions |
| Debug | [Miso Ramen](https://www.justonecookbook.com/homemade-chashu-miso-ramen/) | 390 px | 16 | 1 | Review flagged |
| Debug | [Braided Challah](https://www.kingarthurbaking.com/recipes/braided-challah-recipe) | 1280 px | 10 | 0 | No issue detected by these checks |
| Debug | [Classic Brioche](https://www.kingarthurbaking.com/recipes/classic-brioche-recipe) | 390 px | 10 | 0 | No issue detected by these checks |
| Debug | [Rustic Sourdough Bread](https://www.kingarthurbaking.com/recipes/rustic-sourdough-bread-recipe) | 1280 px | 9 | 0 | No issue detected by these checks |
| Debug | [Easy Cheesecake](https://www.kingarthurbaking.com/recipes/easy-cheesecake-recipe) | 390 px | 8 | 0 | No issue detected by these checks |
| Debug | [Apple Pie](https://www.kingarthurbaking.com/recipes/apple-pie-recipe) | 1280 px | 18 | 1 | Review flagged |
| Debug | [Hot Buttered Soft Pretzels](https://www.kingarthurbaking.com/recipes/hot-buttered-soft-pretzels-recipe) | 390 px | 12 | 0 | No issue detected by these checks |
| Debug | [Lentil Stew Recipe](https://www.budgetbytes.com/vegan-winter-lentil-stew/) | 1280 px | 6 | 0 | No issue detected by these checks |
| Debug | [Smoky White Bean Shakshuka](https://www.budgetbytes.com/smoky-white-bean-shakshuka/) | 390 px | 5 | 0 | No issue detected by these checks |
| Debug | [Easy Baked Ziti](https://www.budgetbytes.com/classic-baked-ziti/) | 1280 px | 9 | 1 | Review flagged |
| Debug | [Louisiana Style Red Beans and Rice with Sausage](https://www.budgetbytes.com/louisiana-red-beans-rice/) | 390 px | 11 | 1 | Review flagged |
| Debug | [Overnight Oats (Base Recipe plus Variations)](https://www.budgetbytes.com/overnight-oats-base-recipe-plus-variations/) | 1280 px | 14 | 2 | Defect: Three flavour variations presented in sequence, not as alternatives |
| Debug | [Slow Cooker Vegetarian Lentil Chili](https://www.budgetbytes.com/slow-cooker-vegetarian-lentil-chili/) | 390 px | 3 | 0 | No issue detected by these checks |
| Debug | [Aubergine curry](https://ottolenghi.co.uk/pages/recipes/aubergine-curry) | 1280 px | 10 | 2 | Review flagged |
| Debug | [Puy lentil and aubergine stew](https://ottolenghi.co.uk/pages/recipes/puy-lentil-aubergine-stew) | 390 px | 3 | 1 | Review flagged |
| Debug | [Salt and Pepper Tofu](https://thewoksoflife.com/salt-and-pepper-tofu/) | 1280 px | 14 | 4 | Defect: Garlic and frying headings displayed as actions |
| Debug | [Vegan Mapo Tofu](https://thewoksoflife.com/vegan-mapo-tofu/) | 390 px | 7 | 0 | No issue detected by these checks |
| Debug | [Sourdough Challah](https://www.kingarthurbaking.com/recipes/sourdough-challah-recipe) | 1280 px | 14 | 1 | Review flagged |
| Debug | [Soft Cinnamon Rolls](https://www.kingarthurbaking.com/recipes/soft-cinnamon-rolls-recipe) | 390 px | 18 | 3 | Review flagged |
| Debug | [Chicken Shawarma (Middle Eastern)](https://www.recipetineats.com/chicken-sharwama-middle-eastern/) | 1280 px | 7 | 0 | No issue detected by these checks |
| Debug | [Soy Marinated Tofu Bowls with Spicy Peanut Sauce](https://www.budgetbytes.com/soy-marinated-tofu-bowls-spicy-peanut-sauce/) | 390 px | 8 | 2 | Review flagged |
| Debug | [Mushroom Risotto](https://www.recipetineats.com/mushroom-risotto/) | 1280 px | 18 | 5 | Defect: Component labels displayed as actions |
| Debug | [Garlic Bread](https://www.recipetineats.com/garlic-bread/) | 390 px | 7 | 1 | Review flagged |
| Debug | [No-Knead Crusty White Bread](https://www.kingarthurbaking.com/recipes/no-knead-crusty-white-bread-recipe) | 1280 px | 14 | 1 | Review flagged |
| Held out | [Tres Leches Cake](https://www.kingarthurbaking.com/recipes/tres-leches-cake-recipe) | 390 px | 14 | 0 | No issue detected by these checks |
| Held out | [Filled Wool Roll Bread](https://www.kingarthurbaking.com/recipes/filled-wool-roll-bread-recipe) | 1280 px | 23 | 3 | Defect: Assembly stays labelled as Filling |
| Held out | [Moussaka (Greek Eggplant Lasagna)](https://www.recipetineats.com/moussaka-greek-eggplant-beef-bake/) | 390 px | 20 | 4 | Defect: Component headings displayed as actions |
| Held out | [Fish Pie](https://www.recipetineats.com/fish-pie/) | 1280 px | 24 | 1 | Defect: Fish, pie and mash headings displayed as actions |
| Held out | [Siu Mai (Just Like the Restaurants!)](https://thewoksoflife.com/siu-mai/) | 390 px | 10 | 1 | Defect: Filling and steaming headings displayed as actions |
| Held out | [Sesame Tofu](https://thewoksoflife.com/sesame-tofu/) | 1280 px | 5 | 1 | Review flagged |
| Held out | [Chawanmushi (Japanese Savory Steamed Egg Custard)](https://www.justonecookbook.com/chawanmushi-savory-steamed-egg-custard/) | 390 px | 16 | 1 | Defect: Custard/steaming headings displayed as actions |
| Held out | [Yakisoba (Japanese Stir-Fried Noodles)](https://www.justonecookbook.com/yakisoba/) | 1280 px | 24 | 1 | Defect: Noodle preparation headings displayed as actions |
| Held out | [Cold Peanut Noodle Salad](https://www.budgetbytes.com/cold-peanut-noodle-salad/) | 390 px | 5 | 0 | No issue detected by these checks |
| Held out | [Japanese Milk Bread Rolls](https://www.kingarthurbaking.com/recipes/japanese-milk-bread-rolls-recipe) | 1280 px | 11 | 1 | Review flagged |
