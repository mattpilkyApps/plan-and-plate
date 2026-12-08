import { stepTimers } from './recipeGuide.js'

export const APPLIANCES = ['Oven', 'Air fryer']
const split = /^(Heat the oven to .+?) or (preheat the air fryer to .+?)\.\s+(Line .+? for the oven method\.)\s+(Place .+?) in the oven or the air fryer for both methods\.\s+(.+?)\s+For the oven method, (.+?\.)\s+For the air fryer method, (.+?\.)$/is
const upper = (sentence) => sentence[0].toUpperCase() + sentence.slice(1)

// Only separate this explicitly paired form. Unrecognised combinations stay
// verbatim and Cook flags them; it must not infer which timer or heat to use.
export function applianceBlock(steps) {
  const matches = steps.flatMap((step) => {
    const parts = split.exec(step.text)
    return parts && /\b\d+\s*°?\s*[CF]\b/i.test(parts[1]) &&
      /\b\d+\s*°?\s*[CF]\b/i.test(parts[2]) &&
      stepTimers(parts[6]).length === 1 && stepTimers(parts[7]).length === 1
      ? [{ step, parts }] : []
  })
  return matches.length === 1 ? matches[0] : null
}

export function splitApplianceStep(block, choice) {
  const { step, parts: [, ovenWarm, airWarm, line, place, shared, ovenCook, airCook] } = block
  const oven = choice === APPLIANCES[0]
  const actions = [
    upper((oven ? ovenWarm : airWarm) + '.'),
    ...(oven ? [line] : []),
    place + ' in the ' + (oven ? 'oven' : 'air fryer') + '.',
    shared,
    upper(oven ? ovenCook : airCook),
  ]
  return actions.map((instruction, i) => {
    const id = step.id + '/' + choice + '/' + i
    return {
      ...step, id, text: instruction, instruction, originalText: step.text,
      stage: choice, customTimer: id + '/custom',
      timers: stepTimers(instruction).map((timer) => ({ ...timer, id: id + '/' + timer.offset })),
    }
  })
}
