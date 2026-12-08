import { extractTaskDuration } from './compiler.js'
import { contentHash } from '../recipe/source.js'

const MAX_TIMER = 24 * 60 * 60
const timingWord = /\b(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/gi

export function stepTimer(text) {
  const timingWords = [...text.matchAll(timingWord)]
  if (timingWords.length !== 1) return null
  const timingStart = timingWords[0].index
  // Require an explicit quantity beside the duration, not a loose word
  // appearing somewhere elsewhere in this step.
  const sharedUnitDuration = /\b(?:\d+(?:\.\d+)?(?:\s*(?:-|–|—|to|or)\s*\d+(?:\.\d+)?)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|half)\s*$/i
  const prefix = text.slice(0, timingStart)
  const duration = sharedUnitDuration.exec(prefix)
  if (!duration) return null
  // Do not turn a decimal or vulgar fraction into a different stated timer.
  const before = prefix.slice(0, duration.index)
  if (/[¼½¾⅓⅔⅛⅜⅝⅞]\s*$|\d\s*\/\s*$|\bhalf\s+$/i.test(before)) return null
  const fromSource = (duration[0] + timingWords[0][0]).replace(/(\d)\s*—\s*(?=\d)/g, '$1–')
  const found = extractTaskDuration(fromSource)
  if (found.status === 'estimate') return null
  const seconds = Math.round(found.minSeconds ?? found.seconds)
  return Number.isFinite(seconds) && seconds > 0 && seconds <= MAX_TIMER
    ? { seconds, checkEarly: found.status === 'source-range' }
    : null
}

export function guideSteps(recipe) {
  const method = recipe?.method || recipe?.instructions || ''
  const rows = Array.isArray(method)
    ? method
    : typeof method === 'string'
      ? method.split(/\n\s*\n/.test(method) ? /\n\s*\n/ : /\n+/)
      : []
  return rows
    .filter((line) => typeof line === 'string')
    .map((line) => line.replace(/^\s*(?:\d+[.)]\s+|step\s+\d+[:.]?\s+)/i, '').trim())
    .filter(Boolean)
    .map((text, index) => ({
      id: `${index + 1}-${contentHash(text)}`,
      text,
      timer: stepTimer(text),
    }))
}

export function cookingServings(value, fallback = 1) {
  const numeric = Number(value)
  const original = Number(fallback)
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 100) return numeric
  return Number.isInteger(original) && original >= 1 && original <= 100 ? original : 1
}

export function guideIdentity(recipeId, steps, servings) {
  return `plan-and-plate-guided-cook-v1:${encodeURIComponent(recipeId)}:${contentHash(JSON.stringify([servings, ...steps.map(({ id }) => id)]))}`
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
    for (const { id, timer } of steps) {
      const target = saved.timers?.[id]
      if (timer && Number.isFinite(target) && target > 0) timers[id] = target
    }
    return { step, complete: saved.complete === true && step === steps.length - 1, timers }
  } catch {
    return empty
  }
}

export const timerTarget = (seconds, now) => now + seconds * 1000
export const secondsLeft = (target, now) => Math.max(0, Math.ceil((target - now) / 1000))
export const extendTimer = (target, now) => Math.max(now, target) + 60_000
