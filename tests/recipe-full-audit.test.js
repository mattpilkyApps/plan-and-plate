import test from 'node:test'
import assert from 'node:assert/strict'
import { parsePastedRecipe } from '../src/utils/recipeImport.js'
import { parseIngredients } from '../src/utils/ingredientParser.js'
import { generateShoppingGroups, getIngredientCategory } from '../src/utils/shoppingList.js'
import { guideSteps } from '../src/domain/cooking/recipeGuide.js'

test('attribution before genuine ingredients does not end a recipe; optional items keep their own row', () => {
  const raw = '# Tray dinner\nServes 4\nNutrition per serving\nEnergy\nRecipe From\nBook title\nIngredients\n700g potatoes, scrubbed\n1 handful green beans, tops trimmed\noptional: a large handful of yellow French beans, tops trimmed\n2 x 150g fish fillets, pin-boned\nMethod\n1. Roast the potatoes.\n2. Cook the fish.'
  const recipe = parsePastedRecipe(raw)
  const ingredients = parseIngredients(recipe.ingredients)
  assert.deepEqual(ingredients.map(({name}) => name), ['potatoes', 'green beans', 'yellow French beans', 'fish fillets'])
  assert.equal(guideSteps(recipe).length, 2)
  const basket = generateShoppingGroups([{ id: 'm', recipeId: 'r', plannedServings: 8 }], [{ ...recipe, id: 'r' }], []).flatMap((g) => g.items)
  assert.deepEqual(basket.map(({ name, quantity, optional }) => [name, quantity, optional]), [
    ['green beans', '2 handfuls', ''], ['potatoes', '1400 g', ''], ['yellow French beans', '2 handfuls', 'all'], ['fish fillets', '600 g', ''],
  ])
})

test('headerless ingredient bullets are not mistaken for method; serving roles need confirmation', () => {
  const raw = '### Lime bean salad\nServings: 4 as a main, 8–10 as a snack\n* 2 15-ounce cans black beans, drained\n* Paprika or a spice blend\n* 1/4 large or half a medium white onion\n* Juice of 1 to 2 limes\n\nCombine the ingredients in a bowl and mix.\nNote: Keep chilled until ready to serve.'
  const recipe = parsePastedRecipe(raw)
  assert.equal(recipe.name, 'Lime bean salad')
  assert.equal(recipe.servings, '')
  const items = parseIngredients(recipe.ingredients)
  assert.deepEqual(items.map(({name, quantity, unit}) => [name, quantity, unit]), [
    ['black beans', '2', 'cans'], ['Paprika', '', ''], ['white onion', '', ''], ['limes', '1-2', ''],
  ])
  assert.equal(guideSteps(recipe).length, 1)
  assert.match(recipe.notes, /Keep chilled/)
})

test('US metric equivalents on the end of an ingredient survive print captions', () => {
  const raw = '# Breakfast batter\nServes 4\nIngredients\n1 cup flour (5 ounces; 140 g)\n1 cup milk (8 fluid ounces; 230 ml)\nDirections\n1. Mix in a bowl.\nImage: Mixing the batter in a bowl\nTest Kitchen / J. Cook\n2. Fry for 30 seconds.\nBatter can also be made ahead and stored overnight.'
  const recipe = parsePastedRecipe(raw)
  assert.deepEqual(parseIngredients(recipe.ingredients).map(({name, quantity, unit}) => [name, quantity, unit]), [['flour','140','g'],['milk','230','ml']])
  assert.equal(guideSteps(recipe).length, 2)
})

test('new produce aliases do not override tinned and frozen evidence', () => {
  for (const name of ['fresh cilantro', 'green beans', 'runner beans', 'radishes', 'firm-ripe avocados', 'bell peppers, a mix of colors', 'podded peas']) assert.equal(getIngredientCategory(name), 'Fresh Produce')
  assert.notEqual(getIngredientCategory('green beans', 'g', '1 tin green beans'), 'Fresh Produce')
  assert.equal(getIngredientCategory('frozen green beans'), 'Frozen')
})
