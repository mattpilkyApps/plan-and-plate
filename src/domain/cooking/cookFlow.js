import { contentHash } from '../recipe/source.js'
import { parseIngredientLine, parseIngredients } from '../../utils/ingredientParser.js'
import { cookingServings, guideSteps, inlineStage, stepTimers, variationName } from './recipeGuide.js'
import { portionWording, sourcePortionHeader } from './portionWording.js'
import { withStepAmounts } from './stepAmounts.js'
import { APPLIANCES, applianceBlock, splitApplianceStep } from './applianceRoutes.js'
import { recipeVariants, withRecipeVariant } from './recipeVariants.js'

const boundaryStart = "(?<![\\p{L}\\p{M}\\p{N}'’-])"
const boundaryEnd = "(?![\\p{L}\\p{M}\\p{N}'’-])"
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const namePattern = (names, flags = 'iu') => names.length
  ? new RegExp(boundaryStart + '(?:' + [...names].sort((a, b) => b.length - a.length).map(escape).join('|') + ')' + boundaryEnd, flags)
  : null
const wholeNumber = /^(?:\d+(?:\.\d+)?|\.\d+)$/
const vulgar = { '¼': 1/4, '½': 1/2, '¾': 3/4, '⅓': 1/3, '⅔': 2/3, '⅛': 1/8, '⅜': 3/8, '⅝': 5/8, '⅞': 7/8 }
const preciseSource = /^(?:(\d+)\s+)?([¼½¾⅓⅔⅛⅜⅝⅞]|\d+\/\d+)(?=\s|[a-z])/i
const attachedVulgar = /^(\d+)([¼½¾⅓⅔⅛⅜⅝⅞])(?=\s|[a-z])/i
const decimalSource = /^(\d+(?:\.\d+)?|\.\d+)(?=\s*[a-z])/i
const dualSource = /^(?:\d[\d\s./]*|[¼½¾⅓⅔⅛⅜⅝⅞])\s*(?:cups?|tbsp|tsp|tablespoons?|teaspoons?|oz|ounces?|lbs?|pounds?)\s*\(\s*(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\s*\)\s+(.+)$/i
const sourceMeasure = /(?:\d|[¼½¾⅓⅔⅛⅜⅝⅞])\s*(?:tbsp|tsp|cups?|tablespoons?|teaspoons?|grams?|ounces?|pounds?|g|kg|ml|l|oz|lbs?)\b/giu
const packedSource = /^(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\s+(tins?|cans?|jars?|packs?|packets?)\b(.*)$/i
const skipScaling = /\b(?:or|about|approximately|approx|around|to taste|extra|optional|level|heaped|rounded|juice of|zest of|divided|large|small|medium)\b|[~≈]|\d\s*(?:[-–—]|to\b)|\(.+\)/i
const supportedEnding = /\b(oil|flour|sugar|butter|milk|stock|cream|cheese|squash|lentils|onions?|potatoes|aubergines|courgettes|carrots|mushrooms|tomatoes|peppers|apples|pears)$/u
const singularOf = { eggs: 'egg', cloves: 'clove', sprigs: 'sprig', cups: 'cup', tins: 'tin', cans: 'can', shallots: 'shallot', aubergines: 'aubergine', courgettes: 'courgette', potatoes: 'potato', carrots: 'carrot', mushrooms: 'mushroom', tomatoes: 'tomato', peppers: 'pepper', apples: 'apple', pears: 'pear', onions: 'onion' }

export function kitchenNumber(quantity) {
  const whole = Math.floor(quantity + 1e-9)
  const small = quantity - whole
  if (Math.abs(small) < 1e-9) return String(whole)
  const unicode = [[1/2, '½'], [1/3, '⅓'], [2/3, '⅔'], [1/4, '¼'], [3/4, '¾'], [1/8, '⅛'], [3/8, '⅜'], [5/8, '⅝'], [7/8, '⅞']]
  const known = unicode.find(([value]) => Math.abs(small - value) < 1e-9)
  if (known) return whole ? `${whole} ${known[1]}` : known[1]
  const rounded = Number(quantity.toPrecision(4))
  return Math.abs(rounded - quantity) < 1e-8 ? String(rounded) : `about ${rounded}`
}

function ingredientLabel(ingredient, scale) {
  const raw = ingredient.rawText || ingredient.name
  if (scale === 1 || !ingredient.quantity) return raw
  const dual = dualSource.exec(raw)
  if (dual && ingredient.unit === dual[2].toLowerCase() &&
      Number(ingredient.quantity) === Number(dual[1]) && !skipScaling.test(dual[3])) {
    return `${kitchenNumber(Number(dual[1]) * scale)} ${ingredient.unit} ${dual[3]}`
  }
  // Preserve packs as packs: 1½ tins isn't a new "600 g tin". Use the
  // original label if the displayed source token can't be proven equivalent.
  const pack = packedSource.exec(raw)
  if (pack && !skipScaling.test(raw)) {
    const [, count = '1', size, unit, kind, item] = pack
    if (ingredient.unit === unit && Number(ingredient.quantity) === Number(count) * Number(size)) {
      const n = Number(count) * scale
      return `${kitchenNumber(n)} × ${size} ${unit} ${kind.replace(/s$/, '')}${n > 1 ? 's' : ''}${item}`
    }
    return `${raw} (original amount)`
  }
  if (/\b(?:tin|can|jar|pack|packet)s?\b/i.test(raw) && /^(?:\d|[¼½¾⅓⅔⅛⅜⅝⅞])/.test(raw)) {
    return `${raw} (original amount)`
  }
  const fraction = preciseSource.exec(raw) || attachedVulgar.exec(raw)
  const decimal = decimalSource.exec(raw)
  const prefix = fraction || decimal
  const [part, denominator] = (fraction?.[2] || '').split('/')
  const parsed = fraction
    ? Number(fraction[1] || 0) + (vulgar[part] || Number(part) / Number(denominator))
    : Number(decimal?.[1])
  const q = ingredient.quantity
  if (!prefix || !wholeNumber.test(q) || Math.abs(parsed - Number(q)) > 1e-9 ||
      skipScaling.test(raw) || /^\s*[/x×-]/i.test(raw.slice(prefix[0].length))) {
    return `${raw} (original amount)`
  }
  let tail = raw.slice(prefix[0].length)
  const quantity = Number(q) * scale
  if (quantity > 1 && Number(q) === 1) {
    const pair = Object.entries(singularOf).find(([, singular]) => new RegExp(`^\\s+${singular}\\b`, 'i').test(tail))
    if (pair) tail = tail.replace(new RegExp(`^(\\s+)${pair[1]}\\b`, 'i'), `$1${pair[0]}`)
  }
  return `${kitchenNumber(quantity)} ${tail.trimStart()}`
}

function ingredientIndex(ingredients) {
  const entries = new Map()
  for (const ingredient of ingredients) {
    const name = ingredient.name?.toLowerCase().trim()
    if (!name || name.length < 3) continue
    const short = name.match(supportedEnding)?.[0]
    const variants = new Set([name, short, singularOf[short], name.endsWith('lasagne sheets') ? 'pasta sheets' : null].filter(Boolean))
    for (const variant of variants) {
      if (!entries.has(variant)) entries.set(variant, [])
      entries.get(variant).push(ingredient)
    }
  }
  return entries
}

function explicitSlice(step, matches) {
  if (!step || !matches) return null
  const knife = [...step.text.matchAll(/(?:^|[.!?;]\s+)(?:thinly\s+)?slice\s+(?:the\s+)?([^.!?;,]+)(?=[.!?;,]|$)/giu)]
  if (knife.length !== 1 || /\b(?:cut|chop|dice|peel|halve|slice[ds]?|slicing)\b/i.test(step.text.slice(knife[0].index + knife[0][0].length))) return null
  // Never infer which slices if this step made more than one batch.
  if (/\b(?:and|or|then|with)\b/i.test(knife[0][1])) return null
  const name = knife[0][1].replace(/\s+(?:(?:thinly|thickly)|into\s+(?:thin|thick|even)\s+slices)$/i, '').trim()
  const possible = matches.get(name.toLowerCase())
  return possible?.length === 1 ? possible[0].name : null
}

function references(step, previous, index) {
  const unresolved = /\bthe\s+slices\b/i
  if (!unresolved.test(step.instruction)) return step
  const from = previous?.stage === step.stage ? explicitSlice(previous, index) : null
  const recognised = from && /(?:^|\s)(?:aubergines?|courgettes?|potatoes?|carrots?|mushrooms?|tomatoes?|peppers?|apples?|pears?|onions?)$/i.test(from)
  const name = from?.replace(/\S+$/, (word) => singularOf[word] || word)
  const count = [...step.instruction.matchAll(/\b(?:slices|sliced)\b/gi)].length
  if (recognised && count === 1 && !/\b(?:or|other|remaining)\b/i.test(step.instruction)) {
    return { ...step, instruction: step.instruction.replace(unresolved, (phrase) => `${phrase.slice(0, 3)} ${name} slices`) }
  }
  return { ...step, checkReference: true }
}

function stageKey(label) {
  return label.toLowerCase().trim().replace(/^to (?:make|prepare|assemble|finish) the |^for (?:the )?/u, '')
    .replace(/\s*\([^)]*\)\s*$/, '').replace(/^rag[uù] bolognese$/, 'ragu').trim()
}

function ingredientGroups(recipe) {
  const data = recipe.chefIngredientGroups
  if (!data?.sections?.length || typeof recipe.ingredients !== 'string' ||
      data.revision !== contentHash(recipe.ingredients)) return new Map()
  const rows = recipe.ingredients.split('\n')
  return new Map(data.sections.map(({ name, startIndex }, i) => [
    stageKey(name), rows.slice(startIndex, data.sections[i + 1]?.startIndex ?? rows.length)
      .map(parseIngredientLine).filter(Boolean),
  ]))
}

function methodChoices(source) {
  const stated = source.some(({ text }) =>
    /\b(?:two cooking methods|two ways to cook|choose (?:a|one) cooking method|choose one of (?:these|the) (?:two )?methods)\b/i.test(text))
  if (!stated) return []
  const labels = [...new Set(source.map(({ stage }) => stage).filter((stage) => /^to cook in\b/i.test(stage)))]
  return labels.length === 2 ? labels : []
}

const cardinal = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
function hasFixedYield(steps, base) {
  return steps.some(({ text }) => [...text.matchAll(/\binto\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:even|equal)\b[^.!?;]{0,30}\b(?:pieces|rolls|portions|balls|buns|rounds)\b/gi)]
    .some(([, count]) => (Number(count) || cardinal.indexOf(count.toLowerCase())) === base))
}

