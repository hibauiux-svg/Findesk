import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import OnboardingLayout, { ADMIN_STEPS } from '../components/OnboardingLayout'
import { Briefcase, Check, DocRupee, Wallet } from '../components/Icons'
import { useStore, type Role as RoleT } from '../store'

const ROLES: { id: RoleT; desc: string; icon: ReactNode }[] = [
  { id: 'Business Owner', desc: 'See the big picture: cash, sales and compliance', icon: <Briefcase /> },
  { id: 'Finance Manager', desc: 'Oversee teams, approvals and reporting', icon: <Wallet /> },
  { id: 'CAs and auditors', desc: 'Review financial records, ensure compliance and provide audit approvals.', icon: <DocRupee /> },
]

export default function Role() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const [role, setRole] = useState<RoleT | null>(state.role)

  return (
    <OnboardingLayout steps={ADMIN_STEPS} current={1} onSkip={() => nav('/onboarding/organization')}>
      <h2 className="title">What’s your role?</h2>
      <p className="subtitle narrow">We’ll tailor your setup, shortcuts and reports to how you work.</p>
      <div className="role-list" role="radiogroup" aria-label="Your role">
        {ROLES.map((r) => {
          const selected = role === r.id
          return (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className={`role-card${selected ? ' selected' : ''}`}
              onClick={() => setRole(r.id)}
            >
              <span className="role-icon">{r.icon}</span>
              <span className="role-text">
                <strong>{r.id}</strong>
                <span>{r.desc}</span>
              </span>
              {selected && (
                <span className="role-check">
                  <Check size={14} />
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!role}
          onClick={() => {
            update({ role })
            nav('/onboarding/organization')
          }}
        >
          Save Role
        </button>
      </div>
    </OnboardingLayout>
  )
}
