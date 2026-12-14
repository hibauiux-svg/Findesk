import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import FitStage from './FitStage'
import { Logo } from './Icons'
import '../loading.css'

/* Loading screen shown after onboarding (and after joining a team).
   Bars bounce while work is in progress and settle into a rising chart at the end.
   The chips recap what the person set up during onboarding and pop in one by one. */

export interface LoadChip {
  label: string
  value: string
  icon: ReactNode
  /** Optional extra lines under the value, e.g. the members that were invited. */
  detail?: string[]
}

interface Props {
  title: string
  subtitle: string
  stages: string[] // 4 stages
  chips: LoadChip[] // 3 chips, shown after stages 1, 2 and 3
  ariaLabel: string
}

const DONE_H = [60, 92, 124, 155, 196]

export const OrgIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 21V9l8-5 8 5v12M3 21h18M9 21v-6h6v6M9 11h6" />
  </svg>
)
export const RoleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2" />
  </svg>
)
export const TeamIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c0-3 2.9-5.5 6.5-5.5s6.5 2.5 6.5 5.5M16 4.5a3.5 3.5 0 010 6.5M18 14.8c2 .7 3.5 2.6 3.5 5.2" />
  </svg>
)

export default function LoadingStage({ title, subtitle, stages, chips, ariaLabel }: Props) {
  const nav = useNavigate()
  const [pct, setPct] = useState(0)

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const t = setInterval(() => setPct((p) => Math.min(100, p + (reduce ? 25 : 1))), reduce ? 500 : 45)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (pct >= 100) {
      const t = setTimeout(() => nav('/dashboard', { replace: true, state: { welcome: true } }), 1900)
      return () => clearTimeout(t)
    }
  }, [pct, nav])

  const done = pct >= 100
  const step = Math.min(stages.length, Math.floor(pct / 25) + 1)

  return (
    <FitStage>
      <div className="ld">
        <div className="ld-glow" aria-hidden="true" />
        <div className="ld-logo">
          <Logo />
        </div>

        <div className={`ld-stage${done ? ' done' : ''}`} aria-hidden="true">
          <div className="ld-platform" />
          <div className="ld-bars">
            {DONE_H.map((h, i) => (
              <span key={i} className={`b${i}`} style={{ ['--h' as string]: `${h}px` }} />
            ))}
          </div>
          <svg className="ld-trend" width="220" height="190" viewBox="0 0 220 190" fill="none">
            <path d="M6 150 L194 14" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" pathLength={1} />
            <path d="M172 8 L196 12 L190 36" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="ld-coin">₹</span>
          {chips.map((c, i) => (
            <div key={c.label} className={`ld-chip c${i}${pct >= (i + 1) * 25 ? ' on' : ''}`}>
              <span className="ld-chip-icon">{c.icon}</span>
              <span className="ld-chip-text">
                <span>{c.label}</span>
                <strong>{c.value}</strong>
                {c.detail && c.detail.length > 0 && (
                  <ul className="ld-chip-list">
                    {c.detail.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                )}
              </span>
            </div>
          ))}
        </div>

        <div className="ld-copy">
          <h1>{title}</h1>
          <p>{subtitle}</p>
          <div className="ld-status" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={ariaLabel}>
            <div className="ld-track">
              <span style={{ width: `${pct}%` }} />
            </div>
            <div className="ld-meta">
              <span aria-live="polite">
                Step {step} of {stages.length} · {done ? 'Done' : stages[step - 1]}
              </span>
              <span className="ld-enc">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <rect x="5" y="11" width="14" height="10" rx="2" />
                  <path d="M8 11V8a4 4 0 018 0v3" />
                </svg>
                Encrypted
              </span>
            </div>
          </div>
        </div>
      </div>
    </FitStage>
  )
}
