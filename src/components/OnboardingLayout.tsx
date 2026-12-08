import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FitStage from './FitStage'
import { Check, Logo, Shield } from './Icons'
import { JoinVisual, OrgVisual, RoleVisual, TeamVisual } from './OnbVisual'
import { useStore } from '../store'
import '../auth.css'
import '../onboarding.css'

export interface Step {
  title: string
  subtitle: string
  path?: string
}

export const ADMIN_STEPS: Step[] = [
  { title: 'Account', subtitle: 'Create your account', path: '/signup' },
  { title: 'Role', subtitle: 'Tell us how you work', path: '/onboarding/role' },
  { title: 'Organization', subtitle: 'Business Details', path: '/onboarding/organization' },
  { title: 'Team', subtitle: 'Invite Team members', path: '/onboarding/team' },
]

export const INVITE_STEPS: Step[] = [
  { title: 'Invitation', subtitle: 'Link verified' },
  { title: 'Join', subtitle: 'Set password and join' },
]

interface Props {
  steps: Step[]
  current: number // 0-based; steps.length means all done
  onSkip?: () => void
  /** Scene for the right panel; defaults to the one for the current step. */
  visual?: ReactNode
  /** Narrower panel, wider form (organization step). */
  wide?: boolean
  children: ReactNode
}

export default function OnboardingLayout({ steps, current, onSkip, visual, wide, children }: Props) {
  const nav = useNavigate()
  const { state } = useStore()
  const total = steps.length
  const pct = Math.min(current, total) / total

  const scene =
    visual ??
    (steps === INVITE_STEPS ? (
      <JoinVisual />
    ) : current <= 1 ? (
      <RoleVisual role={state.role ?? null} />
    ) : current === 2 ? (
      <OrgVisual name={state.org?.name} />
    ) : (
      <TeamVisual />
    ))

  return (
    <FitStage>
      <div className="auth onb">
        <div className="auth-blob b1" aria-hidden="true" />
        <div className="auth-blob b2" aria-hidden="true" />
        <div className="auth-blob b3" aria-hidden="true" />
        <div className={`auth-card onb-card${wide ? ' wide' : ''}`}>
          <main className="onb-main">
            <div className="onb-top">
              <Link to="/" className="auth-logo" aria-label="FinDesk home">
                <Logo light={false} />
              </Link>
              {onSkip && (
                <button type="button" className="skip" onClick={onSkip}>
                  Skip for now
                </button>
              )}
            </div>
            <div className="onb-mobile-progress" aria-hidden="true">
              {current >= total ? 'All steps done' : `Step ${current + 1} of ${total} · ${steps[current].title}`}
              <div className="bar">
                <span style={{ width: `${(Math.min(current + 1, total) / total) * 100}%` }} />
              </div>
            </div>
            <div className="onb-content">{children}</div>
          </main>

          <aside className="showcase onb-panel">
            <div className="sc-grid" aria-hidden="true" />
            <div className="sc-glow" aria-hidden="true" />
            <h1 className="onb-welcome">Welcome to FinDesk</h1>
            <p className="onb-lead">A few quick steps and your books, banking and compliance are ready.</p>

            <ol className="stepper" aria-label="Setup progress" style={{ ['--fill' as string]: pct }}>
              {steps.map((s, i) => {
                const st = i < current ? 'done' : i === current ? 'current' : 'todo'
                const clickable = st === 'done' && !!s.path
                const justDone = i === current - 1
                const body = (
                  <>
                    <span className="step-dot">{st === 'done' ? <Check /> : i + 1}</span>
                    <span className="step-text">
                      <strong>{s.title}</strong>
                      <span>{s.subtitle}</span>
                    </span>
                  </>
                )
                return (
                  <li
                    key={s.title}
                    className={`step step-${st}${justDone ? ' just-done' : ''}${clickable ? ' clickable' : ''}`}
                    aria-current={st === 'current' ? 'step' : undefined}
                    style={{ animationDelay: `${i * 70}ms` }}
                  >
                    {clickable ? (
                      <button type="button" className="step-btn" onClick={() => nav(s.path!, { state: { edit: true } })} title={`Go back to ${s.title}`}>
                        {body}
                      </button>
                    ) : (
                      <div className="step-btn">{body}</div>
                    )}
                  </li>
                )
              })}
            </ol>

            <div className="onb-scene">{scene}</div>

            <div className="onb-secure">
              <Shield />
              <span>Your data is encrypted. You can change any of this later.</span>
            </div>
          </aside>
        </div>
      </div>
    </FitStage>
  )
}