function generalFlow(recipe, source, servings, ingredients, scale) {
  const index = ingredientIndex(ingredients)
  const groups = ingredientGroups(recipe)
  return withStepAmounts(recipe, source, servings).map((raw, idx) => {
    const stageItems = groups.get(stageKey(raw.stage)) || []
    const stageIndex = ingredientIndex(stageItems)
    const names = namePattern([...new Set([...index.keys(), ...stageIndex.keys()])], 'giu')
    const step = references({ ...raw, instruction: raw.instruction.replace(inlineStage, '') }, source[idx - 1], index)
    const related = new Map()
    for (const match of names ? step.instruction.matchAll(names) : []) {
      const prior = step.instruction.slice(0, match.index)
      // An explicit exclusion isn't something to set out for this action.
      if (/\b(?:except|but not|without|skip|omit|do not add)\s+(?:(?:any|the)\s+)?$/i.test(prior)) continue
      const term = match[0].toLowerCase()
      const candidates = stageIndex.get(term) || index.get(term)
      if (candidates?.length !== 1) continue
      const entry = candidates[0]
      if (step.measures.some((amount) => amount.toLowerCase().endsWith(entry.name.toLowerCase()))) continue
      related.set(entry.rawText || entry.name, entry)
    }
    const stageList = /^to (?:make|prepare)\b/i.test(raw.text) || source[idx - 1]?.stage !== raw.stage
    const prep = stageList ? stageItems.map((entry) => ingredientLabel(entry, scale)) : []
    const stageRaw = stageList ? new Set(stageItems.map((entry) => entry.rawText || entry.name)) : null
    return {
      ...step,
      prep,
      recipeAmounts: [...related].filter(([key]) => !stageRaw?.has(key)).map(([, entry]) => ingredientLabel(entry, scale)),
      checkScale: !step.checkPortion && scale !== 1 && ([...raw.text.matchAll(sourceMeasure)].length > step.measures.length ||
        /\b(?:divide|split|portion)\b[^.!?]{0,35}\b\d+\s+(?:plates|bowls|pieces|portions)\b/i.test(raw.text)),
    }
  })
}

