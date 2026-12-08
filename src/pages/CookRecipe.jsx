import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Clock, RotateCcw, Timer } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Pressable from '../components/ui/Pressable'
import { recipes as samples } from '../data/sampleData'
import { SAFETY_POLICY } from '../domain/cooking/compiler.js'
import { cookingServings, extendTimer, guideIdentity, guideSteps, restoreGuide, secondsLeft, timerTarget } from '../domain/cooking/recipeGuide.js'
import { formatIngredientForSingleUnit, parseIngredients } from '../utils/ingredientParser'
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

function initialGuide(key, steps) {
  try {
    return restoreGuide(window.localStorage.getItem(key), steps)
  } catch {
    return restoreGuide(null, steps)
  }
}

function CookingIngredients({ recipe, servings }) {
  const parsed = recipe.parsedIngredients?.length
    ? recipe.parsedIngredients
    : parseIngredients(recipe.ingredients || '')
  const scale = servings / cookingServings(recipe.servings)
  if (!parsed.length) return null
  return (
    <details className="cook-ingredients">
      <summary>Ingredients for {servings}</summary>
      <ul>
        {parsed.map((ingredient, index) => {
          const quantity = Number(ingredient.quantity)
          const unscaled = ingredient.rawText || ingredient.name
          const text = scale !== 1 && Number.isFinite(quantity) && quantity > 0
            ? formatIngredientForSingleUnit({ ...ingredient, quantity: String(Number((quantity * scale).toPrecision(8))) })
            : unscaled
          return <li key={index}>{text}</li>
        })}
      </ul>
      {scale !== 1 && <p>Ingredient quantities are scaled where possible. The method and times stay as written.</p>}
    </details>
  )
}

function GuideSession({ recipe, steps, servings, storageKey }) {
  const [session, setSession] = useState(() => initialGuide(storageKey, steps))
  const [now, setNow] = useState(() => Date.now())
  const [saveFailed, setSaveFailed] = useState(false)
  const [wakeStatus, setWakeStatus] = useState('')
  const [awake, setAwake] = useState(false)
  const [resetPending, setResetPending] = useState(false)
  const heading = useRef(null)
  const wakeLock = useRef(null)
  const { step, complete, timers } = session
  const active = steps[step]
  const target = timers[active.id]
  const remaining = target ? secondsLeft(target, now) : null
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
    heading.current?.focus()
  }

  function updateTimer(id, update) {
    const eventTime = Date.now()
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
    heading.current?.focus()
  }

  const otherTimers = steps.filter(({ id }) => timers[id] && (complete || active.id !== id))
  return (
    <article className="cook-guide">
      <Link className="cook-return" to={`/recipes/${getRecipeKey(recipe)}`}>
        <ArrowLeft size={16} /> Back to recipe
      </Link>
      <p className="eyebrow">Chef Mode · {servings} {servings === 1 ? 'serving' : 'servings'}</p>
      <h1>{recipe.name}</h1>
      <CookingIngredients recipe={recipe} servings={servings} />
      <section className="cook-step" aria-label={complete ? 'Recipe complete' : 'Current cooking step'}>
        <p className="cook-progress">{complete ? 'All steps reviewed' : `Step ${step + 1} of ${steps.length}`}</p>
        <h2 ref={heading} tabIndex={-1}>{complete ? 'Ready to serve?' : active.text}</h2>
        {complete && <p>Check that the food is ready before serving. A timer can’t tell you whether it’s cooked through.</p>}
        {!complete && active.timer && (
          <div className="cook-timer">
            {!target ? (
              <Pressable onClick={() => updateTimer(active.id, (_, time) => timerTarget(active.timer.seconds, time))}>
                <Timer size={17} />
                {active.timer.checkEarly ? 'Set a check timer' : 'Start timer'} · {clockString(active.timer.seconds)}
              </Pressable>
            ) : (
              <>
                <p className="cook-time" aria-label="Time remaining">{remaining === 0 ? 'Time to check' : clockString(remaining)}</p>
                <div className="cook-timer-actions">
                  <Pressable size="sm" onClick={() => updateTimer(active.id, extendTimer)}>+1 minute</Pressable>
                  <Pressable size="sm" onClick={() => updateTimer(active.id, () => null)}>Clear timer</Pressable>
                </div>
                {remaining === 0 && <p role="status">Check this step before moving on.</p>}
              </>
            )}
          </div>
        )}
        {!complete && (
          <div className="cook-controls">
            <Pressable onClick={() => move(-1)} disabled={step === 0} aria-label="Previous step">
              <ArrowLeft size={19} />
            </Pressable>
            <Pressable variant="primary" onClick={() => move(1)}>
              {step === steps.length - 1 ? 'Finish steps' : 'Next step'}
              {step === steps.length - 1 ? <Check size={19} /> : <ArrowRight size={19} />}
            </Pressable>
          </div>
        )}
      </section>
      {otherTimers.length > 0 && (
        <aside className="cook-running">
          <h2>Other timers</h2>
          {otherTimers.map(({ id }) => {
            const left = secondsLeft(timers[id], now)
            return (
              <div key={id}>
                <span>Step {steps.findIndex((entry) => entry.id === id) + 1} · {left ? clockString(left) : 'Time to check'}</span>
                <button type="button" onClick={() => updateTimer(id, () => null)}>Clear</button>
              </div>
            )
          })}
        </aside>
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
  const [search] = useSearchParams()
  const [recipes] = useState(() => getVisibleRecipes(getSavedRecipes(), samples, getRemovedRecipeIds()))
  const recipe = findRecipeByKey(recipes, recipeKey)
  const steps = guideSteps(recipe)
  if (!recipe || !steps.length) {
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
  const servings = cookingServings(search.get('servings'), recipe.servings)
  const key = guideIdentity(getRecipeId(recipe), steps, servings)
  return <GuideSession key={key} recipe={recipe} steps={steps} servings={servings} storageKey={key} />
}
