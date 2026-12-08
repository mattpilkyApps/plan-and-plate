# Clipboard QA and product direction

## 8 December 2026: Lab QA

Use this branch for preview and testing only. The live application's main branch and deployment were not changed.

Published recipe-card text from Good Food, Waitrose, Tesco, Love & Lemons, and Cookie and Kate was tested outside the repository, in one paste and as separate Ingredients/Method fragments in both orders. Web-extracted text is not a substitute for the exact clipboard from Android or Safari. Only original minimal regression fixtures are committed.

The first fixes are:

- Preserve mixed adult/child serving labels as evidence, and ask for a confirmed numeric yield instead of silently scaling from the first number.
- Read fractional measured packages as the quantity actually used, retain the source package size, and keep package text out of the product name.
- Keep extra-virgin in an oil's name; a soft hyphen or a serving note must not turn the entire line into the name.
- Attach a standalone optional marker to its ingredient.
- Recognise a retail tab or shopping/nutrition panel between real sections without letting a second recipe's method leak into the first one.
- Restore the stand-alone Lab's local Vite entry.

Repeat the automatic checks with `npm test`, `npm run lab:report`, `npm run parser:report`, `npm run lint`, `npm run build` and `npm run build:lab`. Smoke-test the built Lab in desktop and mobile-width browsers with actual paste events: paste, review, approve, scale the basket, reload, then compile Chef Mode and start a timer. Verify physical phone clipboard, PWA storage and background timing separately. The original owner coconut curry paste is not available in this checkout.

## Product direction to test

- [Paprika](https://www.paprikaapp.com/) is a useful benchmark for recipe capture and clear transitions from a recipe to planning or shopping.
- [Samsung Food](https://support.samsungfood.com/hc/en-us/articles/35369657798548-Getting-Started-with-Meal-Planner) is a benchmark for a shared weekly plan and shopping list organised by aisle.
- [Sorted Sidekick](https://help.sortedfood.com/hc/en-gb/articles/4638394094482-What-do-I-get-from-Sidekick) packages three meals around shared ingredients. Its useful lesson is to make the benefit of planning visible, not to copy its layout or bundle design.

The hypothesis for Plan & Plate: busy UK households want to take the recipes they already like and get a trustworthy list without retyping them. Prioritise a single obvious next action per mobile screen and track the taps, errors and manual corrections from paste to a planned meal and a checked-off list. Use the quieter existing visual identity rather than adding more top-level navigation. Keep heavy diagnostics in the Lab. A competitor comparison indicates what is familiar, not buyer demand. Later, test accurately comparing a full UK weekly basket including household goods at one supermarket at a time.

Next integration check: run the existing production-style flow (recipe save, add to the week, then Shopping), and separately verify the Lab Chef Mode flow. Only integrate shared engines into production behind a reviewed change. Review label cleanup and alternative/optional ingredient scope against more real copies before broadening import rules.
