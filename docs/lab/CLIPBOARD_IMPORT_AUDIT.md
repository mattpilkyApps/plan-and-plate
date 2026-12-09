# Real clipboard audit: 8 December 2026

**Release result: not ready.** We tried six complete-page copies, ten two-part
copies in both orders, three repeated method pastes, and three separate Fill form
actions. None of the 22 runs met the strict end-to-end bar. Nine saved without
manual editing and eight reached the end of Cook and passed through Shopping.
All eight had a confirmed content defect, despite completing the flow.

The app was frozen at `369cbdf52737da70c6f35c919366117704eb5edc`, the Gousto fix
preview. These are different recipes from the previous 50. No app behaviour
changed during this audit.

## Cases

| Source | Whole page | Separate selection |
| --- | --- | --- |
| [Good Food chicken, leek & mushroom pie](https://www.bbcgoodfood.com/recipes/chicken-leek-mushroom-pie) | Title and method retained. Correctly did not guess an original serving number from the visible 6–8 range; an orphan preparation word was an extra ingredient. | Same finding both ways, with repeated method and separate Fill actions. |
| [King Arthur lemon squares](https://www.kingarthurbaking.com/recipes/lemon-squares-recipe) | Paste rejected, no ingredients or method found. | Both orders, repeat and separate Fill reached Cook. All four put the ingredient weight-chart link in Shopping and misparsed the compound sugar quantity. |
| [The Woks of Life scallion pancakes](https://thewoksoflife.com/scallion-pancakes/) | Publisher name as title, navigation entries as ingredients, no method. | Recovered all six method rows, but still no ingredient list. The ingredient-only first Fill was rejected. |
| [RecipeTin Eats schnitzel](https://www.recipetineats.com/schnitzel/) | Saved with publisher name as title rather than the dish. | Both orders saved and cooked, but lost the serving instruction and added all four alternative proteins plus headings to Shopping. |
| [Just One Cookbook japchae](https://www.justonecookbook.com/japchae/) | Paste rejected, no ingredients or method found. | No matching ordered headings for a comparable split; not scored. |
| [Minimalist Baker red lentil chilli](https://minimalistbaker.com/1-pot-red-lentil-chili/) | Paste rejected, no ingredients or method found. | Both orders saved with missing lentils, beans and tomatoes. Ingredients first also picked three ingredient lines instead of the actual cooking method. The app did report that copied sections disagreed, but allowed saving. |

Source exclusions: Waitrose (503), Budget Bytes (403), Simply Recipes (402),
Tesco (403), one extra Good Food URL (404), and one Ottolenghi page without a
usable reference card. No alternate sites or paywalls were bypassed.

## What counts as passing

- Title and original yield correct; ranges are not collapsed to an invented
  single value. A correctly unresolved field is not silent corruption, but
  neither is it an automatic pass.
- Compare against independently extracted publisher-card rows for missing
  ingredients, methods, timings and temperatures. Review suspected omissions
  and extra text by hand; checking that the app saved is not enough.
- Verify that preserved ingredients reach Shopping and that the recipe
  reaches the end of Chef Mode. Headings, page debris and all members of a
  mutually exclusive choice cannot be counted as legitimate groceries.

## Clipboard method and limits

The browser copied fetched publisher HTML with external assets blocked.
Chromium produced both MIME forms with its real selection and copy command,
then pasted them into a separate 390px Chromium app context with the real paste
event. The six full selections had image references in the rich clipboard
(up to 114 on one page), visible navigation and blank lines; the Good Food
page had six explicit ad markers. This does not test the advertiser content
that JavaScript might load, physical Android selection menus, or image-only
recipe OCR. Recipe sections were selected out of the rendered pages, not
reassembled from the clean reference data. No source clipboard text or copied
images are included in Git.

## Next engineering order

1. Fix how the importer chooses and verifies a recipe boundary before it can
   promote uncertain input into the saved form. For two pastes, keep their
   roles independent unless a section is convincingly both. Make missing
   sections and conflicts show up as actionable review, not normal success.
2. Remove site controls and detached prep lines from ingredients and
   represent mutually exclusive options as choices before generating a
   basket. Keep unknown amounts and serving ranges explicitly unresolved.
3. Lock these failure modes into fixtures, then use untouched real clipboard
   captures from different sites as the next holdout.

## Rerun

Use Python with lxml and Playwright Chromium and build/serve the app locally.
With the build serving on port 4267:

```sh
python scripts/capture-clipboard-recipes.py
python scripts/audit-clipboard-recipes.py
```

Set `CHROMIUM_EXECUTABLE` for a custom browser executable and
`CHEF_PREVIEW_URL` for another port. The local clipboard captures should stay
out of version control. Public pages can change, so use the same saved capture
when comparing a fix with the baseline.
