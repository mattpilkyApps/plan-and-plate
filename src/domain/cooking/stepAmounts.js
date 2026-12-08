import { parseIngredients } from '../../utils/ingredientParser.js'
import { cookingServings } from './recipeGuide.js'

const fractions = {
  half: '1/2', third: '1/3', quarter: '1/4',
  'a half': '1/2', 'a third': '1/3', 'a quarter': '1/4',
  'one half': '1/2', 'one third': '1/3', 'one quarter': '1/4',
  'two thirds': '2/3', 'three quarters': '3/4',
  '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4',
  '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8',
}
const words = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }
const units = {
  g: 'g', gram: 'g', kg: 'kg', kilogram: 'kg', ml: 'ml', millilitre: 'ml', milliliter: 'ml',
  l: 'l', litre: 'l', liter: 'l', tsp: 'tsp', teaspoon: 'tsp', tbsp: 'tbsp', tablespoon: 'tbsp',
  oz: 'oz', ounce: 'oz', lb: 'lb', pound: 'lb', cup: 'cup',
}
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const alternatives = (list) => [...list].sort((a, b) => b.length - a.length).map(escape).join('|')
const simplify = (text) => text.toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim()
const singular = (word) => word.replace(/(?:shallot|clove|sprig|onion|egg|lemon|lime|carrot)s$/i, (match) => match.slice(0, -1))
const portionValue = `(?:${alternatives(Object.keys(fractions))}|[1-9]\\d*\\s*\\/\\s*[1-9]\\d*)`
const fractionPrefix = new RegExp(`(?:^|[^\\p{L}\\p{N}./-])(${portionValue})\\s+(?:(?:of\\s+)?(?:the|your)\\s+|of\\s+)$`, 'iu')
const restPrefix = /\b(?:(?:the\s+)?(?:rest|remainder)\s+of\s+(?:the\s+)?|(?:the\s+)?(?:remaining|rest of your)\s+)$/i
const explicitPrefix = new RegExp(`(?:^|[^\\p{L}\\p{N}./-])(\\d+\\s+\\d+/\\d+|\\d+\\s*[¼½¾⅓⅔⅛⅜⅝⅞]|\\d+/\\d+|\\d+(?:\\.\\d+)?|${portionValue}|${alternatives(Object.keys(words))})\\s*(?:(${alternatives(Object.keys(units))})s?\\s+(?:of\\s+(?:the\\s+)?)?|\\s+)$`, 'iu')
const unresolvedPortion = new RegExp(`(?:^|[^\\p{L}\\p{N}./-])(?:${portionValue}\\s+(?:(?:of\\s+)?(?:the|your)\\s+|of\\s+)|(?:rest|remainder)\\s+of\\s+(?:the\\s+)?|remaining\\s+)(?=[\\p{L}])`, 'giu')
const aliasable = /\b(oil|butter|flour|sugar|cheese|stock|milk|vinegar|cream|salt|basil|thyme|shallots?|onions?|eggs?)$/i
// Don't treat a passing mention as proof that a measured amount was used.
const uncertainUse = /\b(?:if|optional(?:ly)?|about|approximately|approx|roughly|around|up to|at least|as needed|to taste|a little|a splash|a drizzle|or|per|each|times|divide|split|measure|have|left|leftover)\b/i
const reservation = /\b(?:reserve[ds]?|save[ds]?|set aside|keep)\b/i
const softUse = /^(?:\s*,?\s+(?:mixture|blend|dressing|sauce|infusion|from|or|if|per|each|as needed|to taste)\b|\s*\/)/i
// A clearly separate warming task hasn't spent any of the ingredient.
const warmForLater = /(?:^|[.!?;]\s+)(?:heat|warm)\s+(?:the\s+)?$/i
const standsAlone = /^\s+separately\s*(?:[.!?;]|$)/i
const uncertainSource = /[~≈]|\b(?:or|about|approximately|approx|around|to taste|plus|extra|optional|heaped|rounded|level|juice of|zest of|divided into)\b|\d\s*[-–—]\s*\d/i

function amountValue(raw) {
  let value = simplify(String(raw)).replace(/\s*\/\s*/g, '/')
  if (Object.hasOwn(words, value)) return words[value]
  value = value.replace(/[¼½¾⅓⅔⅛⅜⅝⅞]/g, (symbol) => ` ${fractions[symbol]}`).trim()
  if (Object.hasOwn(fractions, value)) value = fractions[value]
  const match = /^(?:(\d+)\s+)?(\d+)\/(\d+)$/.exec(value)
  if (match) return Number(match[1] || 0) + Number(match[2]) / Number(match[3])
  return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value) ? Number(value) : NaN
}

function displayAmount(amount, { name, unit }) {
  const whole = Math.floor(amount + 1e-10)
  const fraction = amount - whole
  let number = String(whole)
  if (Math.abs(fraction) > 1e-10) {
    const denominator = [2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24].find((d) => Math.abs(fraction * d - Math.round(fraction * d)) < 1e-9)
    const rounded = Number(amount.toPrecision(4))
    number = denominator
      ? `${whole ? whole + ' ' : ''}${Math.round(fraction * denominator)}/${denominator}`
      : `${Math.abs(rounded - amount) > 1e-10 ? 'about ' : ''}${rounded}`
  }
  const label = !unit && amount === 1 ? name.replace(/\S+$/, singular) : name
  return [number, unit === 'cup' && amount > 1 ? 'cups' : unit, label].filter(Boolean).join(' ')
}

