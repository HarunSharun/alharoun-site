import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import questions from '../data/questions.json'
import { shareLink } from '../config.js'
import LoadingPoster from '../components/LoadingPoster.jsx'
import useIsPhone from '../components/useIsPhone.js'

// The 3D viewer (three.js, about 1 MB of code) loads separately, so the page and the car's still
// picture show at once instead of waiting for it.
const GuessViewer = lazy(() => import('../components/GuessViewer.jsx'))

// Shown until the viewer's code has arrived: the same still picture and loading bar the viewer shows
// while the car downloads, so the hand-over is seamless.
function ViewerPlaceholder({ poster }) {
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: 'var(--viewer-bg)' }}>
      <LoadingPoster image={poster} show fit="contain" />
    </div>
  )
}

// Start downloading the car file as soon as it is the one to show, alongside the viewer's code,
// instead of after it. The viewer's loader then gets the file from this download.
function usePreloadModel(url) {
  useEffect(() => {
    if (!url || document.querySelector(`link[rel="preload"][href="${url}"]`)) return
    const link = document.createElement('link')
    link.rel = 'preload'
    link.as = 'fetch'
    link.href = url
    link.crossOrigin = 'anonymous' // matches the loader's fetch, so the browser reuses this download
    document.head.appendChild(link)
  }, [url])
}

// Two cars a day. First one of the round 1 cars (in questions.json), then, once it is guessed, one of
// the round 2 cars. Each round takes its cars in turn, one a day; the day changes at midnight UTC.
const FIRST_ROUND = questions.filter((q) => q.round === 1)
const SECOND_ROUND = questions.filter((q) => q.round === 2)
const CARS_A_DAY = 2
const DAY_MS = 86400000
const carsFor = (day) => [FIRST_ROUND[day % FIRST_ROUND.length], SECOND_ROUND[day % SECOND_ROUND.length]]

// Set to 0, 1, 2... to play that many days ahead while testing. Set back to null when done.
const TEST_DAY_OFFSET = null
const today = () => Math.floor(Date.now() / DAY_MS) + (TEST_DAY_OFFSET ?? 0)

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

// Still picture shown while the 3D car loads: /guess/models/q1.glb -> /guess/posters/q1.jpg, with a
// "-day" version on the light Day background.
function posterFor(model) {
  const day = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'day'
  return model.replace('/models/', '/posters/').replace(/.glb$/, day ? '-day.jpg' : '.jpg')
}

// Height in pixels of an element, kept up to date as it changes.
function useHeight() {
  const ref = useRef(null)
  const [height, setHeight] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setHeight(Math.round(el.getBoundingClientRect().height)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, height]
}

// "Next · 5h 12m": time until the next day's cars (midnight UTC).
function timeToNextCars() {
  const left = DAY_MS - (Date.now() % DAY_MS)
  const h = Math.floor(left / 3600000)
  const m = Math.max(1, Math.ceil((left % 3600000) / 60000))
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}
function useTimeToNextCars() {
  const [left, setLeft] = useState(timeToNextCars)
  useEffect(() => {
    const t = setInterval(() => setLeft(timeToNextCars()), 30000)
    return () => clearInterval(t)
  }, [])
  return left
}
function NextCarsButton() {
  const left = useTimeToNextCars()
  return (
    <button type="button" className="btn btn-ghost guess-next-btn" disabled aria-label={`Next cars in ${left}`}>
      Next · {left}
    </button>
  )
}
function NextCarsText() {
  const left = useTimeToNextCars()
  return <p className="muted guess-next">New cars in {left}.</p>
}

function readStreak() {
  try {
    return Number(localStorage.getItem('streak') || 0)
  } catch {
    return 0
  }
}

function saveStreak(n) {
  try {
    localStorage.setItem('streak', String(n))
  } catch {
    // storage blocked, ignore
  }
}

// Today's answers on this device, so coming back skips the cars already played:
//   localStorage 'guess-today' = { day: 20437, picks: [{ model, picked }, ...] }  (one per car played)
// Another day's (or another car's) answers are ignored.
const PROGRESS_KEY = 'guess-today'
function readPicks(day, cars) {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY))
    if (saved?.day !== day || !Array.isArray(saved.picks)) return []
    const picks = []
    for (const [i, car] of cars.entries()) {
      const p = saved.picks[i]
      if (!p || p.model !== car.model || !car.options.includes(p.picked)) break
      picks.push({ model: p.model, picked: p.picked })
    }
    return picks
  } catch {
    return []
  }
}
function savePicks(day, picks) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ day, picks }))
  } catch {
    // storage blocked: the game still works, it just can't remember
  }
}

