import { sourcePortionHeader } from './portionWording.js'
import { contentHash } from '../recipe/source.js'

const MAX_TIMER = 24 * 60 * 60
const timeWords = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30,
}
const numberPart = '(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:\\.\\d+)?)'
const unitPart = 'hours?|hrs?|seconds?|secs?|minutes?|mins?'
const timePattern = new RegExp(
  `\\b(${numberPart}|half\\s+(?:an?\\s+)?|${Object.keys(timeWords).join('|')})\\s*(${unitPart})\\b`,
  'gi',
)
const sameUnitRange = new RegExp(
  `\\b(${numberPart})\\s*(?:[-–—]|to|or)\\s*(${numberPart})\\s*(${unitPart})\\b`,
  'gi',
)
const conditionalTiming = /^\s*(?:\/\s*(?:for|per)\b|per\b|for\s+every\b|depending\s+on\b|each\s+(?:side|batch)\b)/i
const secondsPerUnit = (unit) => /^h/i.test(unit) ? 3600 : /^s/i.test(unit) ? 1 : 60
const secondsFor = (value, unit) => {
  const text = value.toLowerCase().trim()
  const fraction = /^(?:(\d+)\s+)?(\d+)\/(\d+)$/.exec(text)
  if (fraction) {
    const [, whole, numerator, denominator] = fraction
    return (+denominator > 0 ? Number(whole || 0) + Number(numerator) / Number(denominator) : NaN) * secondsPerUnit(unit)
  }
  return (text.startsWith('half') ? 0.5 : (timeWords[text] ?? Number(text))) * secondsPerUnit(unit)
}

export function stepTimers(text) {
  const ranges = [...text.matchAll(sameUnitRange)].map((match) => ({
    start: match.index, end: match.index + match[0].length,
    seconds: secondsFor(match[1], match[3]), upper: secondsFor(match[2], match[3]),
    unit: match[3], checkEarly: true,
  }))
  const single = [...text.matchAll(timePattern)].filter((match) =>
    !ranges.some(({ start, end }) => start <= match.index && match.index < end),
  ).flatMap((match) => {
    const before = text.slice(0, match.index)
    if (/\d\s*\/\s*$|[¼½¾⅓⅔⅛⅜⅝⅞]\s*$|\bhalf\s+$/i.test(before)) return []
    return [{
      start: match.index, end: match.index + match[0].length,
      seconds: secondsFor(match[1], match[2]), unit: match[2], checkEarly: false,
    }]
  })
  const candidates = [...ranges, ...single].sort((a, b) => a.start - b.start)
  const results = []
  for (let i = 0; i < candidates.length; i += 1) {
    const current = candidates[i]
    const next = candidates[i + 1]
    const bridge = next ? text.slice(current.end, next.start) : ''
    if (next && /^\s*(?:[-–—]|to|or)\s*$/i.test(bridge)) {
      if (next.seconds >= current.seconds && !current.checkEarly && !next.checkEarly) {
        results.push({ ...current, end: next.end, upper: next.seconds, checkEarly: true })
      }
      i += 1
    } else if (next && /^(?:\s+|\s+and\s+)$/i.test(bridge) &&
        !current.checkEarly && !next.checkEarly &&
        secondsPerUnit(current.unit) > secondsPerUnit(next.unit)) {
      results.push({ ...current, end: next.end, seconds: current.seconds + next.seconds })
      i += 1
    } else {
      results.push(current)
    }
  }
  return results
    .filter(({ start, end, seconds, upper }) => {
      const tail = text.slice(end)
      const prior = text.slice(Math.max(0, start - 65), start)
      return seconds > 0 && seconds <= MAX_TIMER && (upper === undefined || upper >= seconds && upper <= MAX_TIMER) &&
        !conditionalTiming.test(tail) &&
        !/^(?:once|when)\b[^.!?;]*\b(?:has|have) had\s*$/i.test(prior.trimStart()) &&
        (!/^\s*before\b/i.test(tail) ||
          /\b(?:stand|rest|set aside|cool|chill|let|cook|simmer|leave|bake|roast|wait|rise|proof|ferment)\b[^.!?;]*$/i.test(prior)) &&
        !/\b(?:for\s+each|per)\s+(?:kilogram|pound|kg|lb|side|batch)\b[^.!?;]*$/i.test(prior)
    })
    .map(({ start, end, seconds, checkEarly }) => ({
      offset: start,
      seconds: Math.round(seconds),
      checkEarly,
      label: text.slice(start, end),
    }))
}

export function stepTimer(text) {
  const timers = stepTimers(text)
  return timers.length === 1
    ? { seconds: timers[0].seconds, checkEarly: timers[0].checkEarly }
    : null
}

