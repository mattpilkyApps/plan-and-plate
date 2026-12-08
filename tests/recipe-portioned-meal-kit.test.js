import test from 'node:test'
import assert from 'node:assert/strict'
import { parsePastedRecipe } from '../src/utils/recipeImport.js'
import { cookFlow } from '../src/domain/cooking/cookFlow.js'
import { generateShoppingGroups } from '../src/utils/shoppingList.js'

const kit = `Festive Roast Dinner
284 reviews
A roast dinner without a fuss.
45 mins
British
GET 50% OFF YOUR FIRST BOX
Ingredients for 2 people
Cooking for 3? 1 and a half for each ingredient
Cooking for 4? Double each ingredient
200g parsnips
4 white potatoes
1 bag of pine nuts (20g) †
You’ll also need
butter, flour, olive oil, pepper, salt, vegetable oil (or dietary alternatives)
Cooking instructions
Instructions for 2 [for 3] [for 4] portion recipe
1.
Peel the potatoes and boil for 10–15 mins until fork-tender.

Tip: Chunkier parsnip ends won't scorch as easily.

Drain the potatoes and transfer them to a tray.

2.
Roast the parsnips and potatoes. Add 3 tbsp [6 tbsp] vegetable oil before roasting for 25 mins.

3.
Once the potatoes and parsnips have had 25 mins, take the tray out of the oven.

Melt 15g [30g] butter in a frying pan and stir in 2 tsp [4 tsp] flour. Toast the pine nuts and serve with the roast vegetables.

Enjoy!

Nutritional information
Allergens
More recipes like this...
Cook a Bowl of Tinned Soup`

test('meal-kit paste reads explicit original portions, saves pantry rows and carries on after an inline tip', () => {
  const result = parsePastedRecipe(kit, { includeDiagnostics: true })
  assert.equal(result.name, 'Festive Roast Dinner')
  assert.equal(result.servings, '2')
  assert.equal(result.totalTime, '45 mins')
  assert.deepEqual(result.ingredients.split('\n'), [
    '200g parsnips', '4 white potatoes', '1 bag of pine nuts (20g)',
    'butter', 'flour', 'olive oil', 'pepper', 'salt', 'vegetable oil',
  ])
  assert.match(result.method, /Drain the potatoes/)
  assert.match(result.method, /Toast the pine nuts and serve/)
  assert.doesNotMatch(result.method, /Tip:|Nutritional|Tinned Soup/)
  assert.match(result.notes, /Chunkier parsnip ends/)
})

test('portion copy shows the explicit base amounts and warns without guessing for another serving size', () => {
  const recipe = parsePastedRecipe(kit)
  const base = cookFlow(recipe, 2)
  const larger = cookFlow(recipe, 4)
  assert.ok(base.steps.every((step) => !/Instructions for 2|^Enjoy!$/.test(step.instruction)))
  const oil = base.steps.find((step) => step.instruction.includes('vegetable oil'))
  assert.match(oil.instruction, /3 tbsp vegetable oil/)
  assert.match(oil.originalText, /\[6 tbsp\]/)
  const review = larger.steps.filter((step) => step.checkPortion)
  assert.equal(review.length, 2)
  assert.ok(review.every((step) => step.measures.length === 0))
  assert.match(review[0].instruction, /3 tbsp \[6 tbsp\]/)
  assert.deepEqual(base.steps.flatMap(({ timers }) => timers.map(({ seconds }) => seconds)), [600, 1500])
})

test('planner scales measured kit ingredients without inventing pantry amounts and keeps each extra separate', () => {
  const recipe = { ...parsePastedRecipe(kit), id: 'meal-kit' }
  const groups = generateShoppingGroups([{ id: 'meal', recipeId: recipe.id, plannedServings: 4 }], [recipe], [])
  const rows = groups.flatMap((group) => group.items)
  assert.equal(rows.length, 9)
  assert.equal(groups.find(({ name }) => name === 'Fresh Produce').items.find(({ name }) => name === 'parsnips').quantity, '400 g')
  assert.equal(rows.find(({ name }) => name === 'white potatoes').quantity, '8')
  assert.equal(rows.find(({ name }) => name === 'flour').quantity, '')
  assert.equal(rows.find(({ name }) => name === 'vegetable oil').quantity, '')
})

test('a terminal tip cannot pull a numbered related recipe through nutrition or promotion', () => {
  const text = 'Ingredients for 2 people\n200g potatoes\nMethod\n1.\nBoil the potatoes.\nTip: Drain them well.\nNutrition\n2.\nFry some rice.'
  const result = parsePastedRecipe(text)
  assert.equal(result.method, 'Boil the potatoes.')
  assert.equal(result.notes, 'Tip: Drain them well.')
})