// The day's two cars and the visitor's answers. `step` is the car on screen (0 or 1), or 2 once
// both are done and the visitor came back later (the summary with the countdown).
function useDailyGame() {
  const [day] = useState(today) // fixed while the page is open, so the cars don't change mid-game
  const [cars] = useState(() => carsFor(day))
  const [picks, setPicks] = useState(() => readPicks(day, cars))
  const [step, setStep] = useState(() => Math.min(picks.length, CARS_A_DAY))
  const [streak, setStreak] = useState(readStreak)

  const car = cars[step] ?? null
  const picked = picks[step]?.picked ?? null

  function choose(option) {
    if (!car || picked) return
    const next = [...picks.slice(0, step), { model: car.model, picked: option }]
    setPicks(next)
    savePicks(day, next)
    const s = option === car.answer ? streak + 1 : 0
    setStreak(s)
    saveStreak(s)
  }

  const score = picks.filter((p, i) => p.picked === cars[i].answer).length
  const allDone = picks.length >= CARS_A_DAY
  // The car to fetch in the background once this one is showing: today's second car, then
  // tomorrow's first.
  const nextModel = step === 0 ? cars[1].model : carsFor(day + 1)[0].model
  return { cars, car, step, picked, picks, score, allDone, streak, nextModel, choose, nextCar: () => setStep((s) => s + 1) }
}

