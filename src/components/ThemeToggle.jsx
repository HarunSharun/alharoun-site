import { SunIcon, MoonIcon, ClockIcon } from './Icons.jsx'

const OPTIONS = [
  { id: 'day', label: 'Day', hint: 'Light theme', Icon: SunIcon },
  { id: 'night', label: 'Night', hint: 'Dark theme', Icon: MoonIcon },
  { id: 'auto', label: 'Auto', hint: 'Day 7am–7pm, Night after', Icon: ClockIcon },
]

// Three-way switch. In the nav it shows icons with a tooltip; in the mobile menu it also shows the words.
export default function ThemeToggle({ choice, onChange, showLabels = false, className = '' }) {
  return (
    <div className={`theme-toggle ${showLabels ? 'with-labels' : ''} ${className}`} role="group" aria-label="Colour theme">
      {OPTIONS.map(({ id, label, hint, Icon }) => (
        <button
          key={id}
          type="button"
          className={`theme-opt ${choice === id ? 'is-on' : ''}`}
          aria-pressed={choice === id}
          aria-label={`${label} (${hint})`}
          data-tip={`${label}: ${hint}`}
          onClick={() => onChange(id)}
        >
          <Icon width={16} height={16} />
          {showLabels && <span>{label}</span>}
        </button>
      ))}
    </div>
  )
}
