import test from 'node:test'
import assert from 'node:assert/strict'
import { parseIngredientLine } from '../src/utils/ingredientParser.js'
import { parsePastedRecipe } from '../src/utils/recipeImport.js'
import { guideSteps, stepTimers } from '../src/domain/cooking/recipeGuide.js'

test('price labels, nested prep notes and parenthetical alternatives do not turn into products', () => {
  for (const [raw, expected] of [
    ['2 limes (juiced, (about 3 tbsp) $0.35)', 'limes'],
    ['4 cups purple cabbage (shredded, (about a quarter) $0.90)', 'purple cabbage'],
    ['¼ tsp pepper (white or black)', 'pepper'],
    ['2 tbsp peanut or vegetable oil', 'peanut oil'],
    ['Cocoa powder for dusting, optional', 'Cocoa powder'],
  ]) assert.equal(parseIngredientLine(raw).name, expected, raw)
})

test('dual-unit ranges keep the exact metric bounds and drop the alternate unit from the name', () => {
  const ingredient = parseIngredientLine('250–300 g / 9–11 oz rice noodles')
  assert.deepEqual([ingredient.name, ingredient.quantity, ingredient.unit], ['rice noodles', '250-300', 'g'])
})

test('blog teasers between numbered baking steps and retail tips are never cooking slides', () => {
  const raw = 'Oat bread\nYield\n1 loaf\nIngredients\n240g flour\nInstructions\n1. Mix the dough.\n\nPerfect your technique\nBlog\nHow to make easy bread with flour\nBy The Test Kitchen\n\n2. Bake for 25 minutes.\n\nTip: Toast the slices if you like.\nSee more ideas.'
  const parsed = parsePastedRecipe(raw)
  const steps = guideSteps(parsed)
  assert.deepEqual(steps.map((s) => s.text), ['Mix the dough.', 'Bake for 25 minutes.'])
  assert.match(parsed.notes, /Toast the slices/)
})

test('a Stir Fry heading is not a task, and mixed fraction timers stay exact', () => {
  const steps = guideSteps({ method: 'Stir Fry:\n\nToss the noodles for 1 1/2 – 2 minutes.' })
  assert.equal(steps.length, 1)
  assert.equal(steps[0].stage, 'Stir Fry')
  assert.deepEqual(steps[0].timers.map(({ seconds, checkEarly }) => [seconds, checkEarly]), [[90, true]])
  assert.deepEqual(stepTimers('Let the dough rise for 2 1/2 to 3 hours.').map(({ seconds }) => seconds), [9000])
  assert.deepEqual(stepTimers('Heat the pan for a moment. Follow the packet timings.'), [])
})

test('an optional garnish header stays out of the previous shopping product', () => {
  const result = parsePastedRecipe('Wok noodles\nServes 4\nIngredients\n¼ tsp pepper (white or black)\n#### Optional Garnishes:\nSesame seeds\nInstructions\nToss the noodles in the pan.')
  assert.deepEqual(result.ingredients.split('\n').map((line) => parseIngredientLine(line).name), ['pepper', 'Sesame seeds'])
})
