# Chef Mode: ten demo recipes

The `lab/chef-demo-recipes` Preview build replaces the built-in examples only.
Saved recipes, deletes, favourites, and meal plans are still browser-local.
Production and other preview branches keep their existing recipe catalogues.
The private preview uses its own origin; don't migrate or clear user data.

Each entry is an adaptation of a case tested in the previous audit, with
new directions and a link to its original source on Recipe Detail. The sample
week uses linked dinners from the demo catalogue, not the previous meals.

| Demo | Try this |
| --- | --- |
| Chilli salmon & teriyaki noodles | Choose Oven or Air fryer and compare timers |
| Overnight oats, three ways | Pick a flavour, plan two servings, then open Shopping |
| Shepherd’s pie | Go from filling to mash to assembly |
| Beef & broccoli stir-fry | Find divided amounts and the prepared sauce |
| Smoky white bean shakshuka | Follow the one-pan sauce and egg steps |
| Winter lentil & potato stew | Change the batch size |
| Sausage & ricotta pasta bake | Assemble two layers and check the bake timer |
| Crispy sesame tofu | Switch from the coating to the glaze |
| Cold peanut & lime noodle salad | Make the dressing, then build the salad |
| Baked vanilla cheesecake | Try the crust, filling, baking and chilling stages |

Local build: `PLAN_PLATE_TEST_CATALOG=1 npm run build`. Serve it using
`npm run preview -- --port 4192`, then use `python scripts/qa-demo-catalog.py`
with Playwright Chromium. `CHEF_DEFAULT_URL` optionally points at a second
local build to verify the production catalogue stays unchanged. No physical
cooking was carried out as part of this browser check.
