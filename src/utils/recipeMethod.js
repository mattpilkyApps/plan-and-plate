import { phaseHeading } from '../domain/cooking/recipeGuide.js'
import { sourcePortionHeader } from '../domain/cooking/portionWording.js'
import { classifyRecipeBlock } from './recipeSignals.js'

const noiseTypes = new Set(['ADVERTISEMENT', 'PRODUCT', 'NAVIGATION', 'PROMOTION'])
const ingredientStopWords = new Set(['the', 'and', 'for', 'with', 'large', 'small', 'finely', 'roughly', 'chopped', 'sliced', 'serve', 'optional', 'extra', 'plus', 'can', 'tins', 'tin'])

function extractRecipeNotes(blocks, startIndex) {
  const notes = []
  let active = false
  let reviewNeeded = false
  for (const block of blocks.slice(startIndex)) {
    if (['FOOTER', 'INGREDIENT_HEADING', 'PRODUCT', 'METHOD_HEADING'].includes(block.type)) break
    if (block.type === 'RECIPE_INLINE_NOTE') {
      notes.push(block.text)
      active = false
      continue
    }
    if (block.type === 'RECIPE_NOTE_HEADING') {
      active = true
      continue
    }
    if (!active) continue
    if (noiseTypes.has(block.type)) break
    // Notes use the same recipe evidence as method steps; unsupported promotional
    // prose is not rescued merely because it follows a tip heading.
    if (block.type !== 'METHOD_STEP' && !(block.numbered && block.text.length >= 20 && !noiseTypes.has(block.type))) {
      reviewNeeded = true
      break
    }
    notes.push(block.text)
  }
  return { notes, reviewNeeded }
}

function getIngredientWords(ingredients) {
  return new Set(ingredients.join(' ').toLowerCase().split(/[^\p{L}]+/u)
    .filter((word) => word.length > 2 && !ingredientStopWords.has(word)))
}