export default function Guess() {
  const isPhone = useIsPhone()
  const [topRef, topHeight] = useHeight()
  const [bottomRef, bottomHeight] = useHeight()
  const game = useDailyGame()
  const { cars, car, step, picked, picks, score, allDone, streak, nextModel, choose, nextCar } = game
  usePreloadModel(car?.model)

  const correct = car != null && picked === car.answer
  const shareText = `I got ${score}/${CARS_A_DAY} in today's Guess the Mercedes! Streak: ${streak}. Play here: ${window.location.origin}/guess`
  const stepLabel = car ? `Car ${step + 1} of ${CARS_A_DAY}` : 'Today'

  // Look of each answer once one is picked: the right answer is marked, and so is a wrong pick.
  const stateOf = (option) => {
    if (!picked) return ''
    if (option === car.answer) return 'is-correct'
    if (option === picked) return 'is-wrong'
    return 'is-out'
  }

  // Both cars done (now or on an earlier visit): how each went.
  const summary = (
    <ul className="guess-summary">
      {cars.map((c, i) => {
        const ok = picks[i]?.picked === c.answer
        return (
          <li key={c.model} className={ok ? 'is-correct' : 'is-wrong'}>
            <span className="guess-summary-mark" aria-hidden="true">{ok ? '✓' : '✗'}</span>
            <span>
              Car {i + 1}: <strong>{c.answer}</strong>
              <span className="sr-only">{ok ? ' (right)' : ' (wrong)'}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )

  // Still picture instead of the 3D once today's cars are done (nothing more to turn or download).
  const donePicture = (
    <div className="guess-done-pic">
      <img src={posterFor(cars[CARS_A_DAY - 1].model)} alt={`Today's last car, the ${cars[CARS_A_DAY - 1].answer}`} />
    </div>
  )

  // Phones: the car fills the screen; the question bar floats at the top and the answers (then the
  // result) float at the bottom, over the car. Only sideways drags on the car between them turn it.
  if (isPhone) {
    return (
      <main className="page guess is-phone">
        <h1 className="sr-only">Guess the Mercedes</h1>
        <div className="guess-frame">
          {car ? (
            <Suspense fallback={<ViewerPlaceholder poster={posterFor(car.model)} />}>
              <GuessViewer
                key={car.model}
                url={car.model}
                prefetch={nextModel}
                poster={posterFor(car.model)}
                phone
                insetTop={topHeight ? topHeight + 12 : 0}
                insetBottom={bottomHeight}
              />
            </Suspense>
          ) : (
            donePicture
          )}

          <div className="guess-topbar" ref={topRef}>
            <h2 className="guess-topbar-q" id="guess-question">
              <span className="guess-topbar-step">{stepLabel}</span>
              {car ? 'Which Mercedes is this?' : "You've played today's cars"}
            </h2>
            <span className="guess-topbar-streak" aria-live="polite">
              <span className="guess-topbar-label">Streak</span> {streak}
            </span>
          </div>

          <section className="guess-overlay" ref={bottomRef} aria-labelledby="guess-question">
            {car && !picked ? (
              <div className="guess-answers">
                {car.options.map((option, i) => (
                  <button key={option} type="button" className="guess-answer" onClick={() => choose(option)}>
                    <span className="guess-letter" aria-hidden="true">{LETTERS[i]}</span>
                    <span className="guess-option">{option}</span>
                  </button>
                ))}
              </div>
            ) : car && !allDone ? (
              <div className={`guess-result ${correct ? 'is-correct' : 'is-wrong'}`} role="status">
                <p className="guess-verdict">{correct ? 'Correct!' : 'Not quite.'}</p>
                <p className="guess-car-name">
                  {correct ? "It's the " : 'It was the '}
                  <strong>{car.answer}</strong>.
                </p>
                <div className="guess-result-actions is-single">
                  <button type="button" className="btn" onClick={nextCar}>
                    Next car →
                  </button>
                </div>
              </div>
            ) : (
              <div className={`guess-result ${car ? (correct ? 'is-correct' : 'is-wrong') : 'is-done'}`} role="status">
                {car && <p className="guess-verdict">{correct ? 'Correct!' : 'Not quite.'}</p>}
                {car && (
                  <p className="guess-car-name">
                    {correct ? "It's the " : 'It was the '}
                    <strong>{car.answer}</strong>.
                  </p>
                )}
                {!car && (
                  <p className="guess-verdict">
                    {score} of {CARS_A_DAY} today
                  </p>
                )}
                {!car && summary}
                <div className="guess-result-actions">
                  <a className="btn" href={shareLink(shareText)} target="_blank" rel="noopener noreferrer">
                    Share
                  </a>
                  <NextCarsButton />
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    )
  }

  return (
    <main className="page guess">
      <header className="guess-head">
        <div>
          <p className="eyebrow">Daily game</p>
          <h1 className="display guess-title">Guess the Mercedes</h1>
          <p className="lead">Two new cars every day. Turn each one around, look closely, then pick the model.</p>
        </div>
        <div className="guess-streak" aria-live="polite">
          <span className="caption">Streak</span>
          <span className="guess-streak-num">{streak}</span>
        </div>
      </header>

      <div className="guess-layout">
        <div className="guess-stage">
          {car ? (
            <Suspense fallback={<ViewerPlaceholder poster={posterFor(car.model)} />}>
              <GuessViewer key={car.model} url={car.model} prefetch={nextModel} poster={posterFor(car.model)} />
            </Suspense>
          ) : (
            donePicture
          )}
          {car && <p className="guess-hint caption">Drag to turn</p>}
        </div>

        <section className="guess-panel" aria-labelledby="guess-question">
          <p className="eyebrow guess-step">{stepLabel}</p>
          <h2 id="guess-question" className="guess-question">
            {car ? 'Which Mercedes is this?' : "You've played today's cars"}
          </h2>

          {car ? (
            <div className="guess-answers">
              {car.options.map((option, i) => (
                <button
                  key={option}
                  type="button"
                  className={`guess-answer ${stateOf(option)}`}
                  onClick={() => choose(option)}
                  disabled={!!picked}
                  aria-pressed={picked === option}
                >
                  <span className="guess-letter" aria-hidden="true">{LETTERS[i]}</span>
                  <span className="guess-option">{option}</span>
                </button>
              ))}
            </div>
          ) : (
            summary
          )}

          {car && picked && !allDone && (
            <div className={`guess-result ${correct ? 'is-correct' : 'is-wrong'}`} role="status">
              <p className="guess-verdict">{correct ? 'Correct!' : `Not quite. It was the ${car.answer}.`}</p>
              <p className="muted guess-next">One more car today.</p>
              <button type="button" className="btn btn-block" onClick={nextCar}>
                Next car →
              </button>
            </div>
          )}

          {allDone && (
            <div className={`guess-result ${car ? (correct ? 'is-correct' : 'is-wrong') : 'is-done'}`} role="status">
              <p className="guess-verdict">
                {car
                  ? correct
                    ? `Correct! ${score} of ${CARS_A_DAY} today.`
                    : `Not quite. It was the ${car.answer}. ${score} of ${CARS_A_DAY} today.`
                  : `${score} of ${CARS_A_DAY} today.`}
              </p>
              <NextCarsText />
              <a className="btn btn-block" href={shareLink(shareText)} target="_blank" rel="noopener noreferrer">
                Share my result
              </a>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
