import test from 'node:test'
import assert from 'node:assert/strict'
import { cookFlow } from '../src/domain/cooking/cookFlow.js'
import { guideIdentity, guideSteps, stepTimers } from '../src/domain/cooking/recipeGuide.js'
import { assembleRecipeFragments, fillRecipeFromImport } from '../src/utils/recipeImportSession.js'

function imported(parts) {
  const parsed = assembleRecipeFragments(parts, { includeDiagnostics: true })
  return fillRecipeFromImport({}, parsed, { text: parts.join('\n'), spans: [] })
}

// Independently written reproductions of structures found in real source QA.
test('unmarked baking component headings and footnote pointers are not ingredients', () => {
  const ingredientTab = [
    'Morning Buns QA', 'Yield: 8 rolls', 'Ingredients', 'Tangzhong*',
    '1/2 cup (110g) milk', '3 tablespoons (24g) bread flour', '*See "tips," below.',
    'Dough', '3/4 cup (170g) milk', '2 cups (250g) bread flour',
    'Filling', '2 tbsp softened butter', '1 tbsp brown sugar',
    'Icing', '3 tbsp sugar',
  ].join('\n')
  const methodTab = [
    'Method', 'To make the tangzhong: Combine both ingredients in a saucepan.',
    'Stir until thickened for 2 minutes.',
    'To make the dough: Mix the milk and flour together.',
  ].join('\n\n')
  for (const parts of [[ingredientTab, methodTab], [methodTab, ingredientTab]]) {
    const parsed = imported(parts)
    assert.equal(parsed.servings, undefined)
    assert.equal(parsed.originalYield, '8 rolls')
    // The cook explicitly counts each roll as one portion in the form.
    const recipe = { ...parsed, servings: 8 }
    assert.deepEqual(recipe.chefIngredientGroups.sections.map(({ startIndex }) => startIndex), [0, 2, 4, 6])
    assert.equal(recipe.ingredients.split('\n').length, 7)
    assert.match(recipe.notes, /See "tips," below/)
    const { steps } = cookFlow(recipe, 16)
    assert.equal(steps[0].instruction, 'Combine both ingredients in a saucepan.')
    assert.match(steps[0].text, /^To make the tangzhong:/)
    assert.deepEqual(steps[0].prep, ['220 g milk', '48 g bread flour'])
    assert.deepEqual(steps[1].prep, [])
    assert.deepEqual(steps[2].prep, ['340 g milk', '500 g bread flour'])
    assert.equal(steps[1].timers[0].seconds, 120)
    assert.deepEqual(cookFlow({ ...recipe, ingredients: recipe.ingredients + '\n1 egg' }, 8).steps[0].prep, [])
  }
})

test('same recipe offers two stated pan methods without cooking the second path', () => {
  const recipe = imported([[
    'Two-Pan Egg Rice', 'Serves 2', 'Ingredients', '2 eggs', '2 tsp sugar', '300g rice', 'Instructions',
    'Before You Start', 'Gather the ingredients. This recipe includes two cooking methods.',
    'To Prepare the Seasonings', 'Combine the sugar and seasonings.',
    'To Cook in a Medium Frying Pan (2 Servings)', 'Cook the eggs for 3 minutes, until set.',
    'To Cook in a Small Frying Pan (1 Serving at a Time)', 'Cook each batch of eggs for 2 minutes, until set.',
    'To Serve', 'Serve the eggs over rice.', 'To Store', 'Store leftovers in the fridge.',
  ].join('\n\n')])
  const menu = cookFlow(recipe, 4)
  assert.equal(menu.choices.length, 2)
  assert.equal(menu.guidedServings, 2)
  assert.equal(menu.batchLimited, true)
  const [first, second] = menu.choices.map((choice) => cookFlow(recipe, 4, choice))
  for (const [flow, excludedStage] of [[first, second.selected], [second, first.selected]]) {
    assert.ok(flow.steps.some(({ stage }) => stage === flow.selected))
    assert.ok(!flow.steps.some(({ stage }) => stage === excludedStage))
    assert.equal(flow.steps.at(-1).stage, 'To Serve')
    assert.deepEqual(flow.storage, ['Store leftovers in the fridge.'])
  }
  assert.notEqual(guideIdentity('egg-rice', first.steps, 2), guideIdentity('egg-rice', second.steps, 2))
})

test('sequential pan stages are not mistaken for alternative methods', () => {
  const recipe = {
    servings: 2, ingredients: '200g potatoes',
    method: 'To cook in a saucepan\nBoil the potatoes for 15 minutes.\nTo cook in a frying pan\nFry the drained potatoes until crisp.',
  }
  const flow = cookFlow(recipe, 4)
  assert.deepEqual(flow.choices, [])
  assert.equal(flow.guidedServings, 4)
  assert.equal(flow.steps.length, 2)
})

test('a specified yield-shaping count does not resize dough and leave the original pan or count', () => {
  const recipe = { servings: 8, ingredients: '400g flour', method: 'Mix the flour.\nScore the dough into eight equal pieces.\nBake for 15 minutes.' }
  const flow = cookFlow(recipe, 16)
  assert.equal(flow.guidedServings, 8)
  assert.equal(flow.batchLimited, true)
  assert.match(flow.steps[1].instruction, /eight equal pieces/)
  assert.equal(flow.steps[2].timers[0].seconds, 900)
  assert.equal(cookFlow({ ...recipe, method: 'Divide into two equal batches.' }, 16).guidedServings, 16)
})

test('mixed units do not imply a silent spoon conversion at a new serving count', () => {
  const recipe = { servings: 4, ingredients: '110ml olive oil', method: 'Use 70ml of the oil for roasting.\nHeat the remaining 2 tablespoons of oil for the onions.' }
  const flow = cookFlow(recipe, 8)
  assert.equal(flow.steps[1].instruction, guideSteps(recipe)[1].text)
  assert.equal(flow.steps[1].checkScale, true)
  assert.equal(flow.needsReview, true)
})

test('lead time before baking is not a countdown, but a rest before serving is', () => {
  assert.deepEqual(stepTimers('About 20 minutes before baking, preheat the oven.'), [])
  assert.equal(stepTimers('Rest the loaf for 10 minutes before slicing.')[0].seconds, 600)
})

test('explicitly excluded ingredients are not suggested as step prep', () => {
  const recipe = { servings: 4, ingredients: '1 tsp sugar\n200g lentils', method: 'Add the lentils but not the sugar.' }
  const flow = cookFlow(recipe, 4)
  assert.deepEqual(flow.steps[0].recipeAmounts, ['200g lentils'])
})

test('a method-first paste retains an optional serving garnish as the last step', () => {
  const garnish = 'Serve with a last sprinkle of sesame seeds as a garnish if desired.'
  const recipe = imported([
    'Instructions\nFry the onion for 5 minutes.\n\n' + garnish,
    'Quick noodles\nServes 2\nIngredients\n1 onion\n1 tsp sesame seeds',
  ])
  assert.equal(cookFlow(recipe, 2).steps.at(-1).text, garnish)
  assert.equal(cookFlow(recipe, 2).steps[0].timers[0].seconds, 300)
})
