import assert from 'node:assert/strict'
import test from 'node:test'
import { complexPreviewRecipes } from '../src/data/complexPreviewRecipes.js'
import { guideIdentity, guideSteps } from '../src/domain/cooking/recipeGuide.js'
import { withStepAmounts } from '../src/domain/cooking/stepAmounts.js'

function cook(ingredients, method, servings = 4) {
  const recipe = { ingredients, method, servings: 4 }
  return withStepAmounts(recipe, guideSteps(recipe), servings)
}

test('half and rest scale to the planned portions, not browser navigation', () => {
  const method = 'Add half the oil.\nHeat for 8 minutes.\nPour in the remaining oil.'
  const steps = cook('4 tbsp olive oil', method, 6)
  assert.deepEqual(steps.map(({ measures }) => measures), [['3 tbsp olive oil'], [], ['3 tbsp olive oil']])
  assert.equal(steps[0].instruction, 'Add 3 tbsp olive oil.')
  assert.equal(steps[2].instruction, 'Pour in 3 tbsp olive oil.')
  assert.equal(steps[0].text, 'Add half the oil.')
  assert.equal(steps[1].timers[0].seconds, 480)
  assert.equal(guideIdentity('test', steps, 6), guideIdentity('test', guideSteps({ method }), 6))
})

test('explicit tablespoons followed by the balance in a complex recipe', () => {
  const recipe = complexPreviewRecipes[0]
  const steps = withStepAmounts(recipe, guideSteps(recipe), 9)
  assert.match(steps[0].instruction, /210°C \/ 190°C fan.*3 tbsp olive oil/)
  assert.match(steps[2].instruction, /1 1\/2 tbsp olive oil for 8 minutes/)
  assert.deepEqual(steps[2].timers.map(({ seconds }) => seconds), [480, 30])
  assert.equal(steps.length, 10)
})

test('fractions and punctuation work across two measured ingredients', () => {
  const steps = cook('90g butter\n3 tbsp olive oil', 'Add a third of the butter, then ⅓ of the oil.\nMelt the rest of the butter in the remaining oil.', 8)
  assert.equal(steps[0].instruction, 'Add 60 g butter, then 2 tbsp olive oil.')
  assert.equal(steps[1].instruction, 'Melt 120 g butter in 4 tbsp olive oil.')
  assert.equal(steps[1].checkAmount, false)
})

test('explicit reservations can be measured but do not silently settle later ambiguous portions', () => {
  const steps = cook('90g butter', 'Reserve a third of the butter.\nStir in the reserved butter.\nAdd the remaining butter.', 8)
  assert.equal(steps[0].instruction, 'Reserve 60 g butter.')
  assert.equal(steps[1].instruction, 'Stir in the reserved butter.')
  assert.equal(steps[2].checkAmount, true)
})

test('requires a unique ingredient and a usable total for divided quantities', () => {
  for (const ingredients of ['4 tbsp olive oil\n2 tbsp sesame oil', 'a drizzle of olive oil', '2–4 tbsp olive oil', '4 tbsp oil plus extra', 'about 4 tbsp oil']) {
    const [step] = cook(ingredients, 'Add half the oil.', 6)
    assert.equal(step.instruction, step.text, ingredients)
    assert.equal(step.checkAmount, true, ingredients)
    assert.deepEqual(step.measures, [], ingredients)
  }
  const [named] = cook('4 tbsp olive oil\n2 tbsp sesame oil', 'Add half the olive oil.', 6)
  assert.equal(named.instruction, 'Add 3 tbsp olive oil.')
})

test('no invented remainder after vague or conditional amounts, or for homemade sauce', () => {
  for (const method of [
    'Add a drizzle of oil.\nAdd the remaining oil.',
    'If needed, add 1 tbsp oil.\nAdd the remaining oil.',
    'Add 1 to 2 tbsp oil.\nAdd the remaining oil.',
    'Add about 2 tbsp oil.\nAdd the remaining oil.',
    'Use 2 tbsp of the dip.\nAdd the remaining sauce.',
    'Add the rest of the oil.',
    'Add half the oil mixture.',
    'Brush with half the oil or butter.',
    'Add 1 tbsp oil.\nAdd the oil a splash at a time.\nAdd the remaining oil.',
    'Add 1 tbsp oil.\nReturn the oil to the pan.\nAdd the remaining oil.',
  ]) {
    const last = cook('4 tbsp oil\n50g butter', method, 6).at(-1)
    assert.equal(last.instruction, last.text, method)
    assert.equal(last.checkAmount, true, method)
  }
})

test('fraction of an ingredient is not confused with an explicit count or a timer', () => {
  const [step] = cook('2 onions', 'Add half an onion and cook for half an hour.', 8)
  assert.equal(step.instruction, step.text)
  assert.equal(step.checkAmount, false)
  assert.equal(step.timers[0].seconds, 1800)
  const count = cook('2 shallots, diced', 'Add one shallot.\nAdd the remaining shallot.', 8)
  assert.deepEqual(count.map(({ measures }) => measures), [['2 shallots'], ['2 shallots']])
})

test('same-step portions are independent of whether the cook reopened the app', () => {
  const [step] = cook('4 tbsp olive oil', 'Fry with half of the oil. Dress with the remainder of the oil.', 4)
  assert.equal(step.instruction, 'Fry with 2 tbsp olive oil. Dress with 2 tbsp olive oil.')
  assert.deepEqual(step.measures, ['2 tbsp olive oil', '2 tbsp olive oil'])
})


test('a measured part can name the ingredient with “of the”', () => {
  const steps = cook('4 tbsp olive oil', 'Heat two tablespoons of the oil.\nAdd the rest of the oil.', 6)
  assert.deepEqual(steps.map(({ measures }) => measures), [['3 tbsp olive oil'], ['3 tbsp olive oil']])
})
