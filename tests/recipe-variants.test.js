import test from 'node:test'
import assert from 'node:assert/strict'
import { cookFlow } from '../src/domain/cooking/cookFlow.js'
import { recipeVariants } from '../src/domain/cooking/recipeVariants.js'
import { contentHash } from '../src/domain/recipe/source.js'
import { generateShoppingGroups } from '../src/utils/shoppingList.js'
import { parsePastedRecipe } from '../src/utils/recipeImport.js'

const source = `Porridge with Three Toppings
Serves 2
Ingredients
Base Recipe
1 cup rolled oats
1 cup milk
Pear Variation (total: $1.00 per serving)
base recipe ($0.40)
2 pears ($0.60)
Cocoa Variation
1 tsp cocoa powder
Plum Variation
2 plums
Instructions
Base Recipe Instructions
Stir the rolled oats and milk together.
Pear Variation Instructions
Slice the pears and scatter them over the porridge.
Cocoa Variation Instructions
Add cocoa powder and stir it in.
Plum Variation Instructions
Slice the plums and scatter them over the porridge.`
const parsed = parsePastedRecipe(source, { includeDiagnostics: true })
const recipe = {
  ...parsed, id: 'porridge',
  chefIngredientGroups: { sections: parsed.diagnostics.ingredientSections, revision: contentHash(parsed.ingredients) },
}

test('explicit flavour ingredients follow the chosen Cook and Shopping route at double servings', () => {
  assert.deepEqual(recipeVariants(recipe).labels, ['Base recipe', 'Pear', 'Cocoa', 'Plum'])
  for (const variant of recipeVariants(recipe).labels) {
    const flow = cookFlow(recipe, 4, variant)
    const groups = generateShoppingGroups([{ id: 'meal', recipeId: recipe.id, recipeVariant: variant, plannedServings: 4 }], [recipe], [])
    const shop = groups.flatMap(({ items }) => items)
    assert.equal(shop.find(({ name }) => /rolled oats/i.test(name)).quantity, '2 cups')
    for (const [label, ingredient] of [['Pear', /pears/i], ['Cocoa', /cocoa/i], ['Plum', /plums/i]]) {
      assert.equal(shop.some(({ name }) => ingredient.test(name)), variant === label)
      assert.equal(flow.ingredients.some((line) => ingredient.test(line)), variant === label)
      assert.equal(flow.steps.some(({ instruction }) => ingredient.test(instruction)), variant === label)
    }
    if (variant === 'Pear') assert.equal(shop.find(({ name }) => /pears/i.test(name)).quantity, '4')
  }
})

test('editing ingredient rows invalidates saved offsets and makes the lack of linkage visible', () => {
  const edited = { ...recipe, ingredients: '1 cup oat milk\n' + recipe.ingredients }
  assert.equal(recipeVariants(edited), null)
  const guide = cookFlow(edited, 2, 'Pear')
  assert.equal(guide.unlinkedVariant, true)
  assert.ok(!guide.steps.some(({ instruction }) => /cocoa|plums/i.test(instruction)))
})