// Authored from the source recipe; each card retains the source step it came
// from. If the method, ingredient list or base yield changes, don't reuse it.
const lasagneSignature = '0d3f05fc'
function lasagneFlow(source, scale) {
  const q = (value, unit, one, many = one) => {
    const n = value * scale
    return [kitchenNumber(n), unit, n > 1 ? many : one].filter(Boolean).join(' ')
  }
  const aubergine = q(2, '', 'aubergine', 'aubergines')
  const oilA = q(2, 'tbsp', 'olive oil')
  const oilB = q(1, 'tbsp', 'olive oil')
  const onion = q(1, '', 'onion', 'onions')
  const garlic = q(2, '', 'garlic clove', 'garlic cloves')
  const oregano = q(1, 'tsp', 'dried oregano')
  const tomatoes = q(2, '', '× 400 g tin chopped tomatoes', '× 400 g tins chopped tomatoes')
  const lentils = q(1, '', '× 400 g tin green lentils', '× 400 g tins green lentils')
  const butter = q(40, 'g', 'butter')
  const flour = q(40, 'g', 'plain flour')
  const milk = q(600, 'ml', 'unsweetened oat milk')
  const nutmeg = q(0.25, 'tsp', 'ground nutmeg')
  const pasta = q(250, 'g', 'lasagne sheets')
  const cheese = q(150, 'g', 'mozzarella')
  const roast = 'Roast the aubergines'
  const filling = 'Make the lentil filling'
  const sauce = 'Make the white sauce'
  const bake = 'Assemble & bake'
  const cards = [
    [0, roast, 'Heat the oven to 210°C / 190°C fan.', [], 'Get out baking trays, a knife and a chopping board.'],
    [0, roast, 'Slice the aubergines and brush the slices with olive oil. Keep the rest of the oil for the onion.', [aubergine, oilA]],
    [1, roast, 'Spread the oiled aubergine slices on the baking trays. Roast for 20–25 minutes, until tender.', [], 'You can start the filling while the aubergines roast.'],
    [2, filling, 'Dice the onion. Soften it in the remaining olive oil for 8 minutes.', [onion, oilB], 'Get out a pan for the filling.'],
    [2, filling, 'Stir the crushed garlic and dried oregano into the softened onion. Cook for 30 seconds.', [`${garlic}, crushed`, oregano]],
    [3, filling, 'Add the chopped tomatoes and drained green lentils to the onion. Simmer uncovered for 15 minutes, then season to taste.', [tomatoes, `${lentils}, drained`, 'Salt and pepper, to taste']],
    [4, sauce, 'Melt the butter in a saucepan. Stir in the flour and cook for 1 minute.', [butter, flour], `Get out a saucepan and a whisk. Measure ${milk} for the next card before you start.`],
    [5, sauce, 'Gradually whisk the oat milk into the flour and butter mixture.', [milk]],
    [5, sauce, 'Simmer the white sauce for 5 minutes, stirring, until it coats a spoon.', []],
    [6, sauce, 'Stir the nutmeg into the white sauce. Check the seasoning, then take the saucepan off the heat.', [nutmeg]],
    [7, bake, 'Layer the lentil filling, roasted aubergine slices, lasagne sheets and white sauce in the baking dish. Repeat, keeping enough white sauce to cover the top sheets completely.', ['Lentil filling', 'Roasted aubergine slices', pasta, 'White sauce'], 'Get out a baking dish.'],
    [8, bake, 'Tear the mozzarella over the lasagne. Bake for 30–35 minutes, until the pasta is tender and the top bubbles.', [cheese]],
    [9, bake, 'Rest the lasagne for 10 minutes before slicing.', []],
  ]
  return cards.map(([sourceIndex, stage, instruction, measures, cue], i) => {
    const original = source[sourceIndex]
    const id = `lasagne-guide-${i + 1}-${original.id}`
    return {
      id, stage, instruction, measures, cue, text: original.text,
      timers: stepTimers(instruction).map((timer) => ({ ...timer, id: `${id}/${timer.offset}` })),
      customTimer: `${id}/custom`,
    }
  })
}

