# Chef Mode and import polish · 8 December 2026

This branch is a protected preview, not a production release.

- Chef Mode keeps the saved method in order and retains explicit stage labels and wrapped instructions. Long method paragraphs get visual breaks; the wording stays intact. The current step and a large Next action are the default view.
- Multiple timings in one step can run independently. Ranges start at their earlier check time; hours plus minutes can form one duration. Per-weight and per-batch cooking times are not guessed. An optional manual timer handles timings that need judgement. Timers from other steps remain visible in a compact summary with a countdown or a check count. Nothing starts or advances automatically. Timers use saved wall-clock targets; no alarm is promised while the screen is locked.
- Imported serving ranges no longer silently become one portion when saved. Confirm the original count before saving; successful saves open the recipe itself, ready to plan or cook.

Publisher-card samples were checked in a scratch fixture only: [Classic Italian lasagne](https://www.bbcgoodfood.com/recipes/classic-italian-lasagne) (9 steps), [Waitrose roast chicken](https://www.waitrose.com/ecom/recipe/the-best-roast-chicken) (9), and [Lasagne jackets](https://www.bbcgoodfood.com/recipes/lasagne-jackets) (6). These were checks on extraction and timed cues, not tests in a kitchen. The repeatable suite uses short original fixtures. Tablet/desktop and 320px and 390px touch-width browser QA covered clipboard paste, serving confirmation, direct recipe opening, scaling to eight in Shopping, Chef Mode, independent timers, reload/elapsed time, a manual timer, and restart. Real Android and Safari behaviour should be verified before merging.

Next: test real multi-dish cooking before considering more automation. Keep recipe instructions faithful and avoid putting the experimental Lab scheduler in front of the user just to show more features.
