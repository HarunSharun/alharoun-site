import { useEffect, useState } from 'react'

// Day / Night / Auto theme.
// The visitor's choice is saved in localStorage. The actual colours come from
// <html data-theme="day|night">, which index.css reads. A tiny script in index.html
// sets that attribute before the page paints, so there is no flash of the wrong theme.
// Keep THEME_KEY and the 7am/7pm hours in sync with that script.

export const THEME_KEY = 'alharoun-theme'
const CHOICES = ['day', 'night', 'auto']
const DAY_STARTS = 7 // 7am
const NIGHT_STARTS = 19 // 7pm
const CHECK_EVERY_MS = 5 * 60 * 1000 // Auto mode re-checks the clock every 5 minutes
const BROWSER_BAR = { day: '#f7f5f0', night: '#000000' }

// Turn a choice into the theme to show right now.
export function resolveTheme(choice) {
  if (choice === 'day' || choice === 'night') return choice
  const hour = new Date().getHours()
  return hour >= DAY_STARTS && hour < NIGHT_STARTS ? 'day' : 'night'
}

function readChoice() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    return CHOICES.includes(saved) ? saved : 'auto'
  } catch {
    return 'auto' // storage blocked (private mode etc.): fall back to Auto
  }
}

function saveChoice(choice) {
  try {
    localStorage.setItem(THEME_KEY, choice)
  } catch {
    // Storage blocked: the theme still changes, it just won't be remembered.
  }
}

let fadeTimer
function applyTheme(theme) {
  const root = document.documentElement
  if (root.dataset.theme === theme) return // already showing it: nothing to do (no fade on first load)
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (!reduceMotion) {
    root.classList.add('theme-fade')
    clearTimeout(fadeTimer)
    fadeTimer = setTimeout(() => root.classList.remove('theme-fade'), 600)
  }
  root.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BROWSER_BAR[theme])
}

export function useTheme() {
  const [choice, setChoice] = useState(readChoice)

  useEffect(() => {
    const update = () => applyTheme(resolveTheme(choice))
    update()
    if (choice !== 'auto') return
    // Auto: follow the clock if the page is left open, and re-check when the tab comes back.
    const timer = setInterval(update, CHECK_EVERY_MS)
    const onVisible = () => document.visibilityState === 'visible' && update()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [choice])

  const changeChoice = (next) => {
    saveChoice(next)
    setChoice(next)
  }

  return [choice, changeChoice]
}
