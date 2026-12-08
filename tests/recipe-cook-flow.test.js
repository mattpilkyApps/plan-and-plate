import assert from 'node:assert/strict'
import test from 'node:test'
import { cookFlow, kitchenNumber } from '../src/domain/cooking/cookFlow.js'
import { guideIdentity, guideSteps } from '../src/domain/cooking/recipeGuide.js'
import { complexPreviewRecipes } from '../src/data/complexPreviewRecipes.js'
import { parsePastedRecipe } from '../src/utils/recipeImport.js'
import { recipeCorpus } from './fixtures/recipe-corpus/cases.js'

const lasagne = complexPreviewRecipes[0]
const plan = (ingredients, method, servings = 6) => cookFlow({ ingredients, method, servings: 4 }, servings)
const timerFacts = (steps) => steps.flatMap(({ timers }) => timers.map(({ seconds, checkEarly }) => [seconds, checkEarly]))

test('lasagne is usable from a cold kitchen: gear first, ingredients at the moment of use', () => {
  const flow = cookFlow(lasagne, 9)
  const { steps } = flow
  assert.equal(flow.authored, true)
  assert.equal(flow.needsReview, false)
  assert.match(steps[0].instruction, /210°C \/ 190°C fan/)
  assert.match(steps[0].cue, /baking trays/)
  assert.deepEqual(steps[1].measures, ['3 aubergines', '3 tbsp olive oil'])
  assert.match(steps[2].instruction, /aubergine slices.*20–25 minutes, until tender/)
  assert.match(steps[2].cue, /start the filling while/)
  assert.deepEqual(steps[3].measures, ['1 ½ onions', '1 ½ tbsp olive oil'])
  assert.deepEqual(steps[4].measures, ['3 garlic cloves, crushed', '1 ½ tsp dried oregano'])
  assert.match(steps[5].measures[1], /1 ½ × 400 g tins green lentils, drained/)
  assert.deepEqual(steps[6].measures, ['60 g butter', '60 g plain flour'])
  assert.match(steps[6].cue, /900 ml unsweetened oat milk/)
  assert.deepEqual(steps[7].measures, ['900 ml unsweetened oat milk'])
  assert.match(steps[8].instruction, /until it coats a spoon/)
  assert.ok(steps[10].measures.includes('375 g lasagne sheets'))
  assert.match(steps[10].instruction, /keeping enough white sauce/)
  assert.deepEqual(steps[11].measures, ['225 g mozzarella'])
  assert.match(steps[11].instruction, /pasta is tender and the top bubbles/)
  assert.match(steps[12].instruction, /Rest .*10 minutes/)
})

test('lasagne preserves every source step as evidence and every source timer in order', () => {
  const source = guideSteps(lasagne)
  for (const servings of [1, 3, 4, 6, 9, 12, 24]) {
    const { steps } = cookFlow(lasagne, servings)
    assert.deepEqual(timerFacts(steps), timerFacts(source))
    assert.deepEqual([...new Set(steps.map(({ text }) => text))], source.map(({ text }) => text))
    assert.equal(new Set(steps.map(({ id }) => id)).size, steps.length)
    assert.equal(steps[1].measures[1], kitchenNumber(servings / 3) + ' tbsp olive oil')
    assert.equal(steps[3].measures[1], kitchenNumber(servings / 6) + ' tbsp olive oil')
  }
})

test('editing method, ingredients or source servings invalidates authored guides', () => {
  for (const r of [
    { ...lasagne, method: lasagne.method.replace('210°C', '200°C') },
    { ...lasagne, ingredients: lasagne.ingredients.replace('3 tbsp', '4 tbsp') },
    { ...lasagne, servings: 7 },
    { ...lasagne, id: 'copied-recipe' },
  ]) {
    const result = cookFlow(r, 9)
    assert.equal(result.authored, false)
    assert.equal(result.steps[0].text, guideSteps(r)[0].text)
    assert.equal(guideIdentity('recipe', result.steps, 9), guideIdentity('recipe', guideSteps(r), 9))
  }
})

