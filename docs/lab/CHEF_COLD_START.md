# Chef Mode cold-start preview

## The bar

From a cold kitchen, each card should tell the cook what to do, what to get out
and which ingredients/amounts are needed now. They shouldn't have to remember
an earlier card to identify the slices, nor confuse the amount for this action
with the recipe total. Keep the original wording one tap away whenever a card
changes. A recipe that doesn't supply enough information must not produce an
invented measurement, ingredient, cut, oven setting, timer or doneness cue.

## This pass

- Lasagne is the authored reference, with 13 cards for roasting, filling, sauce
  and assembly. It includes equipment/prep cues, nine-serving quantities, named
  intermediate ingredients and the original range, timer and doneness cues.
  Source recipe changes invalidate this authored guide rather than applying a
  stale copy. Recipe and Shopping records are not modified.
- Every saved recipe with a usable method can still open Chef Mode. Imported
  guides show confirmed portions and separately label visible recipe totals for
  ingredients named in a step. A narrowly supported adjacent reference, such as
  “the slices” after slicing one unmistakable ingredient, is named explicitly.
  Unclear portions and supported-but-ambiguous references are flagged early.
  More complex pronouns and sub-recipes are not silently rewritten.
- Precise totals scale from the original serving count. Measured tins remain
  counts of the stated pack size. Approximate quantities, alternatives and
  unsupported formats retain their original labels where needed.
- No runtime AI/API call. The rules are suitable for source-backed arithmetic
  and known cases; they don't guarantee a fully rewritten guide for arbitrary
  source wording.

## How to test without manually cooking thousands

1. Use representative recipe families and failure modes, not just recipe
   count. Rerun the import corpus at four serving settings. Assert immutable
   source instructions, timers, stage/step identity and persisted recipe data.
2. Independently check the meaning on difficult cases: duplicate oils,
   separately warmed vs. reduced milk, fractions, packages and competing
   antecedents. Use the gold guide's full card-by-card check as the UI baseline.
3. Exercise the actual clipboard-to-cook journey at mobile and desktop widths.
   The retestable browser suite covers traybake, wok noodles, baking, soup,
   cold salad and custard, plus lasagne through Planner, Shopping and timer
   persistence. Run the optional smoke check against a local preview:

   ```sh
   npm run build
   npm run preview -- --host 127.0.0.1 --port 4192
   # In another terminal with Python Playwright and Chromium available:
   python scripts/qa-chef-flow.py
   ```

   Set `CHROMIUM_EXECUTABLE` if using a specific Chromium binary.
4. Before general release, run cold-kitchen human trials on real phones so
   task completion, backtracking and physical prep are observed. The browser
   suite tests the interface, not someone actually cooking it.

## Gate for an AI trial

Compare the rules baseline against structured draft cards on a held-out set,
scoring missing prep, ambiguous references, unnecessary taps and altered
facts separately. False ingredients, quantities, timings or doneness cues
are blockers, not tradeoffs against nicer text. Any future AI-assisted draft
must cite original steps and ingredient entries, pass the same checks and
fall back to the original where the evidence is missing. It should never
generate instructions live while someone is cooking.