const explicitStage = /^(?:(?:for|to make|to mix|to prepare|to finish|to assemble|to layer|to wrap|to bread|to steam|to loosen|to shape|to cook)\s+the\s+.+|to cook in\s+.+|to make [\p{L}\p{N} &’'/-]{2,40}|to cook:\s+the (?:first|second) fry|to (?:serve|store|cook|assemble|shape and serve|finish(?: and bake)(?: the .+)?|dispose of (?:used )?(?:cooking )?oil)|before (?:you|we) start|prep|preparation|assembly|assemble|sauce|white sauce|cheese sauce|béchamel|ragu|ragù|filling|gravy|stir[- ]fry|storage information|base recipe instructions|.+ variation instructions|the (?:first|second) fry)$/iu
const colonPhase = /^(?:assembling & baking|(?:first|next),\s+.{1,76}|(?:[\p{L}’'-]+\s+){0,5}(?:marinade|rice|saffron|biryani|frying|crumbing|layering|stew|risotto|finishes|sauce|pie|fish|mashed potato|onions|baking)|(?:first,|next,|to cook:|make the|assemble the|steam$|pan-fry the|marinate|brown|dry brine|prepare|assemble|adjust|slow[- ]cook)\b.{0,62})$/iu
const componentPhase = /^(?:eggplant|meat sauce|bechamel sauce|garlic butter mushrooms|risotto|finishes)$/iu
const variantHeading = /^(.+?) variation instructions$/i
export function variationName(label) {
  return variantHeading.exec(label)?.[1]?.trim() || ''
}

export function phaseHeading(text) {
  const source = text.replace(/^#{1,6}\s+/, '').trim()
  const title = source.replace(/:\s*$/, '').replace(/\s*\([^()]*\)$/, '').replace(/…$/, '').trim()
  if (!title || title.length > 83 || /[.?!](?:\s|$)|[\n;]/.test(title)) return ''
  if (explicitStage.test(title) || componentPhase.test(title) || (source.endsWith(':') && colonPhase.test(title))) {
    // Keep a source qualifier such as a quantity, optional note or pan size on the stage.
    return source.replace(/:\s*$/, '').replace(/…$/, '')
  }
  return ''
}

export const inlineStage = /^((?:to make|to mix|to assemble|to finish|to prepare) (?:the )?[\p{L}\p{N} &’'/-]{1,50}|to assemble|to finish|to shape and serve):\s+(?=\S)/iu
const labelOnly = /^(?:step|stage)\s+\d+\s*[:.]?$/i
const inlineLabel = /^\s*(?:\d+[.)]\s+|step\s+\d+\s*[:.]?\s+)/i

function savedRows(method) {
  if (Array.isArray(method)) return method.filter((line) => typeof line === 'string')
  if (typeof method !== 'string') return []
  const paragraphs = method.split(/\n\s*\n/)
  if (paragraphs.length === 1 &&
      !method.split('\n').some((line) => inlineLabel.test(line) || labelOnly.test(line.trim()))) return method.split('\n')
  return paragraphs.flatMap((paragraph) => {
    const lines = paragraph.split('\n')
    const rows = []
    for (const line of lines) {
      const value = line.trim()
      const last = rows.at(-1)
      if (!value) continue
      if (!last || phaseHeading(value) || labelOnly.test(value) || inlineLabel.test(value) ||
          phaseHeading(last) || labelOnly.test(last)) rows.push(value)
      else rows[rows.length - 1] += '\n' + value
    }
    return rows
  })
}

export function guideSteps(recipe) {
  const method = recipe?.method || recipe?.instructions || ''
  const steps = []
  let stage = ''
  for (const row of savedRows(method)) {
    const text = row.trim()
    if (!text || labelOnly.test(text) || sourcePortionHeader(text) || /^enjoy[.!]?$/i.test(text)) continue
    const instruction = text.replace(inlineLabel, '').trim()
    const heading = phaseHeading(instruction)
    if (heading) {
      stage = heading
      continue
    }
    if (!instruction) continue
    const phase = inlineStage.exec(instruction)
    if (phase) stage = phase[1]
    const id = `${steps.length + 1}-${contentHash(text)}`
    steps.push({
      id, text: instruction, stage,
      timers: stepTimers(instruction).map((timer) => ({ ...timer, id: `${id}/${timer.offset}` })),
      customTimer: `${id}/custom`,
    })
  }
  return steps
}

export function cookingServings(value, fallback = 1) {
  const numeric = Number(value)
  const original = Number(fallback)
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 100) return numeric
  return Number.isInteger(original) && original >= 1 && original <= 100 ? original : 1
}

export function guideIdentity(recipeId, steps, servings) {
  return `plan-and-plate-guided-cook-v2:${encodeURIComponent(recipeId)}:${contentHash(JSON.stringify([servings, ...steps.map(({ id, stage }) => [id, stage])]))}`
}

export function restoreGuide(raw, steps) {
  const empty = { step: 0, complete: false, timers: {} }
  try {
    const saved = JSON.parse(raw)
    if (!saved || typeof saved !== 'object') return empty
    const step = Number.isInteger(saved.step)
      ? Math.max(0, Math.min(steps.length - 1, saved.step))
      : 0
    const timers = {}
    for (const step of steps) {
      for (const id of [...step.timers.map((timer) => timer.id), step.customTimer]) {
        const target = saved.timers?.[id]
        if (Number.isFinite(target) && target > 0) timers[id] = target
      }
    }
    return { step, complete: saved.complete === true && step === steps.length - 1, timers }
  } catch {
    return empty
  }
}

export const timerTarget = (seconds, now) => now + seconds * 1000
export const secondsLeft = (target, now) => Math.max(0, Math.ceil((target - now) / 1000))
export const extendTimer = (target, now) => Math.max(now, target) + 60_000

export function customDuration(minutes, seconds) {
  const min = Number(minutes)
  const sec = Number(seconds)
  const total = min * 60 + sec
  return Number.isInteger(min) && Number.isInteger(sec) && min >= 0 &&
    sec >= 0 && sec < 60 && total > 0 && total <= MAX_TIMER ? total : null
}
