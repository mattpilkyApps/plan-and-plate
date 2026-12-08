import test from 'node:test'
import assert from 'node:assert/strict'
import { cookingServings, customDuration, extendTimer, guideIdentity, guideSteps, restoreGuide, secondsLeft, stepTimer, stepTimers, timerTarget } from '../src/domain/cooking/recipeGuide.js'

test('guide follows the saved edited order and preserves source wording', () => {
  const steps = guideSteps({ method: '1. Heat the oven to 200°C.\n\n2. Bake for 10 minutes, or until golden.' })
  assert.deepEqual(steps.map(({ text }) => text), ['Heat the oven to 200°C.', 'Bake for 10 minutes, or until golden.'])
  assert.deepEqual(steps[0].timers, [])
  assert.equal(steps[1].timers[0].seconds, 600)
  assert.equal(guideSteps({ instructions: ['Stir for 30 seconds.', 'Serve.'] }).length, 2)
  assert.deepEqual(guideSteps({ method: '   ' }), [])
})

test('timer suggestions use one explicit duration and start at the lower end of a range', () => {
  assert.deepEqual(stepTimer('Cook for 3–5 minutes.'), { seconds: 180, checkEarly: true })
  assert.deepEqual(stepTimer('Rest for half a minute.'), { seconds: 30, checkEarly: false })
  assert.deepEqual(stepTimer('Bake for 1 hour.'), { seconds: 3600, checkEarly: false })
  assert.equal(stepTimer('Heat the pan for 1 minute, then stir for 2 minutes.'), null)
  assert.equal(stepTimer('Use 2 tbsp oil and allow a few minutes.'), null)
  assert.equal(stepTimer('Rest for ½ minute.'), null)
  assert.equal(stepTimer('Fry for a moment.'), null)
  assert.equal(stepTimer('Item number 4. minutes are not set.'), null)
})

test('timers are wall-clock targets that survive time away; adding a minute never marks a step done', () => {
  const steps = guideSteps({ method: 'Boil for 5 minutes.\nServe warm.' })
  const id = steps[0].timers[0].id
  const target = timerTarget(300, 100000)
  const saved = restoreGuide(JSON.stringify({ step: 1, timers: { [id]: target, old: 30 } }), steps)
  assert.deepEqual(saved, { step: 1, complete: false, timers: { [id]: target } })
  assert.equal(secondsLeft(target, 250000), 150)
  assert.equal(secondsLeft(target, 500000), 0)
  assert.equal(extendTimer(target, 500000), 560000)
  assert.equal(extendTimer(target, 250000), 460000)
  assert.equal(restoreGuide('bad JSON', steps).step, 0)
})

test('session keys isolate recipe edits and planned serving counts; invalid values use recipe servings', () => {
  const steps = guideSteps({ method: 'Fry for 5 minutes.' })
  assert.equal(cookingServings('8', 4), 8)
  for (const value of [null, 0, 4000, '2.5', 'invalid']) assert.equal(cookingServings(value, 4), 4)
  assert.notEqual(guideIdentity('r', steps, 4), guideIdentity('r', steps, 8))
  assert.notEqual(guideIdentity('r', steps, 4), guideIdentity('r', guideSteps({ method: 'Bake for 5 minutes.' }), 4))
})

test('long staged recipes keep wrapped text, phase labels, each stated timer and recipe order', () => {
  const steps = guideSteps({ method: 'For the filling:\nStep 1\nCook for 30 mins–1 hr, then rest for 10 mins.\n\n### For the sauce\n2. Heat gently for 1 hr 20 mins.\nStir occasionally.\n3. Serve warm.' })
  assert.deepEqual(steps.map(({ stage }) => stage), ['For the filling', 'For the sauce', 'For the sauce'])
  assert.deepEqual(steps.map(({ timers }) => timers.map(({ seconds }) => seconds)), [[1800, 600], [4800], []])
  assert.equal(steps[0].timers[0].checkEarly, true)
  assert.match(steps[1].text, /Stir occasionally\.$/)
  assert.equal(steps[2].text, 'Serve warm.')
})

test('multiple timers do not guess per-weight or per-batch amounts; a manual timer remains available', () => {
  assert.deepEqual(stepTimers('Roast for 20 mins per 500g.'), [])
  assert.deepEqual(stepTimers('Fry for 3–5 minutes each side.'), [])
  assert.deepEqual(stepTimers('Fry for 5–3 minutes.'), [])
  assert.deepEqual(stepTimers('Bake for 20 minutes, then rest for 30 seconds.').map(({ seconds }) => seconds), [1200, 30])
  assert.equal(customDuration('', '45'), 45)
  assert.equal(customDuration('2', '15'), 135)
  assert.equal(customDuration('', '60'), null)
  assert.equal(customDuration('-1', '50'), null)
  assert.equal(customDuration('', ''), null)
})

test('wrapped sentences are not accidentally promoted to new numbered steps in a single paragraph', () => {
  const steps = guideSteps({ method: 'For the sauce\n1. Bring it to the boil.\nSimmer for 3 minutes.\n2. Serve.' })
  assert.equal(steps.length, 2)
  assert.equal(steps[0].stage, 'For the sauce')
  assert.equal(steps[0].text, 'Bring it to the boil.\nSimmer for 3 minutes.')
  assert.equal(steps[0].timers[0].seconds, 180)
})
