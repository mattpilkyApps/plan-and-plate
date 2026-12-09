import test from 'node:test'
import assert from 'node:assert/strict'
import { parsePastedRecipe } from '../src/utils/recipeImport.js'
import { assembleRecipeFragments } from '../src/utils/recipeImportSession.js'
import { applyIngredientChoice, ingredientChoiceBlocks } from '../src/utils/ingredientChoices.js'
import { parseIngredientLine, parseIngredients } from '../src/utils/ingredientParser.js'
import { cookFlow } from '../src/domain/cooking/cookFlow.js'
import { generateShoppingGroups } from '../src/utils/shoppingList.js'

const first = `Rustic Four Bean Soup
Serves 4
Ingredients
US Customary – Metric
1 onion, diced
2 tinned tomatoes
3 Tbsp soup spice (not the hot blend, or pure chilli)
1 15-ounce can kidney beans
180g dried red lentils
Table salt (use half if opting for a finer grain)
Ingredient Weight Chart`
const second = `Instructions
Heat the pan and cook the onion until tender.
Advertisement
Stir in the beans, tomatoes, lentils and spice. Simmer for 25 minutes.
Nutrition Facts Calories: 250
Cook our latest product in a hot pan.`

test('separate clipboard fragments keep measured rows and a real method in both orders', () => {
  for (const parts of [[first, second], [second, first], [first, second, second]]) {
    const r = assembleRecipeFragments(parts, { includeDiagnostics: true })
    assert.equal(r.servings, '4')
    assert.equal(r.name, 'Rustic Four Bean Soup')
    assert.match(r.ingredients, /180g dried red lentils/)
    assert.match(r.ingredients, /3 Tbsp soup spice/)
    assert.doesNotMatch(r.ingredients, /Ingredient Weight Chart|US Customary/)
    assert.match(r.method, /Simmer for 25 minutes/)
    assert.doesNotMatch(r.method, /Nutrition Facts|latest product/)
    assert.deepEqual(r.diagnostics.conflicts, [])
  }
})

test('full-page recovery ignores a navigation menu and only takes the corroborated recipe card', () => {
  const input = 'Skip to main content\nPublisher\nIngredients\nKitchen tools\nDrinks\nShop\nRustic Four Bean Soup\nMore articles\nRustic Four Bean Soup\nAuthor: Avery\n' + first.split('\n').slice(1).join('\n') + '\n' + second
  const r = parsePastedRecipe(input)
  assert.equal(r.name, 'Rustic Four Bean Soup')
  assert.equal(r.servings, '4')
  assert.doesNotMatch(r.ingredients, /Kitchen tools|Drinks/)
  assert.match(r.method, /Simmer for 25 minutes/)
})

test('measured compound ingredients use a stated equivalent, never a guessed mixed-unit one', () => {
  const verified = parseIngredientLine('1 cup plus 2 tablespoons (223g) granulated sugar')
  assert.deepEqual([verified.name, verified.quantity, verified.unit], ['granulated sugar', '223', 'g'])
  const unknown = parseIngredientLine('1 cup plus 2 tbsp granulated sugar')
  assert.deepEqual([unknown.name, unknown.quantity, unknown.needsAmountReview], ['granulated sugar', '', true])
  assert.equal(parseIngredientLine('1 tbsp plus ½ tbsp butter').quantity, '1.5')
})

test('choose one group can be resolved without dropping the other sections', () => {
  const input = 'Crispy Cutlets\nServes 2\nIngredients\nChoose ONE of these:\n500g chicken breast\n500g turkey breast\n500g pork loin\nFor the coating:\n100g flour\n1 egg\nMethod\nDip the chosen cutlet in the coating. Fry the cutlet until cooked through.'
  const r = parsePastedRecipe(input)
  const [choice] = ingredientChoiceBlocks(r.ingredients)
  assert.equal(choice.options.length, 3)
  const ingredients = applyIngredientChoice(r.ingredients, choice.start, 0)
  const parsedIngredients = parseIngredients(ingredients)
  assert.deepEqual(parsedIngredients.map(({ name }) => name), ['chicken breast', 'flour', 'egg'])
  const recipe = { ...r, id: 'cutlet', ingredients, parsedIngredients }
  const shopping = generateShoppingGroups([{id:'meal', recipeId:recipe.id, plannedServings:4}], [recipe], []).flatMap(({ items }) => items)
  assert.equal(shopping.length, 3)
  assert.ok(shopping.some(({ name, quantity }) => name === 'chicken breast' && quantity === '1000 g'))
  assert.equal(ingredientChoiceBlocks(ingredients).length, 0)
})

