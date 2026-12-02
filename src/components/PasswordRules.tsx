import { Check } from './Icons'

export const passwordChecks = (v: string) => [
  { label: '8+ characters', ok: v.length >= 8 },
  { label: 'A number', ok: /\d/.test(v) },
  { label: 'A symbol', ok: /[^A-Za-z0-9]/.test(v) },
]

export default function PasswordRules({ value }: { value: string }) {
  const checks = passwordChecks(value)
  const score = checks.filter((c) => c.ok).length
  const label = value ? ['Weak', 'Weak', 'Almost there', 'Strong'][score] : ''
  return (
    <div className="pw-rules" aria-live="polite">
      <div className={`pw-meter s${value ? score : 0}`} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <ul>
        {checks.map((c) => (
          <li key={c.label} className={c.ok ? 'ok' : ''}>
            <span className="pw-dot">{c.ok && <Check size={11} />}</span>
            {c.label}
          </li>
        ))}
        {label && <li className={`pw-label s${score}`}>{label}</li>}
      </ul>
    </div>
  )
}
