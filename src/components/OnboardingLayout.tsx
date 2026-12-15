import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FitStage from './FitStage'
import { Logo } from './Icons'
import OnbPanel, { type Scene } from './OnbPanel'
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
  /** Kept for older callers; the panel now picks its own scene. */
  visual?: ReactNode
  /** Number of valid invites typed on the team step. */
  invited?: number
  /** Role to highlight in the role scene (hover or selection). */
  role?: string | null
  /** Narrower panel, wider form (organization step). */
  wide?: boolean
  children: ReactNode
}

export default function OnboardingLayout({ steps, current, onSkip, wide, invited, role, children }: Props) {
  const nav = useNavigate()
  const { state } = useStore()
  const total = steps.length
  const isInvite = steps === INVITE_STEPS
  const scene: Scene = isInvite ? 'join' : current <= 1 ? 'role' : current === 2 ? 'org' : 'team'

  return (
    <FitStage minH={930}>
      <div className="auth onb">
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

          <OnbPanel
            scene={scene}
            role={role !== undefined ? role : state.role}
            invited={invited ?? state.invites.length}
            current={isInvite ? current : Math.max(0, current - 1)}
            steps={(isInvite ? steps : steps.slice(1)).map((st) => ({
              title: st.title,
              subtitle: st.subtitle,
              onClick: st.path ? () => nav(st.path!, { state: { edit: true } }) : undefined,
            }))}
          />
        </div>
      </div>
    </FitStage>
  )
}
