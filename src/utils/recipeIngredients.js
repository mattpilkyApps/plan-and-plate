import { isInstructionLikeIngredientLine, isRejectedIngredientLine } from './ingredientParser.js'
import { isIngredientPreferenceNote, isPreparationContinuation } from './ingredientPreparation.js'
import { classifyRecipeBlock } from './recipeSignals.js'
import { getHeading, startsWithQuantity, isNoiseLine, isMethodHeading, isStopHeading, isIngredientsHeading, isNutritionHeading } from './recipeText.js'

export function isIngredientContinuation(text, servingSection = false) {
  if (/^\(optional\)$/i.test(text)) return true
  if (/^optional (?:garnishes?|toppings?)\s*:?$/i.test(text)) return false
  if (/^\(\s*(?:or|preferably|see\s+(?:tip|note))\b/i.test(text)) return true
  if (/^optional\s*:\s*(?:\d|[¼½¾⅓⅔⅛⅜⅝⅞]|a\s+(?:(?:small|large)\s+)?(?:handful|pinch)\b)/i.test(text)) return false
  return (
    /^(?:or\b|to serve\b|for serving\b|to taste\b|optional\b|plus\b|such as\b|and\b.*\bto serve\b)/i.test(text) ||
    isIngredientPreferenceNote(text) ||
    isPreparationContinuation(text) ||
    (servingSection && /^and\b/i.test(text)) ||
    /^(?:leaves|juice only|zest only)$/i.test(text)
  )
}

export function isIngredientSubsection(line, nextLine) {
  const text = getHeading(line.text).replace(/[*†]+$/, '').replace(/\s*\([^)]*\)$/, '').trim()
  if (!line.headingLevel && /^(?:for greasing|for dusting|for drizzling|for brushing)\b/i.test(text)) return false
  const nextStartsIngredient = nextLine && !isNoiseLine(nextLine.text) &&
    !isMethodHeading(nextLine.text) && !isStopHeading(nextLine.text) &&
    !isIngredientContinuation(nextLine.text)
  return (
    /^for\s+(?:the\s+)?/i.test(text) ||
    (!line.bullet && /^(?:tangzhong|roux|ragu(?: bolognese)?|ragù|ragout|cheese sauce|white sauce|béchamel|lasagna|lasagne|brownies|cake|frosting|icing|batter|topping|filling|dressing|sauce|pastry|dough|crust|assembly)$/i.test(text) &&
      nextStartsIngredient && (line.text.endsWith(':') || startsWithQuantity(nextLine.text))) ||
    (line.headingLevel > 0 && !startsWithQuantity(text) && !isIngredientContinuation(text)) ||
    (/^(?:to serve|for serving|optional(?: toppings?| garnishes?)?)$/i.test(text) &&
      (line.headingLevel > 0 || line.text.endsWith(':') || nextStartsIngredient))
  )
}

function isMeasureOnly(text) {
  return /^(?:\d+(?:[./]\d+)?(?:\s+\d+\/\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞])\s*(?:g|kg|ml|l|tsp|tbsp|cups?|tablespoons?|teaspoons?|oz|lbs?|large|small)?$/i.test(text)
}

function appendIngredient(ingredients, line, servingSection = false) {
  const text = line.text
  const previous = ingredients.at(-1) || ''
  if (!line.bullet && (
    /^sheets?$/i.test(text) && /\blasagne$/i.test(previous) ||
    /^sprigs?,\s*(?:leaves|stems)\b/i.test(text) && startsWithQuantity(previous)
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
    if (isIngredientSubsection(line, lines[index + 1])) {
      sections.push({ name: line.text.replace(/[:*†]+$/, '').trim(), startIndex: ingredients.length })
      servingSection = /^(?:to serve|for serving)$/i.test(getHeading(line.text))
      continue
    }
    const { type } = classifyRecipeBlock(line)
    if (type === 'FOOTER') break
    if (['ADVERTISEMENT', 'PRODUCT', 'NAVIGATION', 'PROMOTION'].includes(type) && !startsWithQuantity(line.text)) continue
    appendIngredient(ingredients, line, servingSection)
  }
  return { ingredients, sections, notes }
}
