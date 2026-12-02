import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Check, Illustration, Logo, Shield } from './Icons'

export interface Step {
  title: string
  subtitle: string
}

export const ADMIN_STEPS: Step[] = [
  { title: 'Account', subtitle: 'Create your account' },
  { title: 'Role', subtitle: 'Tell us how you work' },
  { title: 'Organization', subtitle: 'Business Details' },
  { title: 'Team', subtitle: 'Invite Team members' },
]

export const INVITE_STEPS: Step[] = [
  { title: 'Invitation', subtitle: 'Link verified' },
  { title: 'Join', subtitle: 'Set password and join' },
]

interface Props {
  steps: Step[]
  current: number // 0-based
  onSkip?: () => void
  children: ReactNode
}

export default function OnboardingLayout({ steps, current, onSkip, children }: Props) {
  return (
    <div className="onb">
      <aside className="onb-panel">
        <Link to="/" className="onb-logo" aria-label="FinDesk home">
          <Logo />
        </Link>
        <h1 className="onb-welcome">Welcome to FinDesk</h1>
        <p className="onb-lead">A few quick steps and your books, banking and compliance are ready.</p>

        <ol className="stepper" aria-label="Setup progress">
          {steps.map((s, i) => {
            const state = i < current ? 'done' : i === current ? 'current' : 'todo'
            return (
              <li key={s.title} className={`step step-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
                <span className="step-dot">{state === 'done' ? <Check /> : i + 1}</span>
                <span className="step-text">
                  <strong>{s.title}</strong>
                  <span>{s.subtitle}</span>
                </span>
              </li>
            )
          })}
        </ol>

        <div className="onb-mobile-progress" aria-hidden="true">
          {current >= steps.length ? 'All steps done' : `Step ${current + 1} of ${steps.length} · ${steps[current].title}`}
          <div className="bar">
            <span style={{ width: `${(Math.min(current + 1, steps.length) / steps.length) * 100}%` }} />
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
  )
}
