import { contentHash } from '../recipe/source.js'
import { parseIngredients } from '../../utils/ingredientParser.js'
import { guideSteps, variationName } from './recipeGuide.js'

export const BASE_VARIANT = 'Base recipe'
const key = (value) => value.trim().toLowerCase().replace(/\s+/g, ' ')

// A variation is only splittable when the recipe explicitly labels both the
// method and ingredient groups. The hash prevents edited rows using stale offsets.
export function recipeVariants(recipe, source = guideSteps(recipe)) {
  const groups = recipe?.chefIngredientGroups
  if (!groups?.sections?.length || typeof recipe.ingredients !== 'string' ||
      groups.revision !== contentHash(recipe.ingredients)) return null
  const variants = [...new Set(source.map(({ stage }) => variationName(stage)).filter(Boolean))]
  if (!variants.length || variants.length > 8 || new Set(variants.map(key)).size !== variants.length) return null
  const labels = [BASE_VARIANT, ...variants]
  const rows = recipe.ingredients.split('\n')
  const expected = labels.map((name, i) => key(i ? name + ' variation' : name))
  // Older imports may record the base-recipe reference as an empty
  // subsection at the same boundary as the variation itself.
  const sections = groups.sections.filter(({name, startIndex}, i) =>
    !(i && /^base recipe\s*\([^()]*\)$/i.test(name) && startIndex === groups.sections[i - 1].startIndex))
  if (sections.length !== expected.length ||
      sections.some(({ name, startIndex }, i) =>
        key(name.replace(/\s*\([^()]*\)\s*$/, '')) !== expected[i] ||
        !Number.isInteger(startIndex) || (!i && startIndex !== 0) ||
        startIndex >= rows.length || (i && startIndex <= sections[i - 1].startIndex))) return null
  if (!source.some(({ stage }) => /^base recipe instructions$/i.test(stage))) return null
  const scoped = sections.map(({ startIndex }, i) =>
    rows.slice(startIndex, sections[i + 1]?.startIndex ?? rows.length)
      .filter((line) => !i || !/^base recipe(?:\s*\([^()]*\))?\s*$/i.test(line))
      .map((line) => line.replace(/,\s*[$£€]\d+[.,]\d{2}(?=\s*\))/g, '').replace(/\s*\([$£€]\d+[.,]\d{2}\)\s*$/, '')))
  if (scoped.some((lines) => !parseIngredients(lines.join('\n')).length)) return null
  return { labels, scoped }
}

export function withRecipeVariant(recipe, choice, variants = recipeVariants(recipe)) {
  if (!variants) return recipe
  const index = variants.labels.indexOf(choice)
  const ingredients = [...variants.scoped[0], ...(index > 0 ? variants.scoped[index] : [])].join('\n')
  return { ...recipe, ingredients, parsedIngredients: parseIngredients(ingredients), chefIngredientGroups: null }
}
