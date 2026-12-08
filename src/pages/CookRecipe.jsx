import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Clock, RotateCcw, Timer } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Pressable from '../components/ui/Pressable'
import { recipes as samples } from '../data/sampleData'
import { SAFETY_POLICY } from '../domain/cooking/compiler.js'
import { cookingServings, customDuration, extendTimer, guideIdentity, restoreGuide, secondsLeft, timerTarget } from '../domain/cooking/recipeGuide.js'
import { cookFlow } from '../domain/cooking/cookFlow.js'
import { getRemovedRecipeIds, getSavedRecipes } from '../utils/localStorage'
import { findRecipeByKey, getRecipeId, getRecipeKey, getVisibleRecipes } from '../utils/recipeKeys'
import './cookRecipe.css'

function clockString(seconds) {
  const minutes = Math.floor(seconds / 60)
  const left = String(seconds % 60).padStart(2, '0')
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${left}`
    : `${minutes}:${left}`
}

// Break long saved paragraphs into readable blocks without changing wording
// or turning punctuation inside temperatures, decimals or abbreviations
// into steps. A timer still belongs to the entire source step.
function instructionBlocks(text) {
  if (text.length < 105) return [text]
  return text.split(/(?<=[.!?])\s+(?=(?:Add|Bake|Bring|Check|Combine|Cook|Cover|Fry|Heat|Leave|Mix|Meanwhile|Next|Place|Pour|Remove|Rest|Return|Reduce|Roast|Season|Serve|Simmer|Stir|Then|Transfer|Turn|Uncover|Whisk)\b)/)
}

function initialGuide(key, steps) {
  try {
    return restoreGuide(window.localStorage.getItem(key), steps)
  } catch {
    return restoreGuide(null, steps)
  }
}

function CookingIngredients({ ingredients, servings }) {
  if (!ingredients.length) return null
  return (
    <details className="cook-ingredients">
      <summary>See all ingredients · {servings} {servings === 1 ? 'serving' : 'servings'}</summary>
      <ul>{ingredients.map((ingredient, index) => <li key={index}>{ingredient}</li>)}</ul>
      <p>An amount marked “original” hasn’t been adjusted for servings. Cooking times stay as written.</p>
    </details>
  )
}

function StepPreparation({ active }) {
  if (!active.measures.length && !active.cue && !active.recipeAmounts?.length &&
      !active.checkPortion && !active.checkRoute && !active.checkAmount && !active.checkReference && !active.checkScale && !active.prep?.length) return null
  return (
    <div className="cook-step-measures">
      <h3>For this step</h3>
      {active.cue && <p className="cook-prep-cue">{active.cue}</p>}
      {active.measures.length > 0 && (
        <ul>{active.measures.map((measure, index) => <li key={index}>{measure}</li>)}</ul>
      )}
      {active.prep?.length > 0 && (
        <div className="cook-recipe-amounts">
          <p>Stage ingredients · recipe totals</p>
          <ul>{active.prep.map((amount, index) => <li key={index}>{amount}</li>)}</ul>
        </div>
      )}
      {active.recipeAmounts?.length > 0 && (
        <div className="cook-recipe-amounts">
          <p>Other ingredients · recipe totals</p>
          <ul>{active.recipeAmounts.map((amount, index) => <li key={index}>{amount}</li>)}</ul>
        </div>
      )}
      {active.checkPortion && <p className="cook-check-amount">The copy has different amounts for different portions. Check the original recipe for your serving size before measuring.</p>}
      {active.checkRoute && <p className="cook-check-amount">This step is conditional. Follow the timing for your method only; no preset is offered.</p>}
      {active.checkAmount && <p className="cook-check-amount">Check the amount in the recipe. Not every portion could be measured.</p>}
      {active.checkScale && <p className="cook-check-amount">Some quantities in the original method haven’t been rescaled. Check them before using this step.</p>}
      {active.checkReference && <p className="cook-check-amount">Check what “the slices” refers to before continuing.</p>}
    </div>
  )
}

function TimerControls({ id, target, now, title, onUpdate }) {
  const remaining = secondsLeft(target, now)
  return (
    <div className={`cook-timer-card${remaining === 0 ? ' is-due' : ''}`}>
      <div>
        <p className="cook-timer-label">{title}</p>
        <p className="cook-time" aria-label={`Time remaining for ${title}`}>
          {remaining === 0 ? 'Time to check' : clockString(remaining)}
        </p>
        {remaining === 0 && <span role="status" className="cook-timer-due">{title} timer finished. Check the food.</span>}
      </div>
      <div className="cook-timer-actions">
        <button type="button" aria-label={`Add 1 minute to ${title}`} onClick={() => onUpdate(id, extendTimer, Date.now())}>+1 min</button>
        <button type="button" aria-label={`Clear ${title} timer`} onClick={() => onUpdate(id, () => null, Date.now())}>Clear</button>
      </div>
    </div>
  )
}

function GuideSession({ recipe, flow, servings, storageKey, onChooseMethod }) {
  const { steps, ingredients, needsReview } = flow
  const [session, setSession] = useState(() => initialGuide(storageKey, steps))
  const [now, setNow] = useState(() => Date.now())
  const [saveFailed, setSaveFailed] = useState(false)
  const [wakeStatus, setWakeStatus] = useState('')
  const [awake, setAwake] = useState(false)
  const [resetPending, setResetPending] = useState(false)
  const [minutes, setMinutes] = useState('')
  const [seconds, setSeconds] = useState('')
  const duration = customDuration(minutes, seconds)
  const heading = useRef(null)
  const wakeLock = useRef(null)
  const { step, complete, timers } = session
  const active = steps[step]
  const ticking = Object.keys(timers).length > 0

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(session))
    } catch {
      // Keep the current session usable even if the browser refuses storage.
      const id = window.setTimeout(() => setSaveFailed(true), 0)
      return () => window.clearTimeout(id)
    }
  }, [storageKey, session])

  useEffect(() => {
    if (!ticking) return
    const refresh = () => setNow(Date.now())
    const interval = window.setInterval(refresh, 500)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('pageshow', refresh)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('pageshow', refresh)
    }
  }, [ticking])

  useEffect(() => {
    const ref = wakeLock
    return () => { ref.current?.release().catch(() => {}) }
  }, [])

  function move(offset) {
    setSession((current) => {
      const next = current.step + offset
      return { ...current, complete: next >= steps.length, step: Math.min(steps.length - 1, Math.max(0, next)) }
    })
    setResetPending(false)
    setMinutes('')
    setSeconds('')
    heading.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function updateTimer(id, update, eventTime) {
    setNow(eventTime)
    setSession((current) => {
      const next = { ...current.timers }
      const updated = update(next[id], eventTime)
      if (updated === null) delete next[id]
      else next[id] = updated
      return { ...current, timers: next }
    })
  }

  async function keepScreenOn() {
    if (!navigator.wakeLock) {
      setWakeStatus('Screen wake lock is not available in this browser.')
      return
    }
    try {
      if (wakeLock.current && !wakeLock.current.released) {
        await wakeLock.current.release()
        return
      }
      wakeLock.current = await navigator.wakeLock.request('screen')
      setAwake(true)
      setWakeStatus('Screen stays awake while Chef Mode is visible.')
      wakeLock.current.addEventListener('release', () => {
        setAwake(false)
        setWakeStatus('Screen wake lock is off.')
      }, { once: true })
    } catch {
      setWakeStatus('Could not keep the screen awake.')
    }
  }

  function restart() {
    setResetPending(false)
    setSession({ step: 0, complete: false, timers: {} })
    heading.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const allTimers = steps.flatMap((item, index) => [
    ...item.timers,
    { id: item.customTimer, label: 'Custom timer' },
  ].map((timer) => ({ ...timer, step: index + 1, shortLabel: timer.label })))
  const currentTimers = allTimers.filter(({ id, step: timerStep }) => !complete && timers[id] && timerStep === step + 1)
  const otherTimers = allTimers.filter(({ id, step: timerStep }) => timers[id] && (complete || timerStep !== step + 1))
  const dueCount = otherTimers.filter(({ id }) => secondsLeft(timers[id], now) === 0).length
  const nextOtherTimer = otherTimers.length
    ? Math.min(...otherTimers.map(({ id }) => secondsLeft(timers[id], now)))
    : null
  return (
    <article className="cook-guide">
      <Link className="cook-return" to={`/recipes/${getRecipeKey(recipe)}`}>
        <ArrowLeft size={16} /> Back to recipe
      </Link>
      <p className="eyebrow">Chef Mode · {servings} {servings === 1 ? 'serving' : 'servings'}</p>
      <h1>{recipe.name}</h1>
      {flow.selected && flow.choiceKind === 'variant' && <p className="cook-review-note">{flow.selected}</p>}
      {flow.selected && onChooseMethod && <button className="cook-switch-method" type="button" onClick={onChooseMethod}>{flow.choiceKind === 'variant' ? 'Change recipe variation' : 'Change cooking method'}</button>}
      {flow.unlinkedVariant && <p className="cook-review-note">The ingredients couldn’t be matched to each variation. Check the original ingredient list before cooking or shopping.</p>}
      {flow.batchLimited && <p className="cook-review-note">The source gives batch instructions for {servings} servings. This guide uses the original amounts.</p>}
      <CookingIngredients ingredients={ingredients} servings={servings} />
      {step === 0 && !complete && needsReview && (
        <p className="cook-review-note">A few steps need a check. Chef Mode flags unclear ingredients or portions instead of filling them in.</p>
      )}
      <section className="cook-step" aria-label={complete ? 'Recipe complete' : 'Current cooking step'}>
        <div className="cook-progress-row">
          <p className="cook-progress">{complete ? 'All steps reviewed' : active.stage || 'Method'}</p>
          {!complete && <p className="cook-step-count">Step {step + 1} of {steps.length}</p>}
        </div>
        <progress className="cook-meter" aria-label="Recipe progress" value={complete ? steps.length : step + 1} max={steps.length} />
        <h2 ref={heading} tabIndex={-1} className="cook-instruction">
          {complete ? 'Ready to serve?' : instructionBlocks(active.instruction).map((block, index) =>
            <span key={index}>{block}</span>,
          )}
        </h2>
        {!complete && <StepPreparation active={active} />}
        {!complete && (active.originalText || active.instruction !== active.text) && (
          <details className="cook-original" key={active.id}>
            <summary>Original wording</summary>
            <p>{active.originalText || active.text}</p>
          </details>
        )}
        {complete && <p>Check that the food is ready before serving. A timer can’t tell you whether it’s cooked through.</p>}
        {complete && flow.storage?.length > 0 && (
          <details className="cook-original">
            <summary>After-cooking notes from the recipe</summary>
            {flow.storage.map((line, index) => <p key={index}>{line}</p>)}
          </details>
        )}
        {!complete && (
          <div className="cook-tools">
            {active.timers.some(({ id }) => !timers[id]) && (
              <div className="cook-presets" aria-label="Timers from this step">
                {active.timers.filter(({ id }) => !timers[id]).map((timer) => (
                  <Pressable key={timer.id} size="sm" onClick={() => updateTimer(timer.id, (_, time) => timerTarget(timer.seconds, time), Date.now())}>
                    <Timer size={16} />
                    {active.timers.length === 1
                      ? `${timer.checkEarly ? 'Check in' : 'Start timer'} · ${clockString(timer.seconds)}`
                      : `${timer.checkEarly ? 'Check in' : 'Start'} ${timer.label}`}
                  </Pressable>
                ))}
              </div>
            )}
            {currentTimers.map(({ id, shortLabel }, index) => (
              <TimerControls key={id} id={id} title={`Step ${step + 1} · ${shortLabel}${currentTimers.filter((entry) => entry.shortLabel === shortLabel).length > 1 ? ` (${index + 1})` : ''}`}
                target={timers[id]} now={now} onUpdate={updateTimer} />
            ))}
            {!timers[active.customTimer] && (
              <details className="cook-custom" key={active.id}>
                <summary>Set my own timer</summary>
                <form onSubmit={(event) => {
                  event.preventDefault()
                  if (duration) updateTimer(active.customTimer, (_, time) => timerTarget(duration, time), Date.now())
                  setMinutes('')
                  setSeconds('')
                }}>
                  <label>Minutes<input type="number" inputMode="numeric" min="0" max="1440" value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>
                  <label>Seconds<input type="number" inputMode="numeric" min="0" max="59" value={seconds} onChange={(event) => setSeconds(event.target.value)} /></label>
                  <Pressable size="sm" type="submit" disabled={!duration}>Start</Pressable>
                </form>
              </details>
            )}
          </div>
        )}
      </section>
      {otherTimers.length > 0 && (
        <details className={`cook-running${dueCount ? ' has-due' : ''}`}>
          <summary>
            {otherTimers.length} {otherTimers.length === 1 ? 'timer' : 'timers'} from other steps
            {dueCount > 0
              ? <span role="status"> · {dueCount} to check</span>
              : <span> · next in {clockString(nextOtherTimer)}</span>}
          </summary>
          {otherTimers.map(({ id, step: timerStep, shortLabel }, index) => (
            <TimerControls key={id} id={id} title={`Step ${timerStep} · ${shortLabel}${otherTimers.filter((entry) => entry.step === timerStep && entry.shortLabel === shortLabel).length > 1 ? ` (${index + 1})` : ''}`}
              target={timers[id]} now={now} onUpdate={updateTimer} />
          ))}
        </details>
      )}
      {!complete && (
        <nav className="cook-controls" aria-label="Step controls">
          <Pressable onClick={() => move(-1)} disabled={step === 0} aria-label="Previous step">
            <ArrowLeft size={19} />
          </Pressable>
          <Pressable variant="primary" onClick={() => move(1)}>
            {step === steps.length - 1 ? 'Finish steps' : 'Next step'}
            {step === steps.length - 1 ? <Check size={19} /> : <ArrowRight size={19} />}
          </Pressable>
        </nav>
      )}
      <div className="cook-footer">
        <button type="button" aria-pressed={awake} onClick={keepScreenOn}><Clock size={16} /> {awake ? 'Let screen sleep' : 'Keep screen awake'}</button>
        {(step > 0 || complete || ticking) && (
          <button type="button" onClick={() => setResetPending((value) => !value)}><RotateCcw size={15} /> {complete ? 'Cook again' : 'Restart'}</button>
        )}
      </div>
      {resetPending && (
        <div className="cook-confirm" role="group" aria-label="Confirm restart">
          <p>Start from step one and clear all timers?</p>
          <Pressable size="sm" onClick={() => setResetPending(false)}>Keep cooking</Pressable>
          <Pressable size="sm" onClick={restart}>Start over</Pressable>
        </div>
      )}
      {wakeStatus && <p className="helper" role="status">{wakeStatus}</p>}
      {saveFailed && <p className="helper" role="status">This browser couldn’t save the session. Keep this page open to avoid losing progress.</p>}
      <p className="helper cook-note">Timers catch up when you reopen Chef Mode. Don’t rely on an alarm while your phone is locked. <a href={SAFETY_POLICY.cooking} target="_blank" rel="noreferrer">Food safety guidance</a></p>
    </article>
  )
}

export default function CookRecipe() {
  const { recipeKey } = useParams()
  const [search, setSearch] = useSearchParams()
  const [recipes] = useState(() => getVisibleRecipes(getSavedRecipes(), samples, getRemovedRecipeIds()))
  const recipe = findRecipeByKey(recipes, recipeKey)
  const servings = cookingServings(search.get('servings'), recipe?.servings)
  const plannedVariant = search.get('variant')
  const flow = recipe ? cookFlow(recipe, servings, plannedVariant || search.get('method')) : null
  if (!flow?.steps.length) {
    return (
      <div className="empty-panel">
        <h1>{recipe ? 'No cooking steps yet' : 'Recipe not found'}</h1>
        <p>{recipe ? 'Add a method to use Chef Mode.' : 'This recipe may not be saved on this device.'}</p>
        <Pressable to={recipe ? `/recipes/${getRecipeKey(recipe)}/edit` : '/recipes'} className="mt-4">
          {recipe ? 'Edit recipe' : 'Back to recipes'}
        </Pressable>
      </div>
    )
  }
  function chooseMethod(method) {
    const params = new URLSearchParams(search)
    if (method) params.set('method', method)
    else params.delete('method')
    setSearch(params, { replace: true })
  }
  if (flow.choices.length && !flow.selected) {
    return (
      <article className="cook-guide">
        <Link className="cook-return" to={`/recipes/${getRecipeKey(recipe)}`}><ArrowLeft size={16} /> Back to recipe</Link>
        <p className="eyebrow">Chef Mode · {recipe.name}</p>
        <h1>{flow.choiceKind === 'variant' ? 'Choose a recipe variation' : 'Choose a cooking method'}</h1>
        <p>{flow.choiceKind === 'variant' ? 'Pick one variation, or just make the base recipe.' : 'Pick the equipment you’re using. You only need to follow one path.'}</p>
        <div className="cook-method-choice">
          {flow.choices.map((option) => (
            <Pressable key={option} variant="surface" onClick={() => chooseMethod(option)}>{option}</Pressable>
          ))}
        </div>
      </article>
    )
  }
  const key = guideIdentity(getRecipeId(recipe), flow.steps, flow.guidedServings)
  return <GuideSession key={key} recipe={recipe} flow={flow} servings={flow.guidedServings} storageKey={key} onChooseMethod={plannedVariant && flow.choiceKind === 'variant' ? null : () => chooseMethod(null)} />
}