export function withStepAmounts(recipe, steps, servings) {
  const scale = cookingServings(servings, recipe.servings) / cookingServings(recipe.servings)
  const ingredients = recipe.parsedIngredients?.length ? recipe.parsedIngredients : parseIngredients(recipe.ingredients || '')
  const aliases = new Map()
  for (const ingredient of ingredients) {
    const name = simplify(ingredient.name || '')
    if (!name) continue
    const rawUnit = (ingredient.unit || '').toLowerCase()
    const unit = units[rawUnit] || units[rawUnit.replace(/s$/, '')]
    const raw = ingredient.rawText || ''
    const total = (!rawUnit || unit) && !uncertainSource.test(raw) &&
      !/\b(?:to\s+serve|for\s+serving|to\s+grease|for\s+greasing)\b/i.test(raw)
      ? amountValue(ingredient.quantity || '') : NaN
    const entry = { name, unit, total, used: 0, uncertain: false }
    const short = name.match(aliasable)?.[0] || ''
    const plural = singular(name)
    // Only add a reverse plural for count nouns we can safely inflect.
    const reverse = !rawUnit && singular(name + 's') === name ? name + 's' : ''
    for (const alias of new Set([name, short, plural, singular(short), reverse].filter(Boolean))) {
      if (!aliases.has(alias)) aliases.set(alias, [])
      aliases.get(alias).push(entry)
    }
  }
  const names = aliases.size
    ? new RegExp(`(?<![\\p{L}\\p{M}'’])(?:${alternatives(aliases.keys())})(?![\\p{L}\\p{M}])`, 'giu')
    : null

  return steps.map((step) => {
    if (step.checkPortion) return { ...step, instruction: step.text, measures: [], checkAmount: false }
    let cursor = 0
    let instruction = ''
    const measures = []
    const coveredPortions = []
    let checkAmount = false
    for (const match of names ? step.text.matchAll(names) : []) {
      const index = match.index
      const end = index + match[0].length
      const entries = aliases.get(simplify(match[0]))
      const before = step.text.slice(cursor, index)
      const after = step.text.slice(end)
      const rest = restPrefix.exec(before)
      const fraction = rest ? null : fractionPrefix.exec(before)
      const explicit = rest || fraction ? null : explicitPrefix.exec(before)
      // A fraction followed by a recognised measurement unit is an explicit amount.
      const prefix = rest || fraction || explicit
      const divided = Boolean(rest || fraction)
      const unit = explicit?.[2] ? units[explicit[2].toLowerCase()] : undefined
      const amount = amountValue(fraction?.[1] || explicit?.[1] || '')
      const start = prefix ? cursor + prefix.index + prefix[0].search(/[^\s,;:.!?()]/) : index
      const clauseBefore = step.text.slice(0, start).split(/[.!?;\n]/).at(-1)
      // Preserve unknown modifiers (e.g. "sesame oil" when only olive oil is listed).
      const qualified = !divided && !explicit && /\b(?:sesame|vegetable|sunflower|rapeseed|coconut|peanut|neutral|avocado|chilli|canola)\s+$/i.test(before)
      const entry = entries.length === 1 && !qualified ? entries[0] : null
      const reserve = /\b(?:reserve|set aside|save|keep)\s*$/i.test(clauseBefore)
      const reliable = prefix && entry && Number.isFinite(entry.total) && entry.total > 0 &&
        !softUse.test(after) && !uncertainUse.test(clauseBefore) &&
        (reserve || !reservation.test(clauseBefore)) &&
        !/[-–—/]\s*$/u.test(before.slice(0, start - cursor)) &&
        !/\b(?:a splash of|a drizzle of|a little of|juice of|zest of|half|one and a half|roughly|approximately|between|\d+\s+to)\s*$/i.test(clauseBefore)
      const quantity = !reliable ? NaN
        : rest ? (!entry.uncertain && entry.used > 0 && !reserve ? entry.total - entry.used : NaN)
        : fraction ? (!entry.uncertain && entry.used === 0 && amount > 0 && amount < 1 ? entry.total * amount : NaN)
        : unit === entry.unit ? amount : NaN

      if (divided) {
        coveredPortions.push([start, end])
        if (!(quantity > 0 && quantity <= entry.total - entry.used + 1e-9)) checkAmount = true
      }
      if (quantity > 0 && quantity <= entry.total - entry.used + 1e-9) {
        const measure = displayAmount(quantity * scale, entry)
        // Rewrite only the proved span. Keep timings, temperatures and the source step intact.
        instruction += step.text.slice(cursor, start) + measure
        cursor = end
        measures.push(measure)
        if (reserve) entry.uncertain = true
        else entry.used += quantity
      } else if (!prefix && warmForLater.test(before) && standsAlone.test(after)) {
        // Leave the original warming instruction intact without debiting the recipe total.
      } else {
        for (const possible of entries) possible.uncertain = true
      }
    }
    instruction += step.text.slice(cursor)
    for (const match of step.text.matchAll(unresolvedPortion)) {
      if (!coveredPortions.some(([start, end]) => match.index + match[0].length > start && match.index < end)) {
        checkAmount = true
      }
    }
    return { ...step, instruction, measures, checkAmount }
  })
}