test('copied stage headings and repeated image captions never turn into cook cards', () => {
  const r = parsePastedRecipe('Ingredients\n2 potatoes\nMethod\nTo Prepare the Vegetables\nPeel the potatoes.\nPotatoes 1\nSlice the potatoes.\nPotatoes 2\nRoast the potatoes at 200C for 15 minutes.\nPotatoes 3\nTo Serve\nServe with crusty bread.\nNutrition Facts Calories: 250')
  const flow = cookFlow(r, 2)
  assert.equal(flow.steps.length, 4)
  assert.equal(flow.steps[0].stage, 'To Prepare the Vegetables')
  assert.equal(flow.steps.at(-1).stage, 'To Serve')
  assert.equal(flow.steps[2].timers[0].seconds, 900)
})

test('an explicit batch yield and ranges are not auto-filled as diner servings', () => {
  for (const [label,hint] of [['Makes 12','Makes 12'],['Yield: 2 loaves','2 loaves'],['Serves 6 to 8','6 to 8']]) {
    const r = parsePastedRecipe('Family bean salad\n'+label+'\nIngredients\n500g mixed beans\n2 carrots\nMethod\nStir the beans and carrots together.')
    assert.equal(r.servings, '')
    assert.equal(r.originalYield, hint)
  }
})

test('a count at the start of a filo layering instruction is not a step number', () => {
  const r = parsePastedRecipe('Ingredients\n8 sheets filo\nMethod\n8 Filo layers: Layer the sheets and brush each one with butter.\nBake for 25 minutes.')
  assert.match(r.method, /^8 Filo layers/)
})

for (const gap of ['\n','\n\n','\n\n\n']) {
  for (const clutter of ['', 'Ad', 'Advertisement', 'Perfect your technique']) {
    for (const order of ['ingredients-first','method-first','repeat']) {
      test(`clipboard variant: ${gap.length} line breaks, ${clutter || 'no inserted banner'}, ${order}`, () => {
        const i = first.split('\n').join(gap)
        const m = ['Method','1. Heat a pan and cook the onion until soft.',clutter,'2. Add the lentils and beans. Simmer for 25 minutes.', 'Nutrition Facts Calories: 250'].filter(Boolean).join(gap)
        const chunks = order === 'ingredients-first' ? [i,m] : order === 'method-first' ? [m,i] : [i,m,m]
        const r = assembleRecipeFragments(chunks)
        assert.match(r.ingredients,/180g dried red lentils/)
        assert.equal((r.method.match(/Simmer for 25 minutes/g)||[]).length,1)
        assert.doesNotMatch(r.method,/Calories|technique|Advertisement/)
      })
    }
  }
}

test('a method-only paste never replaces that method with a later related recipe card', () => {
  const tail = [
    'Method','Simmer the onions until tender.','Comments','18 Comments',
    'Related Tomato Soup','Some recipe links','Related Tomato Soup','Author: Avery',
    'Serves 5','Ingredients','2 tomatoes','500ml stock','Method','Boil the tomatoes for 5 minutes.',
  ].join('\n')
  const r = assembleRecipeFragments([first,tail],{includeDiagnostics:true})
  assert.match(r.method,/Simmer the onions/)
  assert.doesNotMatch(r.method,/Boil the tomatoes/)
  assert.equal(r.name,'Rustic Four Bean Soup')
})

test('plain component headings do not become groceries when the item is also named below', () => {
  const r = parsePastedRecipe('Chicken Rice\nServes 4\nIngredients\nChicken and Marinade\n500g chicken thighs\n1 lemon\nRice\n1 cup long grain rice\n2 cups stock\nMethod\nBake the chicken and rice at 180C until cooked through.')
  assert.deepEqual(r.ingredients.split('\n'), ['500g chicken thighs','1 lemon','1 cup long grain rice','2 cups stock'])
})

test('a publisher-credit image caption cannot outweigh the repeated recipe title', () => {
  const heading = 'Rustic Four Bean Soup'
  const input = [
    heading, '284 Comments', 'Recipe', heading+', by example.com', heading+', by example.com',
    heading,'by: Avery','Serves 4','Prep: 10 mins','Ingredients','2 tinned tomatoes','1 can beans',
  ].join('\n')
  const r = assembleRecipeFragments([input,second],{includeDiagnostics:true})
  assert.equal(r.name,heading)
  assert.match(r.method,/Simmer for 25 minutes/)
})

test('an author byline and a nutrition estimate never become recipe content', () => {
  const input = [
    'Country scones','Updated on July 10, 2026','4.7 out of 5 stars 381 Reviews','Alex Cook','Recipe by','Alex Cook',
    'Hands-on','10 mins','Prep: 10 mins','Bake','20 mins','Total time','30 mins','Yield','12 scones','Featured In:',
    'Ingredients','2 cups flour','1 egg','Instructions','Mix the flour and egg into a dough.',
    'Bake for 20 minutes or until golden.','Nutrition information is a rough estimate calculated with butter.',
  ].join('\n')
  const r=parsePastedRecipe(input)
  assert.equal(r.name,'Country scones')
  assert.equal(r.originalYield,'12 scones')
  assert.doesNotMatch(r.method,/estimate/)
})
