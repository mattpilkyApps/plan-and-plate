import assert from 'node:assert/strict'
import test from 'node:test'
import { buildDemoRecipes } from '../src/data/demoRecipeCatalog.js'
import { recipes as defaultRecipes } from '../src/data/sampleData.js'
import { cookFlow } from '../src/domain/cooking/cookFlow.js'
import { recipeVariants } from '../src/domain/cooking/recipeVariants.js'
import { getVisibleRecipes } from '../src/utils/recipeKeys.js'
import { generateShoppingGroups } from '../src/utils/shoppingList.js'

const demoRecipes = buildDemoRecipes()

test('demo catalogue has ten unique linked recipes and is not the default catalogue', () => {
  assert.equal(demoRecipes.length, 10)
  assert.equal(new Set(demoRecipes.map(({ id }) => id)).size, 10)
  assert.ok(demoRecipes.every(({ id, sourceUrl }) => id.startsWith('chef-demo-') && new URL(sourceUrl).protocol === 'https:'))
  assert.ok(defaultRecipes.some(({ name }) => name === 'Spaghetti Bolognese'))
  assert.ok(defaultRecipes.every(({ id }) => !id?.startsWith('chef-demo-')))
  const own = { id: 'mine', name: 'My saved recipe' }
  assert.deepEqual(getVisibleRecipes([own], demoRecipes, []), [own, ...demoRecipes])
})

test('all preview cards have usable steps and ingredients that reach shopping at their stated yield', () => {
  for (const recipe of demoRecipes) {
    const flow = cookFlow(recipe, recipe.servings)
    assert.ok(flow.steps.length >= 2, recipe.name)
    assert.equal(recipe.parsedIngredients.length, recipe.ingredients.split('\n').length, recipe.name)
    const groups = generateShoppingGroups([{ id: 'meal', recipeId: recipe.id, plannedServings: recipe.servings }], demoRecipes, [])
    assert.ok(groups.flatMap(({ items }) => items).length >= 5, recipe.name)
  }
})

test('preview salmon has separate oven and fryer timers', () => {
  const recipe = demoRecipes.find(({ id }) => id === 'chef-demo-salmon')
  const oven = cookFlow(recipe, 2, 'Oven')
  const air = cookFlow(recipe, 4, 'Air fryer')
  assert.deepEqual(oven.choices, ['Oven', 'Air fryer'])
  assert.deepEqual(oven.steps.flatMap(({ timers }) => timers.map(({ seconds }) => seconds)), [720, 120])
  assert.deepEqual(air.steps.flatMap(({ timers }) => timers.map(({ seconds }) => seconds)), [240, 480, 120])
  assert.equal(air.guidedServings, 4)
  assert.ok(air.steps.every(({ instruction }) => !/oven|lined tray/i.test(instruction)))
})

test('preview oats keep the chosen flavour through to shopping', () => {
  const recipe = demoRecipes.find(({ id }) => id === 'chef-demo-oats')
  assert.equal(recipeVariants(recipe)?.labels.length, 4)
  const flow = cookFlow(recipe, 2, 'Banana and Walnut')
  assert.ok(flow.steps.at(-1).instruction.includes('walnuts'))
  const groups = generateShoppingGroups([{ id: 'meal', recipeId: recipe.id, recipeVariant: 'Banana and Walnut', plannedServings: 2 }], demoRecipes, [])
  const list = groups.flatMap(({ items }) => items)
  assert.ok(list.some(({ name, quantity }) => /walnuts/i.test(name) && quantity === '2 tbsp'))
  assert.ok(!list.some(({ name }) => /peanut|raspberr/i.test(name)))
})
