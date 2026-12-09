import { readRecipePageLines, isIngredientsHeading, isMethodHeading, isNoiseLine, isTimeValue, readMetadata, findRecipeName } from './recipeText.js'
import { classifyRecipeBlock, ingredientHeadingYield, isStrongMethodStart } from './recipeSignals.js'
import { indexRecipeSections, recipeHeaderRanges } from './recipeSections.js'
import { extractRecipeIngredients } from './recipeIngredients.js'
import { extractRecipeMethod } from './recipeMethod.js'

export function parsePastedRecipe(text, { includeDiagnostics = false } = {}) {
  const pageLines = readRecipePageLines(text)
  const titleStart = pageLines.findIndex((line) => line.headingLevel === 1 &&
    !isIngredientsHeading(line.text) && !isMethodHeading(line.text) && !isNoiseLine(line.text))
  const hasEarlierMethod = titleStart > 0 && pageLines.slice(0, titleStart).some((line) =>
    isMethodHeading(line.text) || isStrongMethodStart(line.text, { requireOpening: true }))
  let lines = titleStart >= 0 && !hasEarlierMethod ? pageLines.slice(titleStart) : pageLines
  let sections = indexRecipeSections(lines)
  const chrome = lines.slice(0, 12).some(({ text }) => /\bskip to (?:main )?(?:content|navigation)|^subscribe to the newsletter$/i.test(text))
  let recoveredTitle = ''
  // Browser copies often start with navigation, even a menu labelled
  // Ingredients. Recover only one corroborated later recipe card.
  const methodOnlyStart = isMethodHeading(lines[0]?.text || '') && sections.methodEvidence === 'heading'
  if (!methodOnlyStart && (chrome || lines.length >= 16)) {
    const recovered = recoverRecipeCard(lines, { allowIngredientOnly: !chrome || sections.methodEvidence !== 'heading' })
    if (recovered) ({ lines, sections, title: recoveredTitle } = recovered)
  }
  const extractedIngredients = sections.ingredientStart >= 0
    ? extractRecipeIngredients(lines.slice(sections.ingredientStart, sections.ingredientEnd))
    : { ingredients: [], sections: [], notes: [] }
  const extractedMethod = sections.methodStart >= 0
    ? extractRecipeMethod(lines.slice(sections.methodStart, sections.methodEnd), extractedIngredients.ingredients)
    : { steps: [], notes: [], diagnostics: { state: 'BEFORE_RECIPE', stoppedBy: 'missing-method', discarded: [], reviewNeeded: true } }
  const headers = recipeHeaderRanges(lines, sections).map((header) => {
    const metadata = readMetadata(header)
    return { name: findRecipeName(header, metadata.consumed), ...metadata.values }
  })
  const values = { name: '', servings: '', prepTime: '', cookTime: '' }
  for (const header of headers) {
    for (const [field, value] of Object.entries(header)) if (value && !values[field]) values[field] = value
  }
  if (recoveredTitle) values.name = recoveredTitle
  if (!values.servings && sections.ingredientHeading >= 0) {
    // Some cards put the servings control immediately below the Ingredients heading.
    const control = lines.slice(sections.ingredientHeading + 1, sections.ingredientHeading + 7)
    const index = control.findIndex(({ text }) => /^(?:serves|servings|yield)\s*:?$/i.test(text))
    if (index >= 0) {
      const count = control[index + 1]?.text || ''
      const unit = control[index + 2]?.text || ''
      if (/^(?:pieces?|balls?|slices?|loaves?|muffins?|rolls?|biscuits?)$/i.test(unit)) {
        values.originalYield = [count, unit].join(' ')
      } else values.servings = /^(\d{1,2})(?:\s+servings?)?$/i.exec(count)?.[1] || ''
    }
  }
  const headingYield = ingredientHeadingYield(lines[sections.ingredientHeading]?.text || '')
  if (headingYield) {
    if (!values.servings) values.servings = headingYield
    const displayTimes = lines.slice(0, sections.ingredientHeading)
      .map(({ text }) => text).filter((line) => /^\d+(?:[.,]\d+)?\s*(?:hrs?|hours?|mins?|minutes?)$/i.test(line) && isTimeValue(line))
    if (!values.totalTime && !values.prepTime && !values.cookTime && displayTimes.length === 1) values.totalTime = displayTimes[0]
  }
  const notes = [...extractedIngredients.notes, ...extractedMethod.notes]
  const result = {
    ...values,
    ingredients: extractedIngredients.ingredients.join('\n'),
    method: extractedMethod.steps.join('\n\n'),
    ...(notes.length ? { notes: notes.join('\n\n') } : {}),
  }
  if (includeDiagnostics) {
    result.diagnostics = {
      fields: {
        title: result.name ? 'detected' : 'missing',
        servings: result.servings ? 'explicit' : 'missing-or-ambiguous',
        prepTime: result.prepTime ? 'explicit' : 'missing',
        cookTime: result.cookTime ? 'explicit' : 'missing',
        totalTime: result.totalTime ? 'explicit' : 'missing',
        ingredients: result.ingredients ? (sections.ingredientHeading >= 0 ? 'section' : 'inferred') : 'missing',
        method: result.method ? (extractedMethod.diagnostics.reviewNeeded ? 'review' : sections.methodEvidence === 'inferred' ? 'inferred' : 'supported') : 'missing',
      },
      method: { ...extractedMethod.diagnostics, ...(sections.methodStart >= 0 ? { start: sections.methodEvidence } : {}) },
      ingredientSections: extractedIngredients.sections,
      ranges: sections,
      // Ranges refer to cleaned source lines; no source line is physically reordered.
      pageBoundary: sections.end < lines.length ? classifyRecipeBlock(lines[sections.end]).type : 'end-of-input',
    }
  }
  return result
}