test('an adjacent, unique sliced ingredient resolves on unrelated recipes; no quantities duplicated', () => {
  for (const [ingredient, plural, singular] of [
    ['400g potatoes', 'potatoes', 'potato'],
    ['3 courgettes', 'courgettes', 'courgette'],
    ['2 apples', 'apples', 'apple'],
    ['5 carrots', 'carrots', 'carrot'],
    ['250g chestnut mushrooms', 'mushrooms', 'chestnut mushroom'],
  ]) {
    const method = `Slice the ${plural}.\nArrange the slices on a tray for 10 minutes.`
    const flow = plan(ingredient, method)
    assert.equal(flow.steps[1].instruction, `Arrange the ${singular} slices on a tray for 10 minutes.`)
    assert.equal(flow.steps[1].text, 'Arrange the slices on a tray for 10 minutes.')
    assert.equal(flow.steps[1].timers[0].seconds, 600)
    assert.equal(flow.steps[1].checkReference, undefined)
  }
})

test('mixed slices, competing steps, a new stage and an unlisted item never get guessed', () => {
  for (const method of [
    'Slice the carrots and potatoes.\nArrange the slices on a tray.',
    'Slice the carrots. Slice the potatoes.\nArrange the slices on a tray.',
    'Slice the carrots. Cut the potatoes.\nArrange the slices on a tray.',
    'Slice the carrots.\nFor the filling:\nArrange the slices on a tray.',
    'Slice the aubergines.\nArrange the slices on a tray.',
    'Lay the slices on a tray.',
  ]) {
    const flow = plan('3 carrots\n2 potatoes', method)
    assert.equal(flow.needsReview, true, method)
    assert.equal(flow.steps.at(-1).instruction, flow.steps.at(-1).text, method)
    assert.equal(flow.steps.at(-1).checkReference, true)
  }
})

test('ordinary ingredient amounts are labelled totals, not instructions to use the full batch', () => {
  const flow = plan('3 onions, diced\n4 tbsp olive oil\n450g rice\n2 x 400g tins beans, drained', [
    'Fry half the onions in half the oil.',
    'Simmer the rice.',
    'Stir in the beans and the remaining oil.',
  ])
  assert.deepEqual(flow.steps[0].measures, ['2 1/4 onions', '3 tbsp olive oil'])
  assert.deepEqual(flow.steps[0].recipeAmounts, [])
  assert.deepEqual(flow.steps[1].recipeAmounts, ['675 g rice'])
  assert.deepEqual(flow.steps[2].recipeAmounts, ['3 × 400 g tins beans, drained'])
  assert.deepEqual(flow.steps[2].measures, ['3 tbsp olive oil'])
})

test('exact fractions scale while conditional source totals keep their original label', () => {
  const flow = plan('½ tsp pepper\n2–3 onions\n2 tbsp olive oil, plus extra\n200g polenta\n2 eggs, beaten', [
    'Add the pepper, onions and oil.',
    'Stir the polenta and eggs in.',
  ])
  assert.equal(flow.ingredients[0], '¾ tsp pepper')
  assert.equal(flow.ingredients[1], '2–3 onions (original amount)')
  assert.equal(flow.ingredients[2], '2 tbsp olive oil, plus extra (original amount)')
  assert.deepEqual(flow.steps[1].recipeAmounts, ['300 g polenta', '3 eggs, beaten'])
})

test('ambiguous oil and sauce yield are shown early and left intact', () => {
  const { needsReview, steps } = plan('2 tbsp olive oil\n2 tbsp sesame oil\n1 egg', [
    'Use half the oil.', 'Pour the remaining sauce over the egg.',
  ])
  assert.equal(needsReview, true)
  assert.deepEqual(steps.map(({ measures }) => measures), [[], []])
  assert.equal(steps[1].instruction, steps[1].text)
  assert.deepEqual(steps[1].recipeAmounts, ['1 ½ eggs'])
})

