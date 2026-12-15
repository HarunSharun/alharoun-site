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

// Start downloading today's car file as soon as the page opens, alongside the viewer's code, instead
// of after it. The viewer's loader then gets the file from this download.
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

// Set to 0, 1, 2... to force one question while testing. Set back to null when done.
const TEST_INDEX = null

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

// "Next car in 5h 12m": the game shows one car a day (it changes at midnight UTC).
const DAY_MS = 86400000
function timeToNextCar() {
  const left = DAY_MS - (Date.now() % DAY_MS)
  const h = Math.floor(left / 3600000)
  const m = Math.max(1, Math.ceil((left % 3600000) / 60000))
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}
function NextCar() {
  const [left, setLeft] = useState(timeToNextCar)
  useEffect(() => {
    const t = setInterval(() => setLeft(timeToNextCar()), 30000)
    return () => clearInterval(t)
  }, [])
  return (
    <button type="button" className="btn btn-ghost guess-next-btn" disabled aria-label={`Next car in ${left}`}>
      Next · {left}
    </button>
  )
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

export default function Guess() {
  const isPhone = useIsPhone()
  const [topRef, topHeight] = useHeight()
  const [bottomRef, bottomHeight] = useHeight()
  const day = Math.floor(Date.now() / 86400000)
  const q = TEST_INDEX !== null ? questions[TEST_INDEX] : questions[day % questions.length]
  // Tomorrow's car: its file is fetched in the background once today's car is showing.
  const nextModel = questions[(day + 1) % questions.length].model
  const [picked, setPicked] = useState(null)
  const [streak, setStreak] = useState(readStreak())
  usePreloadModel(q.model)

  function choose(option) {
    if (picked) return
    setPicked(option)
    const next = option === q.answer ? streak + 1 : 0
    setStreak(next)
    saveStreak(next)
  }

  const correct = picked === q.answer
  const shareText = `I got today's Guess the Mercedes ${correct ? 'right' : 'wrong'}! Streak: ${streak}. Play here: ${window.location.origin}/guess`

  // Look of each answer once one is picked: the right answer is marked, and so is a wrong pick.
  const stateOf = (option) => {
    if (!picked) return ''
    if (option === q.answer) return 'is-correct'
    if (option === picked) return 'is-wrong'
    return 'is-out'
  }

  // Phones: the car fills the screen; the question bar floats at the top and the answers (then the
  // result) float at the bottom, over the car. Only sideways drags on the car between them turn it.
  if (isPhone) {
    return (
      <main className="page guess is-phone">
        <h1 className="sr-only">Guess the Mercedes</h1>
        <div className="guess-frame">
          {q.model ? (
            <Suspense fallback={<ViewerPlaceholder poster={posterFor(q.model)} />}>
              <GuessViewer
                url={q.model}
                prefetch={nextModel}
                poster={posterFor(q.model)}
                phone
                insetTop={topHeight ? topHeight + 12 : 0}
                insetBottom={bottomHeight}
              />
            </Suspense>
          ) : (
            <img className="guess-image" src={q.image} alt="Which Mercedes is this?" />
          )}

          <div className="guess-topbar" ref={topRef}>
            <h2 className="guess-topbar-q" id="guess-question">
              Which Mercedes is this?
            </h2>
            <span className="guess-topbar-streak" aria-live="polite">
              <span className="guess-topbar-label">Streak</span> {streak}
            </span>
          </div>

          <section className="guess-overlay" ref={bottomRef} aria-labelledby="guess-question">
            {!picked ? (
              <div className="guess-answers">
                {q.options.map((option, i) => (
                  <button key={option} type="button" className="guess-answer" onClick={() => choose(option)}>
                    <span className="guess-letter" aria-hidden="true">{LETTERS[i]}</span>
                    <span className="guess-option">{option}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className={`guess-result ${correct ? 'is-correct' : 'is-wrong'}`} role="status">
                <p className="guess-verdict">{correct ? 'Correct!' : 'Not quite.'}</p>
                <p className="guess-car-name">
                  {correct ? "It's the " : "It was the "}
                  <strong>{q.answer}</strong>.
                </p>
                <div className="guess-result-actions">
                  <a className="btn" href={shareLink(shareText)} target="_blank" rel="noopener noreferrer">
                    Share
                  </a>
                  <NextCar />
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
          <p className="lead">A new car every day. Turn it around, look closely, then pick the model.</p>
        </div>
        <div className="guess-streak" aria-live="polite">
          <span className="caption">Streak</span>
          <span className="guess-streak-num">{streak}</span>
        </div>
      </header>

      <div className="guess-layout">
        <div className="guess-stage">
          {q.model ? (
            <Suspense fallback={<ViewerPlaceholder poster={posterFor(q.model)} />}>
              <GuessViewer url={q.model} prefetch={nextModel} poster={posterFor(q.model)} />
            </Suspense>
          ) : (
            <img className="guess-image" src={q.image} alt="Which Mercedes is this?" />
          )}
          <p className="guess-hint caption">Drag to turn</p>
        </div>

        <section className="guess-panel" aria-labelledby="guess-question">
          <h2 id="guess-question" className="guess-question">Which Mercedes is this?</h2>

          <div className="guess-answers">
            {q.options.map((option, i) => (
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

          {picked && (
            <div className={`guess-result ${correct ? 'is-correct' : 'is-wrong'}`} role="status">
              <p className="guess-verdict">{correct ? 'Correct!' : `Not quite. It was the ${q.answer}.`}</p>
              <p className="muted guess-next">Come back tomorrow for a new car.</p>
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
