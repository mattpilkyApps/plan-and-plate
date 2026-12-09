import {
  cleanIngredientName,
  parseIngredientLine,
  parseIngredients,
} from './ingredientParser.js'
import { withRecipeVariant } from '../domain/cooking/recipeVariants.js'
import { getSpecificShoppingCategory, matchesShoppingKeyword } from './shoppingProductCatalog.js'

export const shoppingCategoryOptions = [
  'Fresh Produce',
  'Meat & Fish',
  'Dairy & Eggs',
  'Bakery',
  'Pantry / Tins / Dry Goods',
  'Herbs & Spices',
  'Condiments & Sauces',
  'Oils & Cooking',
  'Frozen',
  'Drinks',
  'Household Cleaning',
  'Toiletries',
  'Baby & Family',
  'Pet Supplies',
  'Other',
]

const legacyCategoryMap = {
  Dairy: 'Dairy & Eggs',
  Pantry: 'Pantry / Tins / Dry Goods',
}

const groupStyles = {
  'Fresh Produce': 'green',
  'Meat & Fish': 'red',
  'Dairy & Eggs': 'amber',
  Bakery: 'orange',
  'Pantry / Tins / Dry Goods': 'violet',
  'Herbs & Spices': 'lime',
  'Condiments & Sauces': 'rose',
  'Oils & Cooking': 'yellow',
  Frozen: 'blue',
  Other: 'stone',
}

const categoryKeywordGroups = {
  freshProduce: [
    'apple',
    'banana',
    'berries',
    'carrot',
    'celery',
    'cucumber',
    'fresh basil',
    'fresh chilli',
    'fresh coriander',
    'fresh parsley',
    'garlic',
    'garlic clove',
    'herb',
    'lemon',
    'lettuce',
    'lime',
    'mushroom',
    'onion',
    'pepper',
    'potato',
    'spinach',
    'tomato',
    'vegetable',
  ],
  meatAndFish: [
    'bacon',
    'beef',
    'chicken',
    'cod',
    'fish',
    'lamb',
    'mackerel',
    'mince',
    'pork',
    'prawn',
    'salmon',
    'sausage',
    'shrimp',
    'trout',
    'tuna',
    'turkey',
  ],
  dairyAndEggs: [
    'butter',
    'cheddar',
    'cheese',
    'cream',
    'creme fraiche',
    'crème fraiche',
    'crème fraîche',
    'egg',
    'milk',
    'mozzarella',
    'parmesan',
    'yoghurt',
    'yogurt',
  ],
  bakery: [
    'bread',
    'burger bun',
    'bun',
    'pastry',
    'pitta',
    'roll',
    'tortilla',
    'wrap',
  ],
  pantry: [
    'bean',
    'breadcrumb',
    'chickpea',
    'chopped tomato',
    'coconut milk',
    'couscous',
    'flour',
    'lasagne sheet',
    'lentil',
    'noodle',
    'passata',
    'pasta',
    'peanut butter',
    'pine nut',
    'rice',
    'spaghetti',
    'stock',
    'stock cube',
    'sugar',
    'tin',
    'tinned tomato',
  ],
  herbsAndSpices: [
    'chilli flake',
    'chilli powder',
    'cinnamon',
    'coriander seed',
    'cumin',
    'curry powder',
    'dried basil',
    'dried oregano',
    'dried parsley',
    'dried thyme',
    'garlic granule',
    'garlic powder',
    'ground coriander',
    'mixed herbs',
    'paprika',
    'pepper',
    'salt',
    'sea salt',
    'thyme',
    'turmeric',
  ],
  condimentsAndSauces: [
    'cranberry sauce',
    'curry paste',
    'dijon mustard',
    'honey',
    'hot sauce',
    'ketchup',
    'marmite',
    'mayonnaise',
    'mustard',
    'pesto',
    'redcurrant jelly',
    'soy sauce',
    'tomato puree',
    'tomato purée',
    'vinegar',
    'worcestershire sauce',
  ],
  oilsAndCooking: [
    'cooking spray',
    'ghee',
    'olive oil',
    'sunflower oil',
    'vegetable oil',
  ],
  frozen: ['frozen', 'ice cream'],
}

function getRecipeKey(recipe) {
  return recipe.id || recipe.name
}