test('a separate warming step does not spend milk; reduction is not treated the same way', () => {
  const method = 'Whisk the eggs and sugar. Heat the milk separately.\nWhisk half the milk into the eggs.\nStir in the remaining milk.'
  const ingredients = '400ml milk\n2 eggs\n1 tbsp sugar'
  const { steps } = plan(ingredients, method)
  assert.deepEqual(steps.map(({ measures }) => measures), [[], ['300 ml milk'], ['300 ml milk']])
  const changed = plan(ingredients, method.replace('Heat the milk separately.', 'Simmer the milk to reduce it.'))
  assert.equal(changed.steps[1].checkAmount, true)
})

for (const fixture of recipeCorpus) {
  test(`Chef Mode source and timer invariants: ${fixture.id}`, () => {
    const recipe = parsePastedRecipe(fixture.raw)
    const source = guideSteps(recipe)
    // Different scales must not mutate original instructions, named stages,
    // timing offsets, recipe progress IDs or shopping/ingredient source data.
    const pristine = JSON.stringify(recipe)
    for (const servings of [1, 4, 6, 12]) {
      const flow = cookFlow(recipe, servings)
      assert.deepEqual(flow.steps.map(({ text, stage, timers, id }) => ({ text, stage, timers, id })),
        source.map(({ text, stage, timers, id }) => ({ text, stage, timers, id })))
      assert.ok(flow.steps.every(({ instruction }) => instruction.trim()))
      assert.equal(JSON.stringify(recipe), pristine)
    }
  })
}

test('numbered stage labels and inline assembly preserve the next actual step', () => {
  const flow = cookFlow({ servings: 4, ingredients: '2 potatoes', method: [
    '1. To Prepare the Vegetables',
    'Peel the potatoes.',
    'To Assemble: Put the potatoes in the pan.',
    'To Cook: The First Fry',
    'Fry for 2 minutes.',
    'The Second Fry',
    'Fry again for 1 minute.',
  ] }, 4)
  assert.deepEqual(flow.steps.map((step) => step.stage),
    ['To Prepare the Vegetables', 'To Assemble', 'To Cook: The First Fry', 'The Second Fry'])
  assert.match(flow.steps[1].instruction, /^Put the potatoes/)
  assert.equal(flow.steps[2].timers[0].seconds, 120)
})

test('explicit oven and fryer choices separate preheat and cook times but share serving', () => {
  const recipe = { servings: 2, ingredients: '2 pears\n1 tbsp sugar', method: [
    'Heat the oven to 200C or preheat the air fryer to 170C for 3 mins. Line a tray with foil for the oven method. Place the pears, cut-side up, in the oven or the air fryer for both methods. Sprinkle the sugar over the pears. For the oven method, roast the pears for 15–17 mins until soft. For the air fryer method, cook the pears for 6–8 mins until soft.',
    'Divide between 2 bowls and serve.',
  ] }
  const oven = cookFlow(recipe, 2, 'Oven')
  const air = cookFlow(recipe, 4, 'Air fryer')
  assert.deepEqual(oven.choices, ['Oven', 'Air fryer'])
  assert.deepEqual(oven.steps.flatMap((step) => step.timers.map((timer) => timer.seconds)), [900])
  assert.deepEqual(air.steps.flatMap((step) => step.timers.map((timer) => timer.seconds)), [180, 360])
  assert.equal(air.steps.filter((step) => step.text.includes('Divide')).length, 1)
  assert.equal(air.steps.at(-1).checkScale, true)
  assert.ok(!air.steps.some((step) => step.instruction.includes('200C')))
  assert.ok(air.steps[0].originalText.includes('200C'))
})

test('an unsplittable combination offers no conflicting preset', () => {
  const flow = cookFlow({
    ingredients: '1 pear', servings: 1,
    method: 'Cook the pear in the oven or air fryer. For the air fryer, cook for 8 minutes.',
  }, 1)
  assert.equal(flow.choices.length, 0)
  assert.equal(flow.steps[0].checkRoute, true)
  assert.deepEqual(flow.steps[0].timers, [])
})
