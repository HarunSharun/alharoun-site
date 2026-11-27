import { useState } from 'react'
import questions from '../data/questions.json'
import { shareLink } from '../config.js'
import GuessViewer from '../components/GuessViewer.jsx'

// Set to 0, 1, 2... to force one question while testing. Set back to null when done.
const TEST_INDEX = null

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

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
  const day = Math.floor(Date.now() / 86400000)
  const q = TEST_INDEX !== null ? questions[TEST_INDEX] : questions[day % questions.length]
  const [picked, setPicked] = useState(null)
  const [streak, setStreak] = useState(readStreak())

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
            <GuessViewer url={q.model} />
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
