# Guided Chef Mode preview

The main app on this preview branch adds **Start cooking** to saved recipes and **Cook this meal** to planned meals. Open it from Planner to use that meal's serving count. Shopping and the ingredient drawer use the same original recipe quantities and serving count; the saved method is displayed in order and is not rewritten or rescaled.

Timer buttons appear only for steps with a single supported explicit duration. A time range suggests checking at its lower end. Timer expiry never advances the recipe or marks food cooked. Multiple step timers and progress persist in this browser, and elapsed wall-clock time is applied when returning to Chef Mode. No background alarms or notification delivery are promised. The optional screen wake lock depends on the browser. This is a guided cooking preview, not the Lab's adaptive scheduler.

## Verification on 8 December 2026

- Desktop Chromium and 390px touch/mobile Chromium: actual clipboard paste, save recipe, add it to the Planner for eight, check doubled amounts in Shopping, open Chef Mode from the planned meal, check scaled ingredients, start two timers, reload, simulate elapsed time, finish and restart. No browser errors or horizontal overflow in those runs.
- Run `npm test`, `npm run lint`, `npm run build` and `npm run build:lab` before progressing the preview.
- Physical Android: paste a recipe with an explicit duration, choose **Start cooking**, start the timer, lock the screen briefly, then reopen and check the elapsed time. No background alarm is expected. Test data belongs to the preview browser origin, not the live app.

Keep this branch out of the production deployment until the phone check and review are complete.