export function extractRecipeMethod(lines, ingredients) {
  const words = getIngredientWords(ingredients)
  const captions = new Map()
  const captionLabel = /^([\p{L}][\p{L} -]{2,24}) (\d{1,2})$/u
  for (const {text} of lines) {
    const label = captionLabel.exec(text)
    if (label) {
      const head = label[1].toLowerCase()
      if (!captions.has(head)) captions.set(head, new Set())
      captions.get(head).add(label[2])
    }
  }
  const confirmedCaptions = [...captions].filter(([, numbers]) => numbers.size >= 3).map(([label]) => label)
  const blocks = lines.filter(({ text }) =>
    !/^[\p{L}][\p{L}0-9 &’'-]{1,48} [–—-] step \d{1,2}$/iu.test(text) &&
    !confirmedCaptions.includes(captionLabel.exec(text)?.[1].toLowerCase()) &&
    !confirmedCaptions.some((label) => text.toLowerCase() === label + ' ingredients' || text.toLowerCase() === label + ' finished'))
    .map((line) => ({ ...line, ...classifyRecipeBlock(line, words) }))
  const steps = []
  const discarded = []
  const inlineNotes = []
  let pending = []
  let labelledSteps = false
  let startNewStep = true
  let stoppedBy = 'end-of-input'
  let state = 'METHOD'
  let inNoiseGap = false
  let waitingForNumberedStep = false
  let stoppedAt = blocks.length

  function append(block) {
    const previous = steps.at(-1) || ''
    const wrapped = previous && !/[.!?:]$/.test(previous)
    if (startNewStep || block.numbered || block.bullet || block.blankBefore || (!labelledSteps && !wrapped)) {
      steps.push(block.text)
    } else {
      steps[steps.length - 1] += ' ' + block.text
    }
    if (block.numbered) labelledSteps = true
    startNewStep = false
  }

  function discardPending(reason) {
    discarded.push(...pending.map((block) => ({ text: block.text, reason })))
    pending = []
  }

  // Bounded look-ahead keeps an interstitial ad from ending a good recipe.
  // A footer or second recipe is never crossed, even if it contains cooking verbs.
  function hasCookingAhead(index) {
    let products = 0
    for (let next = index + 1; next < Math.min(blocks.length, index + 7); next += 1) {
      const block = blocks[next]
      if (['FOOTER', 'INGREDIENT_HEADING'].includes(block.type)) return false
      if (block.type === 'RECIPE_NOTE_HEADING' && !hasNumberedStepAhead(next)) return false
      if (block.type === 'PRODUCT') products += 1
      if (products >= 2) return false
      if (block.type === 'METHOD_STEP') return true
    }
    return false
  }

  function hasNumberedStepAhead(index) {
    for (const block of blocks.slice(index + 1, index + 7)) {
      if (['FOOTER', 'INGREDIENT_HEADING', 'PRODUCT'].includes(block.type)) return false
      if (block.type === 'STEP_LABEL' || block.numbered) return true
    }
    return false
  }

  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index]
    if (['FOOTER', 'INGREDIENT_HEADING'].includes(block.type)) {
      discardPending('before-footer')
      stoppedBy = block.type === 'FOOTER' ? 'section-boundary' : 'second-recipe'
      state = 'AFTER_RECIPE'
      stoppedAt = index
      break
    }
    if (block.type === 'METHOD_HEADING') continue
    if (sourcePortionHeader(block.text)) {
      if (!steps.length && !pending.length) {
        steps.push(block.text)
        startNewStep = true
        continue
      }
    }
    if (phaseHeading(block.text)) {
      pending.forEach(append)
      pending = []
      steps.push(block.text)
      startNewStep = true
      inNoiseGap = false
      continue
    }
    if (waitingForNumberedStep) {
      if (block.type === 'STEP_LABEL' || block.numbered) waitingForNumberedStep = false
      else {
        discarded.push({ text: block.text, reason: 'interstitial-promotion' })
        continue
      }
    }
    if (block.type === 'RECIPE_INLINE_NOTE') {
      // In a visibly numbered method an inline tip can be followed by
      // more real steps. Never use a tip to cross a footer or promo block.
      if (labelledSteps && /^(?:tip|cook['’]?s tip):/i.test(block.text) && hasNumberedStepAhead(index)) {
        inlineNotes.push(block.text)
        continue
      }
      discardPending('recipe-notes')
      stoppedBy = 'recipe-notes'
      state = 'AFTER_RECIPE'
      stoppedAt = index
      break
    }
    if (block.type === 'RECIPE_NOTE_HEADING') {
      if (!/^(?:recipe notes|test kitchen tips? for)\b/i.test(block.text) && hasNumberedStepAhead(index)) continue
      discardPending('recipe-notes')
      stoppedBy = 'recipe-notes'
      state = 'AFTER_RECIPE'
      stoppedAt = index
      break
    }
    if (block.type === 'STEP_LABEL') {
      // A neutral sentence within an explicitly labelled step has structural
      // support even when it contains no known cooking vocabulary.
      pending.forEach(append)
      pending = []
      startNewStep = true
      labelledSteps = true
      continue
    }
    if (block.type === 'AUXILIARY_HEADING') {
      if (hasCookingAhead(index)) continue
      discardPending('auxiliary-section')
      stoppedBy = 'auxiliary-section'
      state = 'AFTER_RECIPE'
      stoppedAt = index
      break
    }
    if (noiseTypes.has(block.type)) {
      discardPending('domain-shift')
      discarded.push({ text: block.text, reason: block.type.toLowerCase() })
      if (block.type === 'PROMOTION' && labelledSteps && hasNumberedStepAhead(index)) {
        waitingForNumberedStep = true
        continue
      }
      if (hasCookingAhead(index)) {
        inNoiseGap = true
        continue
      }
      stoppedBy = 'domain-shift'
      state = 'AFTER_RECIPE'
      stoppedAt = index
      break
    }
    if (block.type === 'METHOD_STEP' || (block.numbered && block.cooking > 0)) {
      pending.forEach(append)
      pending = []
      append(block)
      inNoiseGap = false
    } else {
      // Keep uncertain text out of the result until neighbouring cooking text
      // supports it. Retail slogans often precede the first priced card.
      if (inNoiseGap) discarded.push({ text: block.text, reason: 'interstitial-noise' })
      else pending.push(block)
    }
  }
  if (pending.length) {
    const structurallySupported = (labelledSteps && pending.every((block) => !block.blankBefore)) ||
      (ingredients.length > 0 && pending.every((block) => block.numbered))
    if (pending.length <= 2 && structurallySupported) {
      pending.forEach(append)
    } else {
      discardPending('uncertain-tail')
      stoppedBy = 'uncertain-tail'
    }
  }
  const supportedLines = blocks.filter((block) => block.type === 'METHOD_STEP').length
  const extractedNotes = extractRecipeNotes(blocks, stoppedAt)
  return { steps, notes: [...inlineNotes, ...extractedNotes.notes], diagnostics: { state, stoppedBy, discarded, reviewNeeded: extractedNotes.reviewNeeded || !steps.length || !supportedLines || discarded.some((block) => block.reason === 'uncertain-tail') } }
}
