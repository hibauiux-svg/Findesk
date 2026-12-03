import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Logo } from '../components/Icons'
import FitStage from '../components/FitStage'

const STAGES = ['Creating your workspace', 'Setting up your ledgers', 'Applying your role and permissions', 'Getting your dashboard ready']

export default function Preparing() {
  const nav = useNavigate()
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

  const step = Math.min(STAGES.length, Math.floor(pct / 25) + 1)
  const r = 76
  const c = 2 * Math.PI * r

  return (
    <FitStage>
    <div className="preparing">
      <div className="preparing-logo">
        <Logo />
      </div>
      <div className="preparing-body" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Preparing your workspace">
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
        <h1>Preparing your workspace</h1>
        <p>Your data is encrypted while we set up your books.</p>
        <span className="pill">
          Step {step} of {STAGES.length} · {pct >= 100 ? 'All set' : STAGES[step - 1]}
        </span>
      </div>
    </div>
    </FitStage>
  )
}
