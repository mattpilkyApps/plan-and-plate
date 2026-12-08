import test from 'node:test'
import assert from 'node:assert/strict'
import { parsePastedRecipe } from '../src/utils/recipeImport.js'
import { parseIngredients } from '../src/utils/ingredientParser.js'

const identities = (recipe) => parseIngredients(recipe.ingredients).map(({ name, quantity, unit }) => [name.toLowerCase(), quantity, unit])

test('wrapped pasta, herb forms, and timed prep are one ingredient each', () => {
  const recipe = parsePastedRecipe('Mushroom bake\nServes 4\nIngredients\n• 250g pack fresh lasagne\n\nsheets\n• olive oil\n\nfor greasing\n• 25g dried mushrooms\n\nsoaked for 10 mins in hot water, then drained\n• 1 thyme\n\nsprig, leaves picked and chopped\nMethod\nBake for 30 minutes.')
  assert.deepEqual(identities(recipe), [
    ['fresh lasagne sheets', '250', 'g'], ['olive oil', '', ''],
    ['dried mushrooms', '25', 'g'], ['thyme', '1', 'sprig'],
  ])
  assert.match(recipe.ingredients, /soaked for 10 mins/)
})

test('wrapped weight and pack equivalents retain the metric amount and clean product', () => {
  const recipe = parsePastedRecipe('Pastry parcels\nServes 4\nIngredients\n• a good piece of squash\n\n(preferably crown prince) of around 1kg/2lb 4oz\n• 500g/1lb 2oz pack puff pastry\n\nthawed if frozen\n• a little flour\n\nfor dusting\n• 250g mushrooms\n\ninclude some wild ones if you like\nMethod\nBake for 25 minutes.')
  assert.deepEqual(identities(recipe), [
    ['piece of squash', '1', 'kg'], ['puff pastry', '500', 'g'],
    ['a little flour', '', ''], ['mushrooms', '250', 'g'],
  ])
  assert.match(recipe.ingredients, /preferably crown prince/)
})

test('equipment is not treated as food and parenthetical preparation stays by its ingredient', () => {
  const recipe = parsePastedRecipe('Pasta rolls\nServes 4\nIngredients\n• 50g parmesan\n(or vegetarian alternative), grated\n• 250g pasta dough\n(see tip below)\n### You will need\n• a pasta machine\nMethod\nBoil for 15 minutes.')
  assert.deepEqual(identities(recipe), [['parmesan', '50', 'g'], ['pasta dough', '250', 'g']])
  assert.match(recipe.ingredients, /vegetarian alternative/)
})

test('protected-preview demos retain their staged steps and scale in Shopping', async () => {
  const { complexPreviewRecipes } = await import('../src/data/complexPreviewRecipes.js')
  const { guideSteps } = await import('../src/domain/cooking/recipeGuide.js')
  const { generateShoppingGroups } = await import('../src/utils/shoppingList.js')
  for (const [index, recipe] of complexPreviewRecipes.entries()) {
    const steps = guideSteps(recipe)
    assert.equal(steps.length, index === 0 ? 10 : 9)
    assert.ok(new Set(steps.map((step) => step.stage)).size >= 3)
    assert.ok(steps.some((step) => step.timers.length > 1))
    const [name, quantity] = index === 0 ? ['aubergines', '4'] : index === 1 ? ['butternut squash', '1200 g'] : ['fresh lasagne sheets', '600 g']
    const meals = [{ id: 'meal', recipeId: recipe.id, plannedServings: recipe.servings * 2 }]
    const items = generateShoppingGroups(meals, [recipe], []).flatMap((group) => group.items)
    assert.equal(items.find((item) => item.name.toLowerCase() === name)?.quantity, quantity)
  }
})
