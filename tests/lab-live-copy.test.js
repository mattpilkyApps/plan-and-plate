import test from 'node:test'
import assert from 'node:assert/strict'
import { allIngredients, approveRecipeCard, createRecipeCard, reviseRecipeCard } from '../src/domain/recipe/card.js'
import { generateCanonicalShopping } from '../src/domain/shopping/adapter.js'
import { evidenceText } from '../src/domain/recipe/source.js'

test('mixed family serving labels need a number confirmed before scaling a basket', () => {
  const card = createRecipeCard(['Family curry\nServes 2 adults and 2 children\nIngredients\n400ml coconut milk\nMethod\nSimmer the coconut milk.'])
  assert.equal(card.servings.value, null)
  assert.match(card.sourceFragments[0].rawText, /2 adults and 2 children/)
  assert.throws(() => approveRecipeCard(card))
  const reviewed = approveRecipeCard(reviseRecipeCard(card, {
    servings: { ...card.servings, value: 4, raw: '4', status: 'user' },
  }, 'Confirmed four portions'))
  const basket = generateCanonicalShopping([{ card: reviewed, plannedServings: 8 }])
  assert.equal(basket.allGroups.flatMap((g) => g.items)[0].quantity, '800 ml')
})

test('sized fraction packs and extra-virgin oil scale without stray text', () => {
  const card = createRecipeCard(['Herb sauce\nServes 2\nIngredients\n½ x 180 g jar curry paste\n¼ × 20 g pack basil leaves\n2 tablespoons extra-\u00advirgin olive oil, plus more for serving\nMethod\nStir everything together in a bowl.'])
  const ingredients = allIngredients(card)
  assert.deepEqual(ingredients.map((i) => [i.productName, i.quantity.value, i.quantity.unit]), [
    ['curry paste', 90, 'g'],
    ['basil leaves', 5, 'g'],
    ['extra-virgin olive oil', 2, 'tbsp'],
  ])
  assert.deepEqual(ingredients[0].packageSize, { count: 0.5, size: 180, unit: 'g', status: 'explicit' })
  assert.match(evidenceText(ingredients[0].sourceRefs[0], card.sourceFragments), /½ x 180 g/)
  const reviewed = approveRecipeCard(card)
  const basket = generateCanonicalShopping([{ card: reviewed, plannedServings: 4 }])
  assert.equal(basket.allGroups.flatMap((g) => g.items).find((i) => i.name === 'curry paste')?.quantity, '180 g')
})

test('standalone optional label stays with its ingredient instead of becoming another item', () => {
  const card = createRecipeCard(['Quick noodles\nServes 2\nIngredients\n1 tbsp sesame oil\n\n(optional)\n\n150g noodles\nMethod\nBoil the noodles and stir in the oil.'])
  assert.deepEqual(allIngredients(card).map((i) => [i.productName, i.optional]), [
    ['sesame oil', true],
    ['noodles', false],
  ])
})

test('retail shopping pause between ingredients and an explicit method is not the end of the recipe', () => {
  const first = 'Weeknight lentils\nServes 4\nShop ingredients\nIngredients\n100g lentils\n1 onion\nReady to shop?\nShop ingredients\nEach serving contains\nEnergy\n400kcal'
  const second = 'Method\n1. Simmer the lentils in a saucepan for 15 minutes.\n2. Fry the onion and stir it into the lentils.'
  for (const source of [[first + '\n' + second], [first, second], [second, first]]) {
    const card = createRecipeCard(source)
    assert.equal(card.title, 'Weeknight lentils')
    assert.equal(card.servings.value, 4)
    assert.deepEqual(allIngredients(card).map((i) => i.productName), ['lentils', 'onion'])
    assert.equal(card.steps.length, 2)
    assert.ok(card.steps[0].instruction.includes('15 minutes'))
  }
  const unrelated = createRecipeCard([first + '\nRelated recipes\n' + second])
  assert.equal(unrelated.steps.length, 0)
})