function findRecipeForMeal(plannedMeal, recipes) {
  return recipes.find((recipe) => getRecipeKey(recipe) === plannedMeal.recipeId)
}

function normalizeSearchText(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function hasKeyword(name, keywords) {
  return keywords.some((keyword) => {
    return matchesShoppingKeyword(name, normalizeSearchText(keyword))
  })
}

function resolveShoppingCategory(category) {
  const mappedCategory = legacyCategoryMap[category] || category

  return shoppingCategoryOptions.includes(mappedCategory)
    ? mappedCategory
    : 'Other'
}

export function getIngredientCategory(ingredientName, unit = '', source = '') {
  const name = normalizeSearchText(ingredientName)

  if (
    /\b(washing powder|washing liquid|laundry|detergent|bleach|dishwasher|washing up|bin bag|cleaner)\b/.test(
      name,
    )
  )
    return 'Household Cleaning'
  if (
    /\b(toilet rolls?|toilet paper|toothpaste|shampoo|soap|deodorant|shower gel)\b/.test(
      name,
    )
  )
    return 'Toiletries'
  if (/\b(nappies|nappy|baby wipes?|baby food|formula)\b/.test(name))
    return 'Baby & Family'
  if (
    /\b(dog food|cat food|pet food|cat litter|guinea pig|dog treat)\b/.test(
      name,
    )
  )
    return 'Pet Supplies'
  if (/\b(juice|coffee|tea bag|lemonade|cola|sparkling water)\b/.test(name))
    return 'Drinks'

  if (!name) {
    return 'Other'
  }

  // Specific aisle decisions go first so broad words like tomato or garlic
  // do not pull tinned tomatoes or garlic powder into Fresh Produce.
  if (hasKeyword(name, categoryKeywordGroups.frozen)) {
    return 'Frozen'
  }

  const specificCategory = getSpecificShoppingCategory(name, normalizeSearchText(source))
  if (specificCategory) return specificCategory
  const hasPreservingPack = /\b(?:tin|tins|can|cans|tinned|canned|jar|jarred|pickled)\b/.test(normalizeSearchText(source || name))
  if (!hasPreservingPack && /\b(?:(?:green|runner|french|fine|string) beans?|podded peas|fresh cilantro|fresh fennel tops|parsnips?|avocados?|radishes|bell peppers?)\b/.test(name))
    return 'Fresh Produce'

  if (hasKeyword(name, categoryKeywordGroups.oilsAndCooking)) {
    return 'Oils & Cooking'
  }

  if (hasKeyword(name, categoryKeywordGroups.condimentsAndSauces)) {
    return 'Condiments & Sauces'
  }

  if (
    /^(?:(?:red|green|yellow|orange|bell|sweet|mixed)\s+)*peppers?$/.test(
      name,
    ) &&
    (!unit || /peppers$/.test(name))
  )
    return 'Fresh Produce'

  if (hasKeyword(name, categoryKeywordGroups.herbsAndSpices)) {
    return 'Herbs & Spices'
  }

  if (hasKeyword(name, categoryKeywordGroups.pantry)) {
    return 'Pantry / Tins / Dry Goods'
  }

  if (hasKeyword(name, categoryKeywordGroups.meatAndFish)) {
    return 'Meat & Fish'
  }

  if (hasKeyword(name, categoryKeywordGroups.dairyAndEggs)) {
    return 'Dairy & Eggs'
  }

  if (hasKeyword(name, categoryKeywordGroups.bakery)) {
    return 'Bakery'
  }

  if (hasKeyword(name, categoryKeywordGroups.freshProduce)) {
    return 'Fresh Produce'
  }

  return 'Other'
}

function getRecipeIngredients(recipe) {
  if (recipe.parsedIngredients?.length) {
    return recipe.parsedIngredients.map((ingredient) => {
      if (ingredient.canonicalIngredientId || ingredient.quantity || !ingredient.rawText) {
        return ingredient
      }

      return parseIngredientLine(ingredient.rawText) || ingredient
    })
  }

  if (recipe.ingredients) {
    return parseIngredients(recipe.ingredients)
  }

  return []
}

function formatScaledQuantity(quantity, scale) {
  const numericQuantity = Number(quantity)

  if (!quantity || Number.isNaN(numericQuantity)) {
    return ''
  }

  const scaledQuantity = numericQuantity * scale

  if (Number.isInteger(scaledQuantity)) {
    return String(scaledQuantity)
  }

  return String(Math.round(scaledQuantity * 100) / 100)
}

function getScaledQuantityValue(quantity, scale) {
  const numericQuantity = Number(quantity)

  if (!quantity || Number.isNaN(numericQuantity)) {
    return null
  }

  return numericQuantity * scale
}

function getServingScale(plannedMeal, recipe) {
  const recipeServings = Number(recipe.servings)
  const plannedServings = Number(plannedMeal.plannedServings || recipe.servings)

  if (!recipeServings || !plannedServings) {
    return 1
  }

  return plannedServings / recipeServings
}

function normalizeIngredientName(name) {
  const cleanName = normalizeSearchText(name)

  if (/^cloves?\s+garlic$/.test(cleanName)) {
    return 'garlic'
  }

  return cleanName.replace(/ies$/, 'y').replace(/oes$/, 'o').replace(/s$/, '')
}

function normalizeUnit(unit) {
  const cleanUnit = unit.toLowerCase().trim()

  if (cleanUnit === 'pinches') return 'pinch'
  if (cleanUnit === 'bunches') return 'bunch'
  return cleanUnit.replace(/s$/, '')
}

function getDisplayUnit(unit, quantity) {
  const cleanUnit = unit.trim()

  if (quantity === 1 || cleanUnit.endsWith('s') || !cleanUnit) {
    return cleanUnit
  }

  if (['bulb', 'can', 'clove', 'cup', 'pack', 'packet', 'slice', 'tin', 'handful', 'stalk', 'sprig', 'piece'].includes(cleanUnit)) {
    return `${cleanUnit}s`
  }

  if (cleanUnit === 'pinch') return 'pinches'
  if (cleanUnit === 'bunch') return 'bunches'

  return cleanUnit
}

function formatMergedQuantity(quantity, unit) {
  if (quantity === null) {
    return ''
  }

  const roundedQuantity = Number.isInteger(quantity)
    ? quantity
    : Math.round(quantity * 100) / 100

  return [String(roundedQuantity), getDisplayUnit(unit, roundedQuantity)]
    .filter(Boolean)
    .join(' ')
}

function getShoppingItemDisplay(ingredient, scale) {
  const scaledQuantity = getScaledQuantityValue(ingredient.quantity, scale)

  if (scaledQuantity === null) {
    return {
      name: cleanIngredientName(ingredient.name || ingredient.rawText),
      quantity: '',
      scaledQuantity: null,
    }
  }

  return {
    name: cleanIngredientName(ingredient.name),
    quantity: [
      formatScaledQuantity(ingredient.quantity, scale),
      ingredient.unit,
    ]
      .filter(Boolean)
      .join(' '),
    scaledQuantity,
  }
}

const metricConversion = {
  g: ['mass', 1], kg: ['mass', 1000],
  ml: ['volume', 1], l: ['volume', 1000],
}

function addGeneratedItemToGroup(groupedItems, category, item) {
  if (item.scaledQuantity === null) {
    groupedItems[category].push({ ...item, recipeNotes: [item.note] })
    return
  }

  const unit = normalizeUnit(item.unit)
  const name = normalizeIngredientName(item.name)
  const [unitKey, multiplier] = metricConversion[unit] || [unit, 1]
  let row = groupedItems[category].find((entry) => entry.mergeKey === name)
  if (!row) {
    row = { ...item, mergeKey: name, quantities: new Map(), recipeNotes: [item.note] }
    groupedItems[category].push(row)
  } else {
    row.sourceIds.push(...item.sourceIds)
    row.clearKeys.push(...item.clearKeys)
    row.optionalCount += item.optionalCount
    row.rawText = `${row.rawText}; ${item.rawText}`
    if (!row.recipeNotes.includes(item.note)) row.recipeNotes.push(item.note)
  }

  const quantity = row.quantities.get(unitKey)
  if (quantity) quantity.value += item.scaledQuantity * multiplier
  else row.quantities.set(unitKey, {
    value: item.scaledQuantity * multiplier, multiplier, unit,
  })
  // Only metric mass ↔ mass and metric volume ↔ volume convert here. A
  // cup of flour never merges numerically with grams without an explicit
  // equivalent from the recipe.
  row.quantity = [...row.quantities.values()].map(({ value, multiplier, unit }) =>
    formatMergedQuantity(value / multiplier, unit),
  ).join(' + ')
}

export function getShoppingCheckKey(item) {
  if (item.isManual) return item.id
  return 'recipe-quantity:' + JSON.stringify([...(item.clearKeys || item.sourceIds || [item.id])].sort())
}

function getUsefulGeneratedNote(item) {
  if (!item.recipeNotes || item.recipeNotes.length < 2) {
    return ''
  }

  return item.recipeNotes.join(', ')
}

function sortShoppingItems(items) {
  return [...items].sort((firstItem, secondItem) => {
    return firstItem.name.localeCompare(secondItem.name, undefined, {
      sensitivity: 'base',
    })
  })
}

function cleanShoppingItem(item) {
  return {
    id: item.id,
    isManual: item.isManual,
    name: item.name,
    note: item.isManual ? item.note : getUsefulGeneratedNote(item),
    quantity: item.quantity,
    rawText: item.rawText,
    sourceIds: item.sourceIds || [item.id],
    clearKeys: item.clearKeys || [item.id],
    optional: item.optionalCount ? item.optionalCount === item.sourceIds.length ? 'all' : 'some' : '',
    needsAmountReview: Boolean(item.needsAmountReview),
    sources: item.recipeNotes || (item.note ? [item.note] : []),
  }
}

export function generateShoppingGroups(
  plannedMeals,
  recipes,
  clearedItemIds,
  manualItems = [],
) {
  const groupedItems = Object.fromEntries(
    shoppingCategoryOptions.map((category) => [category, []]),
  )

  plannedMeals.forEach((plannedMeal) => {
    const recipe = findRecipeForMeal(plannedMeal, recipes)

    if (!recipe) {
      return
    }

    const scoped = withRecipeVariant(recipe, plannedMeal.recipeVariant)
    getRecipeIngredients(scoped).forEach((ingredient, index) => {
      const itemId = `${plannedMeal.id}-${index}-${ingredient.rawText}`

      const scale = getServingScale(plannedMeal, recipe)
      const clearKey = 'recipe-contribution:' + JSON.stringify([itemId, scale, ingredient.quantity, ingredient.unit])
      if (clearedItemIds.includes(clearKey) || clearedItemIds.includes(itemId)) {
        return
      }
      const displayItem = getShoppingItemDisplay(ingredient, scale)
      const category = getIngredientCategory(
        displayItem.name || ingredient.name,
        ingredient.unit,
        ingredient.rawText || ingredient.name,
      )

      addGeneratedItemToGroup(groupedItems, category, {
        id: itemId,
        sourceIds: [itemId],
        clearKeys: [clearKey],
        isManual: false,
        name: displayItem.name,
        quantity: displayItem.quantity,
        scaledQuantity: displayItem.scaledQuantity,
        unit: ingredient.unit || '',
        rawText: ingredient.rawText,
        optionalCount: /^optional\s*:/i.test(ingredient.rawText) ||
          (!/\bor\b/i.test(ingredient.rawText) && /(?:,\s*optional|\(\s*optional\s*\))\s*$/i.test(ingredient.rawText))
          ? 1 : 0,
        note: recipe.name,
        needsAmountReview: ingredient.needsAmountReview || displayItem.scaledQuantity === null &&
          (/\d\s*-\s*\d/.test(ingredient.quantity || '') ||
            /^\s*\d+\/\d+\s+(?:super-)?(?:small|medium|large)\s+or\b/i.test(ingredient.rawText || '')),
      })
    })
  })

  manualItems.forEach((item) => {
    const category = resolveShoppingCategory(item.category)

    groupedItems[category].push({
      id: item.id,
      isManual: true,
      name: item.name,
      note: item.note,
      quantity: [item.quantity, item.unit].filter(Boolean).join(' '),
    })
  })

  return shoppingCategoryOptions
    .map((groupName) => ({
      name: groupName,
      color: groupStyles[groupName] || 'stone',
      items: sortShoppingItems(groupedItems[groupName]).map(cleanShoppingItem),
    }))
    .filter((group) => group.items.length > 0)
}
