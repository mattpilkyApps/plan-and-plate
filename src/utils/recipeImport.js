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
  // A browser's Select All can put an unrelated navigation footer before
  // the card. Recover only a single corroborated, repeated title with both
  // explicit recipe sections. Never jump from a working card to another.
  if (sections.ingredientStart < 0 && sections.methodStart < 0 && sections.end < lines.length &&
      /^(?:skip to (?:main )?content|skip to recipe)$/i.test(lines[0]?.text || '')) {
    const recovered = recoverRecipeCard(lines)
    if (recovered) ({ lines, sections } = recovered)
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

function recoverRecipeCard(lines) {
  const cards = []
  for (let index = 1; index < lines.length; index += 1) {
    if (!isIngredientsHeading(lines[index].text)) continue
    const header = lines.slice(Math.max(0, index - 60), index)
    const offset = Math.max(0, index - 60)
    const titleCandidates = header.flatMap(({ text, bullet }, i) => {
      if (bullet || text.length > 110 || text.split(/\s+/).length < 3 || isNoiseLine(text) ||
          isIngredientsHeading(text) || isMethodHeading(text) ||
          header.slice(i + 1).some((line) => isIngredientsHeading(line.text) || isMethodHeading(line.text)) ||
          !header.slice(Math.max(0, i - 6), i).some((line) => line.text === text)) return []
      if (!header.slice(i + 1, i + 10).some((line) => /^(?:serves?\s+\d|recipe by(?:$|\s)|updated on\s)/i.test(line.text))) return []
      return [{ text, i: offset + i }]
    })
    if (new Set(titleCandidates.map(({ text }) => text)).size !== 1) continue
    const cropped = lines.slice(titleCandidates[0].i)
    const sections = indexRecipeSections(cropped)
    if (sections.ingredientHeading >= 0 && sections.methodEvidence === 'heading' &&
        !cards.some((card) => card.title === titleCandidates[0].text)) {
      cards.push({ title: titleCandidates[0].text, lines: cropped, sections })
    }
  }
  return cards.length === 1 ? cards[0] : null
}