const cardTitleKey = (text) => text.toLowerCase()
  .replace(/^(one|two|three)(?=[ -])/, (word) => ({ one: '1', two: '2', three: '3' })[word])
  .replace(/[^\p{L}\p{N}]+/gu, '')
const cardMetadata = /^(?:(?:serves?|servings|yield)\s*:?\s*\d|recipe by\b|updated on\b|by\s*:|author\b|(?:prep|cook|total)(?: time)?[:\s]|\d(?:[.\d]*) from \d+ votes)/i
const cardRating = /^\d(?:[.\d]*) from \d+ (?:votes|ratings|reviews)\b/i

function recoverRecipeCard(lines, { allowIngredientOnly }) {
  const cards = new Map()
  const positions = new Map()
  for (let index = 0; index < lines.length; index += 1) {
    const key = cardTitleKey(lines[index].text)
    const seen = positions.get(key) || []
    seen.push(index)
    positions.set(key, seen)
  }
  for (let index = 1; index < lines.length; index += 1) {
    if (!isIngredientsHeading(lines[index].text) ||
        lines.slice(index + 1, index + 30).filter(({ text }) => /^[\d¼½¾⅓⅔⅛⅜⅝⅞].*\p{L}/u.test(text)).length < 2) continue
    let candidate = null
    for (let i = index - 1; i >= Math.max(0, index - 55); i -= 1) {
      const { text, bullet } = lines[i]
      if (isIngredientsHeading(text) || isMethodHeading(text)) break
      if (bullet || text.length < 4 || text.length > 115 || text.split(/\s+/).length > 15 ||
          /^[\d]+\s/.test(text) || /[.:?]$/.test(text) || isNoiseLine(text) || cardMetadata.test(text)) continue
      if (/^(?:recipe by|author)\s*:?$/i.test(lines[i - 1]?.text || '')) continue
      const key = cardTitleKey(text)
      const next = lines.slice(i + 1, Math.min(index, i + 18))
      const corroborated = positions.get(key).some((position) => position < i)
      const titleByDate = /^updated on\b/i.test(next[0]?.text || '') && next.some(({ text }) => /^(?:recipe by|by:|author)\b/i.test(text))
      const ratingNext = cardRating.test(next[0]?.text || '') && /^(?:by|author)\b/i.test(next[1]?.text || '')
      if ((!corroborated && !ratingNext && !titleByDate) || !next.some(({ text }) => cardMetadata.test(text))) continue
      const authorNext = next.slice(0, 3).some(({ text }) => /^(?:by:|author\b|updated on|recipe by)/i.test(text))
      const rank = titleByDate ? 4 : ratingNext ? 3 : authorNext ? 2 : 1
      if (!candidate || rank > candidate.rank) candidate = { text, i, key, rank }
      if (rank === 4) break
    }
    if (!candidate) continue
    const cropped = lines.slice(candidate.i)
    const sections = indexRecipeSections(cropped)
    if (sections.ingredientHeading !== index - candidate.i ||
        (sections.methodEvidence !== 'heading' && !(allowIngredientOnly && sections.methodStart < 0))) continue
    cards.set(candidate.key, { title: candidate.text, lines: cropped, sections })
  }
  return cards.size === 1 ? cards.values().next().value : null
}
