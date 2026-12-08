import test from 'node:test'
import assert from 'node:assert/strict'
import { cookingServings, extendTimer, guideIdentity, guideSteps, restoreGuide, secondsLeft, stepTimer, timerTarget } from '../src/domain/cooking/recipeGuide.js'

test('guide follows the saved edited order and preserves source wording', () => {
  const steps = guideSteps({ method: '1. Heat the oven to 200°C.\n\n2. Bake for 10 minutes, or until golden.' })
  assert.deepEqual(steps.map(({ text }) => text), ['Heat the oven to 200°C.', 'Bake for 10 minutes, or until golden.'])
  assert.equal(steps[0].timer, null)
  assert.deepEqual(steps[1].timer, { seconds: 600, checkEarly: false })
  assert.equal(guideSteps({ instructions: ['Stir for 30 seconds.', 'Serve.'] }).length, 2)
  assert.deepEqual(guideSteps({ method: '   ' }), [])
})

test('timer suggestions use one explicit duration and start at the lower end of a range', () => {
  assert.deepEqual(stepTimer('Cook for 3–5 minutes.'), { seconds: 180, checkEarly: true })
  assert.deepEqual(stepTimer('Rest for half a minute.'), null)
  assert.deepEqual(stepTimer('Bake for 1 hour.'), { seconds: 3600, checkEarly: false })
  assert.equal(stepTimer('Heat the pan for 1 minute, then stir for 2 minutes.'), null)
  assert.equal(stepTimer('Use 2 tbsp oil and allow a few minutes.'), null)
  assert.equal(stepTimer('Rest for ½ minute.'), null)
  assert.equal(stepTimer('Fry for a moment.'), null)
  assert.equal(stepTimer('Item number 4. minutes are not set.'), null)
})

test('timers are wall-clock targets that survive time away; adding a minute never marks a step done', () => {
  const steps = guideSteps({ method: 'Boil for 5 minutes.\nServe warm.' })
  const id = steps[0].id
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