export function cookFlow(recipe, servings, choice = null) {
  let source = guideSteps(recipe)
  if (!source.length) return { steps: [], ingredients: [], needsReview: false }
  const base = cookingServings(recipe.servings)
  const requested = cookingServings(servings, base)
  const variants = recipeVariants(recipe, source)
  const methods = methodChoices(source)
  const variations = [...new Set(source.map(({ stage }) => variationName(stage)).filter(Boolean))]
  const appliance = !variations.length && !methods.length && applianceBlock(source)
  const choices = variants?.labels || (variations.length ? ['Base recipe', ...variations] : appliance ? APPLIANCES : methods)
  const choiceKind = variations.length ? 'variant' : appliance ? 'appliance' : 'method'
  let storage = []
  const afterCooking = ({ stage }) => /^to (?:store|dispose of (?:used )?(?:cooking )?oil)$|^storage information$/i.test(stage)
  const storageAt = source.findIndex(afterCooking)
  if (storageAt > 0 && source.slice(storageAt).every(afterCooking)) {
    storage = source.slice(storageAt).map(({ text }) => text)
    source = source.slice(0, storageAt)
  }
  const selected = choices.includes(choice) ? choice : null
  const guidedServings = methods.length || hasFixedYield(source, base) ? base : requested
  const scale = guidedServings / base
  const method = recipe.method || recipe.instructions || ''
  const first = (Array.isArray(method) ? method[0] : method.split('\n')[0]) || ''
  const originalPortions = Number(sourcePortionHeader(first)?.[1])
  if (selected) source = source.filter(({ stage }) => variations.length
    ? !variationName(stage) || variationName(stage) === selected
    : !methods.includes(stage) || stage === selected)
  if (appliance && selected) source = source.flatMap((step) =>
    step === appliance.step ? splitApplianceStep(appliance, selected) : [step])
  const unlinkedVariant = variations.length > 0 && !variants
  if (variants && selected) recipe = withRecipeVariant(recipe, selected, variants)
  source = source.map((raw) => {
    const step = portionWording(raw, originalPortions, guidedServings)
    const text = step.text
    const checkRoute = /^(?:alternatively[, ]|if (?:you(?:'re| are) |using ))/i.test(text) ||
      /\b(?:oven or (?:the )?air fryer|air fryer or (?:the )?oven|if air[- ]frying|if using (?:an? |the )?(?:air fryer|oven)|for (?:the )?air fryer)\b/i.test(text)
    return checkRoute ? { ...step, checkRoute: true, timers: [] } : step
  })
  const ingredients = recipe.parsedIngredients?.length ? recipe.parsedIngredients : parseIngredients(recipe.ingredients || '')
  const authored = recipe.id === 'preview-lentil-lasagne' &&
    contentHash(JSON.stringify([recipe.servings, recipe.ingredients, recipe.method])) === lasagneSignature
  const steps = authored ? lasagneFlow(source, scale) : generalFlow(recipe, source, guidedServings, ingredients, scale)
  return {
    steps,
    ingredients: ingredients.map((entry) => ingredientLabel(entry, scale)),
    needsReview: steps.some(({ checkAmount, checkReference, checkScale, checkRoute, checkPortion }) => checkAmount || checkReference || checkScale || checkRoute || checkPortion),
    choices, selected, choiceKind, unlinkedVariant, storage, guidedServings, batchLimited: requested !== guidedServings,
    authored,
  }
}
