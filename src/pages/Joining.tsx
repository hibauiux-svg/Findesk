import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import FitStage from '../components/FitStage'
import { Logo } from '../components/Icons'
import { useStore } from '../store'

/* Loading screen for people who join through an invite link (accountants etc.).
   Same design as the manager's "Preparing your workspace"; only the text changes. */
export default function Joining() {
  const nav = useNavigate()
  const loc = useLocation()
  const { state } = useStore()
  const info = (loc.state ?? {}) as { org?: string; role?: string }
  const org = info.org || state.org?.name || 'your team'
  const orgShort = org.replace(/\s+(pvt\.?\s*)?(ltd\.?|limited|llp)$/i, '').trim()
  const role = info.role || state.role || 'Accountant'

  const stages = [
    'Verifying your invitation',
    `Adding you to ${orgShort}`,
    `Applying your ${role} permissions`,
    'Loading your clients and tasks',
  ]
  const [pct, setPct] = useState(0)

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const t = setInterval(() => setPct((p) => Math.min(100, p + (reduce ? 25 : 2))), reduce ? 400 : 60)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (pct >= 100) {
      const t = setTimeout(() => nav('/dashboard', { replace: true, state: { welcome: true } }), 450)
      return () => clearTimeout(t)
    }
  }, [pct, nav])

  const step = Math.min(stages.length, Math.floor(pct / 25) + 1)
  const r = 76
  const c = 2 * Math.PI * r

  return (
    <FitStage>
      <div className="preparing">
        <div className="preparing-logo">
          <Logo />
        </div>
        <div className="preparing-body" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Joining ${orgShort}`}>
          <div className="ring">
            <svg viewBox="0 0 170 170" width="170" height="170">
              <circle cx="85" cy="85" r={r} fill="none" stroke="#4B5BD6" strokeWidth="5" />
              <circle
                cx="85"
                cy="85"
                r={r}
                fill="none"
                stroke="#fff"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - pct / 100)}
                transform="rotate(-90 85 85)"
              />
            </svg>
            <span className="ring-inner">{pct}%</span>
          </div>
          <h1>Joining {orgShort}</h1>
          <p>Your account is secure while we set up your {role} workspace.</p>
          <span className="pill">
            Step {step} of {stages.length} · {pct >= 100 ? 'All set' : stages[step - 1]}
          </span>
        </div>
      </div>
    </FitStage>
  )
}
