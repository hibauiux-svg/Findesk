import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import OnboardingLayout, { ADMIN_STEPS } from '../components/OnboardingLayout'
import { RoleVisual } from '../components/OnbVisual'
import Button from '../components/Button'
import { Briefcase, Check, DocRupee, Wallet } from '../components/Icons'
import { useStore, type Role as RoleT } from '../store'
import { supabaseConfigured } from '../lib/supabase'
import { friendlyError, saveRole } from '../lib/api'

const ROLES: { id: RoleT; desc: string; icon: ReactNode }[] = [
  { id: 'Business Owner', desc: 'See the big picture: cash, sales and compliance', icon: <Briefcase /> },
  { id: 'Finance Manager', desc: 'Oversee teams, approvals and reporting', icon: <Wallet /> },
  { id: 'CAs and auditors', desc: 'Review financial records, ensure compliance and provide audit approvals.', icon: <DocRupee /> },
]

export default function Role() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const [role, setRole] = useState<RoleT | null>(state.role && ROLES.some((r) => r.id === state.role) ? state.role : null)
  const [busy, setBusy] = useState(false)
  const [hover, setHover] = useState<RoleT | null>(null)
  const [error, setError] = useState('')
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function onKey(e: KeyboardEvent) {
    if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return
    e.preventDefault()
    const i = Math.max(0, ROLES.findIndex((r) => r.id === role))
    const next = (i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : ROLES.length - 1)) % ROLES.length
    setRole(ROLES[next].id)
    refs.current[next]?.focus()
  }

  async function save() {
    if (!role) return
    setBusy(true)
    setError('')
    if (supabaseConfigured) {
      try {
        await saveRole(role)
      } catch (err) {
        setBusy(false)
        setError(friendlyError(err))
        return
      }
    }
    update({ role })
    if (supabaseConfigured) nav('/onboarding/organization')
    else setTimeout(() => nav('/onboarding/organization'), 600)
  }

  return (
    <OnboardingLayout steps={ADMIN_STEPS} current={1} onSkip={() => nav('/onboarding/organization')} visual={<RoleVisual role={hover ?? role} />}>
      <h2 className="title">What’s your role?</h2>
      <p className="subtitle narrow">We’ll tailor your setup, shortcuts and reports to how you work.</p>
      <div className="role-list" role="radiogroup" aria-label="Your role" onKeyDown={onKey}>
        {ROLES.map((r, i) => {
          const selected = role === r.id
          return (
            <button
              key={r.id}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected || (!role && i === 0) ? 0 : -1}
              className={`role-card${selected ? ' selected' : ''}`}
              style={{ animationDelay: `${80 + i * 70}ms` }}
              onClick={() => setRole(r.id)}
              onMouseEnter={() => setHover(r.id)}
              onMouseLeave={() => setHover(null)}
              onDoubleClick={save}
            >
              <span className="role-icon">{r.icon}</span>
              <span className="role-text">
                <strong>{r.id}</strong>
                <span>{r.desc}</span>
              </span>
              <span className={`role-check${selected ? ' on' : ''}`} aria-hidden="true">
                {selected && <Check size={13} />}
              </span>
            </button>
          )
        })}
      </div>
      <div className="actions">
        {error && (
          <p className="msg msg-error" role="alert">
            {error}
          </p>
        )}
        <Button type="button" className="btn-primary" disabled={!role} loading={busy} onClick={save}>
          {busy ? 'Saving…' : 'Save Role'}
        </Button>
      </div>
    </OnboardingLayout>
  )
}
