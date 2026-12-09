import { isInstructionLikeIngredientLine, isRejectedIngredientLine, parseIngredients } from './ingredientParser.js'
import { isIngredientPreferenceNote, isPreparationContinuation } from './ingredientPreparation.js'
import { endChoice, isChoiceHeading } from './ingredientChoices.js'
import { classifyRecipeBlock } from './recipeSignals.js'
import { getHeading, startsWithQuantity, isNoiseLine, isMethodHeading, isStopHeading, isIngredientsHeading, isNutritionHeading } from './recipeText.js'

export function isIngredientContinuation(text, servingSection = false) {
  if (/^\(optional\)$/i.test(text)) return true
  if (/^optional (?:garnishes?|toppings?)\s*:?$/i.test(text)) return false
  if (/^\(\s*(?:or|for a|about|preferably|see\s+(?:tip|note))\b/i.test(text)) return true
  if (/^optional\s*:\s*(?:\d|[¼½¾⅓⅔⅛⅜⅝⅞]|a\s+(?:(?:small|large)\s+)?(?:handful|pinch)\b)/i.test(text)) return false
  return (
    /^(?:or\b|to serve\b|for serving\b|to taste\b|optional\b|plus\b|such as\b|and\b.*\bto serve\b)/i.test(text) ||
    isIngredientPreferenceNote(text) ||
    isPreparationContinuation(text) ||
    (servingSection && /^and\b/i.test(text)) ||
    /^(?:leaves|juice only|zest only|crumbled)$/i.test(text)
  )
}

// Plain clipboard copies routinely lose the heading level from recipe cards.
const componentLabel = /^(?:[\p{L}’'-]+\s+){0,4}(?:tangzhong|roux|ragu(?: bolognese)?|ragù|ragout|sauce|béchamel|lasagna|lasagne|brownies|cake|frosting|icing|batter|topping|filling|dressing|pastry|dough|crust|assembly|marinade|dredge|crumbing|seasoning|stew|curry|glaze|wash|preferment|levain|ingredients)$/iu
const colonComponent = /^(?:[\p{L}’'-]+\s+){0,5}(?:rice|saffron|biryani|garnish|beef|coating|dusting|frying|layering|risotto|finishes|serving|pork)$/iu
export function isIngredientSubsection(line, nextLine) {
  const text = getHeading(line.text).replace(/[*†]+$/, '').replace(/\s*\([^)]*\)$/, '').trim()
  if (!line.bullet && /^for serving optional$/i.test(text)) return true
  const nextFood = startsWithQuantity(nextLine?.text || '') ? nextLine.text : ''
  if (!line.bullet && nextFood && (
    /^[\p{L} -]{2,22} and (?:marinade|coating)$/iu.test(text) ||
    /^(?:rice|spinach)$/i.test(text) && new RegExp(`\\b${text}\\b`, 'i').test(nextFood)
  )) return true
  if (!line.bullet && /^.+ variation$/i.test(text) && nextLine &&
      /^(?:base recipe\b|[\d¼½¾⅓⅔⅛⅜⅝⅞])/i.test(nextLine.text)) return true
  if (!line.headingLevel && /^(?:for greasing|for dusting|for drizzling|for brushing)\b/i.test(text)) return false
  const nextStartsIngredient = nextLine && !isNoiseLine(nextLine.text) &&
    !isMethodHeading(nextLine.text) && !isStopHeading(nextLine.text) &&
    !isIngredientContinuation(nextLine.text)
  return (
    /^for\s+(?:the\s+)?/i.test(text) ||
    (!line.bullet && nextStartsIngredient && (
      (startsWithQuantity(nextLine.text) &&
        /^(?:tangzhong|roux|ragu(?: bolognese)?|ragù|ragout|sauce|white sauce|cheese sauce|béchamel|dough|batter|filling|icing|topping|frosting|dressing|pastry|crust|marinade|curry|egg wash|preferment|stiff levain|glaze|mashed potato|cheesy crust|soy marinated tofu|sesame rice|spicy peanut sauce|other ingredients|base recipe|assembly|lasagna|lasagne|biryani|finishes)$/i.test(text)) ||
      (line.text.endsWith(':') && (componentLabel.test(text) || colonComponent.test(text) ||
        /^(?:crispy onions|mushrooms|schnitzel|the rest of your ingredients|to (?:cook|marinate|prepare|complete|roast|make)\b.*)$/i.test(text)))
    )) ||
    (line.headingLevel > 0 && !startsWithQuantity(text) && !isIngredientContinuation(text)) ||
    (/^(?:to serve|for serving|garnish(?:es)?|optional(?: ingredients| toppings?| garnishes?)?)$/i.test(text) &&
      (line.headingLevel > 0 || line.text.endsWith(':') || nextStartsIngredient))
  )
}

function isMeasureOnly(text) {
  return /^(?:\d+(?:[./]\d+)?(?:\s+\d+\/\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞])\s*(?:g|kg|ml|l|tsp|tbsp|cups?|tablespoons?|teaspoons?|oz|lbs?|large|small)?$/i.test(text)
}

function appendIngredient(ingredients, line, servingSection = false) {
  const text = line.text.replace(/\s+[†‡]+$/u, '').trim()
  const previous = ingredients.at(-1) || ''
  if (!line.bullet && (
    /^sheets?$/i.test(text) && /\blasagne$/i.test(previous) ||
    /^sprigs?,\s*(?:leaves|stems)\b/i.test(text) && startsWithQuantity(previous) ||
    /^cloves?(?:,|$)/i.test(text) && /\bgarlic$/i.test(previous) && startsWithQuantity(previous)
  )) {
    ingredients[ingredients.length - 1] += ' ' + text
    return
  }
  if (ingredients.length && isMeasureOnly(ingredients.at(-1)) && !startsWithQuantity(text)) {
    ingredients[ingredients.length - 1] += ' ' + text
    return
  }
  if (
    ingredients.length &&
    !line.bullet &&
    isIngredientContinuation(text, servingSection)
  ) {
    const joiner = /^(?:or\b|and\b|leaves$)/i.test(text) ? ' ' : ', '
    ingredients[ingredients.length - 1] += joiner + text
    return
  }
  if (
    /^for\s+(?:the\s+)?/i.test(text) ||
    isRejectedIngredientLine(text) ||
    (isInstructionLikeIngredientLine(text) && !startsWithQuantity(text)) ||
    text.length > 200
  ) {
    return
  }
  ingredients.push(text)
}


export function extractRecipeIngredients(lines) {
  const ingredients = []
  const sections = []
  const notes = []
  let servingSection = false
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (ingredients.length && /^you will need:?$/i.test(line.text) &&
        /^(?:an?\s+)?(?:pasta machine|food processor|blender|cake tin|rolling pin|piping bag|kitchen thermometer)\b/i.test(lines[index + 1]?.text || '')) break
    if (isIngredientsHeading(line.text) || isNoiseLine(line.text)) continue
    if (/^(?:serves|servings|yield)\s*:?$/i.test(line.text) && /^\d{1,2}(?:\s+servings?)?$/i.test(lines[index + 1]?.text || '')) {
      index += 1
      continue
    }
    if (isChoiceHeading(line.text)) {
      ingredients.push(line.text)
      let end = index + 1
      for (; end < lines.length && startsWithQuantity(lines[end].text); end += 1) {
        appendIngredient(ingredients, lines[end], false)
      }
      ingredients.push(endChoice)
      index = end - 1
      continue
    }
    if (/^you(?:'|’)ll also need:?$/i.test(line.text)) {
      // Meal kits commonly list pantry extras as one short comma-separated
      // row. Only split plain ingredient names, not prose or nested choices.
      const raw = lines[index + 1]?.text || ''
      const list = raw.replace(/\s+\(or dietary alternatives\)$/i, '').split(',').map((item) => item.trim())
      if (list.length >= 2 && list.length <= 12 && list.every((item) =>
        /^[\p{L}][\p{L}’' -]{1,32}$/u.test(item) && !isRejectedIngredientLine(item) && !isInstructionLikeIngredientLine(item))) {
        const listed = new Set(parseIngredients(ingredients.join('\n')).map(({ name }) => name.toLowerCase()))
        for (const item of list) {
          if (!listed.has(item.toLowerCase())) ingredients.push(item)
          listed.add(item.toLowerCase())
        }
        index += 1
      }
      continue
    }
    if (/^\s*(?:[*†]+\s*)?(?:for best results, measure ingredients|use the greater amount in the winter)\b/i.test(line.text)) {
      notes.push(line.text)
      continue
    }
    if (/^\s*(?:[*†]+\s*)?see\s+(?:[“"]?tips?\b|test kitchen note\b)/i.test(line.text)) {
      notes.push(line.text)
      continue
    }
    if (/^\(optional\)$/i.test(line.text)) {
      if (ingredients.length > (sections.at(-1)?.startIndex ?? 0)) {
        ingredients[ingredients.length - 1] += ' ' + line.text
      } else {
        notes.push(line.text)
      }
      continue
    }
    if (isNutritionHeading(line.text) && !ingredients.length) continue
    if (isStopHeading(line.text) || isMethodHeading(line.text)) break
    if (isIngredientPreferenceNote(line.text)) {
      const previous = ingredients.at(-1)
      const adjacentIngredient = ingredients.length > (sections.at(-1)?.startIndex ?? 0) &&
        previous.endsWith(lines[index - 1].text) && !isMeasureOnly(previous)
      if (adjacentIngredient && !line.bullet && !line.blankBefore && !line.headingLevel) {
        ingredients[ingredients.length - 1] += ', ' + line.text
      } else {
        notes.push(line.text)
      }
      continue
    }
    const label = getHeading(line.text)
    const titledComponent = !line.bullet && /^rice$/i.test(label) &&
      sections.length > 0 && lines.slice(index + 1, index + 5)
        .some(({text}) => startsWithQuantity(text) && /\brice\b/i.test(text))
    if (titledComponent || isIngredientSubsection(line, lines[index + 1])) {
      sections.push({ name: line.text.replace(/[:*†]+$/, '').trim(), startIndex: ingredients.length })
      servingSection = /^(?:to serve|for serving)$/i.test(getHeading(line.text))
      continue
    }
    // A per-ingredient cost is not an aisle product or a cooking quantity.
    const foodLine = /^(?:\d|[¼½¾⅓⅔⅛⅜⅝⅞]|(?:a )?(?:pinch|handful|few)\b)/i.test(line.text)
      ? { ...line, text: line.text.replace(/,\s*[$£€]\d+[.,]\d{2}(?=\s*\))/g, '').replace(/\s*\([$£€]\d+[.,]\d{2}\)\s*$/, '') }
      : line
    const { type } = classifyRecipeBlock(foodLine)
    if (type === 'FOOTER') break
    if (['ADVERTISEMENT', 'PRODUCT', 'NAVIGATION', 'PROMOTION'].includes(type) && !startsWithQuantity(foodLine.text)) continue
    appendIngredient(ingredients, line, servingSection)
  }
  return { ingredients, sections, notes }
}
