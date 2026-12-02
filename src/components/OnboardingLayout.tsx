import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FitStage from './FitStage'
import { Check, Illustration, Logo, Shield } from './Icons'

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
  children: ReactNode
}

export default function OnboardingLayout({ steps, current, onSkip, children }: Props) {
  const nav = useNavigate()
  const total = steps.length
  const pct = Math.min(current, total) / total

  return (
    <FitStage>
      <div className="onb">
        <aside className="onb-panel">
          <Link to="/" className="onb-logo" aria-label="FinDesk home">
            <Logo />
          </Link>
          <h1 className="onb-welcome">Welcome to FinDesk</h1>
          <p className="onb-lead">A few quick steps and your books, banking and compliance are ready.</p>

          <ol className="stepper" aria-label="Setup progress" style={{ ['--fill' as string]: pct }}>
            {steps.map((s, i) => {
              const state = i < current ? 'done' : i === current ? 'current' : 'todo'
              const clickable = state === 'done' && !!s.path
              const justDone = i === current - 1
              const body = (
                <>
                  <span className="step-dot">{state === 'done' ? <Check /> : i + 1}</span>
                  <span className="step-text">
                    <strong>{s.title}</strong>
                    <span>{state === 'current' ? s.subtitle : clickable ? `${s.subtitle} · Edit` : s.subtitle}</span>
                  </span>
                </>
              )
              return (
                <li
                  key={s.title}
                  className={`step step-${state}${justDone ? ' just-done' : ''}${clickable ? ' clickable' : ''}`}
                  aria-current={state === 'current' ? 'step' : undefined}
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

          <div className="onb-mobile-progress" aria-hidden="true">
            {current >= total ? 'All steps done' : `Step ${current + 1} of ${total} · ${steps[current].title}`}
            <div className="bar">
              <span style={{ width: `${(Math.min(current + 1, total) / total) * 100}%` }} />
            </div>
          </div>

          <Illustration />

          <div className="onb-secure">
            <Shield />
            <span>Your data is encrypted. You can change any of this later.</span>
          </div>
        </aside>

        <main className="onb-main">
          {onSkip && (
            <button type="button" className="skip" onClick={onSkip}>
              Skip for now
            </button>
          )}
          <div className="onb-content">{children}</div>
        </main>
      </div>
    </FitStage>
  )
}
