# Chef Mode: real-recipe stress test

These are the publishers' actual published recipe-card ingredients and methods,
not cleaned-up copies written to fit our rules. Extracted visible card rows
with line breaks, pasted them into **Paste Recipe**, reviewed the filled form,
saved to fresh browser storage, opened **Start cooking** and walked through
every card. WordPress, Shopify and the King Arthur card used different layouts.
Tested on 390 px touch-width and 1280 px desktop Chromium. No publisher
recipe prose is bundled with the app or committed to the repository.

| Source | Stress case | Observed result |
| --- | --- | --- |
| [King Arthur: Perfectly Pillowy Cinnamon Rolls](https://www.kingarthurbaking.com/recipes/perfectly-pillowy-cinnamon-rolls-recipe) | Tangzhong, repeated milk/flour by component, icing, dual measures, footnotes, bake-mode controls, fixed shaping yield | Removed six non-ingredient lines from the imported ingredient list; first card now shows the tangzhong ingredients alone. The guide keeps the source batch when a different yield is requested. |
| [Just One Cookbook: Oyakodon](https://www.justonecookbook.com/oyakodon/) | Shared prep, two genuinely alternative pans, fixed-batch quantities, optional garnish and storage | Previously 31 cards and both methods in sequence. Now choose one of two routes: 18 medium-pan cards or 17 small-pan cards, both retaining prep and serving. Storage is available after finishing. |
| [The Woks of Life: Mapo Tofu](https://thewoksoflife.com/ma-po-tofu-real-deal/) | Conditional homemade chilli oil, wok timings, method-first split paste | Retained all six cooking/serving cards even when the ingredients were pasted separately, second. The guide does not guess through the chilli-oil alternatives. |
| [RecipeTin Eats: Lasagna](https://www.recipetineats.com/lasagna/) | Separate ragu and cheese sauce, alternatives, layering, amounts reserved for assembly | Separated three headings from ingredients and showed actual method stages instead of heading-only cards. The ragu sugar explicitly excluded from a step does not show up as prep for that step. |
| [Ottolenghi: Pickled Aubergine Salad](https://ottolenghi.co.uk/pages/recipes/pickled-aubergine-salad-sumac-almonds) | Table-shaped ingredients, no yield in the copied card, millilitre split for roasting and dressing | Entered four as the test yield (not inferred), opened at eight, and verified 120 ml and 90 ml respectively. |
| [Ottolenghi: Roasted Aubergine with Curried Yoghurt](https://ottolenghi.co.uk/pages/recipes/roasted-aubergine-curried-yoghurt) | Millilitres for roasting, tablespoons for frying; sauce/curry powder allocations | Unconverted spoon measurement stays in the source wording and is flagged on the scaled cooking card. No assumed conversion or replacement. |

## What counts as a pass

- The paste must retain each real action and must not turn section labels or
  footnotes into products. A missed final garnish counts as a defect.
- A cook should never be sent down both mutually exclusive methods, even when
  they choose a different serving count in the recipe view.
- Timers follow source ranges and don't offer a countdown merely because an
  instruction is scheduled before a later action. Temperature and doneness
  wording aren't changed.
- Changing servings either uses proven ingredient amounts or visibly keeps
  the source batch/unconverted measurement; the UI must not imply they scaled.
- Unresolved component references and conditional alternatives remain readable
  in the original text. A browser pass does not mean the recipe was physically
  cooked, or that every imported sentence is fully understood.

The focused tests use independently written examples of these failures and
add negative cases for sequential pans, stale ingredient grouping, and legitimate
rest-before-serving timers. The previous cold-start browser suite was also
rerun unchanged. Before production, test with a first-time cook on real
hardware and note every moment they need to look up an ingredient, amount or pan.
