import assert from 'node:assert/strict'
import test from 'node:test'
import { cookFlow } from '../src/domain/cooking/cookFlow.js'
import { parsePastedRecipe } from '../src/utils/recipeImport.js'
import { assembleRecipeFragments, fillRecipeFromImport } from '../src/utils/recipeImportSession.js'

test('a long substitution note cannot steal the rest of Ingredients into Method', () => {
  const measured = '½ lb sliced beef (cut your own; use thin pork or substitute mushrooms if you prefer)'
  const raw = 'Stew QA\nServes 4\nIngredients\n1 carrot\n' + measured +
    '\n1 tbsp neutral oil\nFor the Seasonings\n2 cups stock\n1 tbsp soy sauce'
  const method = 'Instructions\nBrown the beef.\n\nSimmer with the carrot and stock for 12 minutes.'
  for (const clips of [[raw + '\n\n' + method], [method, raw]]) {
    const r = assembleRecipeFragments(clips, { includeDiagnostics: true })
    assert.equal(r.ingredients.split('\n').length, 5)
    assert.ok(r.ingredients.includes(measured))
    assert.ok(r.ingredients.includes('1 tbsp soy sauce'))
    assert.doesNotMatch(r.method, /neutral oil|substitute/)
    assert.equal(cookFlow(r, 4).steps[1].timers[0].seconds, 720)
  }
})

test('component headings and notes survive plain-text copy without becoming ingredients', () => {
  const r = assembleRecipeFragments([[
    'Chicken Rice QA', 'Serves 4', 'Ingredients', 'Marinade:', '2 tbsp oil',
    'Rice:', '250g basmati rice', 'Garnish:', 'coriander leaves',
    'For best results, measure ingredients by weight.', 'Instructions',
    'Marinade:', 'Mix the oil with the chicken.', 'Rice:', 'Cook the rice for 10 minutes.',
  ].join('\n\n')], { includeDiagnostics: true })
  assert.deepEqual(r.ingredients.split('\n'), ['2 tbsp oil', '250g basmati rice', 'coriander leaves'])
  assert.match(r.notes, /measure ingredients by weight/)
  const saved = fillRecipeFromImport({}, r, { text: '', spans: [] })
  const guide = cookFlow(saved, 4).steps
  assert.deepEqual(guide.map(s => s.stage), ['Marinade', 'Rice'])
  assert.deepEqual(guide[1].prep, ['250g basmati rice'])
})

test('short serving actions and explicitly labelled storage survive the end of the paste', () => {
  const r = parsePastedRecipe('Rolls QA\nServes 4\nIngredients\n100g flour\nInstructions\nBake for 10 minutes.\n\nServe the rolls warm.\n\nStorage information: Cool and wrap the rolls.')
  assert.match(r.method, /Serve the rolls warm/)
  assert.match(r.notes, /Storage information: Cool and wrap the rolls/)
})

test('trailing used-oil handling stays readable but is not a cooking stage', () => {
  const r = { servings: 2, ingredients: '200g potatoes', method: [
    'Cook the potatoes for 10 minutes.',
    'To Serve', 'Serve the potatoes warm.',
    'To Store', 'Store leftovers in the refrigerator.',
    'To Dispose of Used Cooking Oil', 'Follow the package directions for the cooking oil solidifier.',
  ].join('\n') }
  const flow = cookFlow(r, 2)
  assert.deepEqual(flow.steps.map(s => s.stage), ['', 'To Serve'])
  assert.equal(flow.storage.length, 2)
})
