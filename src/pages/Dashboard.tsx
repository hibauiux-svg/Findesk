import { useNavigate } from 'react-router-dom'
import { Logo } from '../components/Icons'
import { useStore } from '../store'

const NAV = ['Overview', 'Agent', 'Accounting', 'Banking', 'Documents', 'Tax & Compliance', 'Reports', 'Review', 'Settings', 'Support']
const ADMIN_ROLES = ['Business Owner', 'Finance Manager', 'CAs and auditors', 'CA']

export default function Dashboard() {
  const nav = useNavigate()
  const { state, reset } = useStore()
  const name = state.user?.name?.split(' ')[0] || 'there'
  const role = state.role || 'Finance Manager'
  const isAdmin = ADMIN_ROLES.includes(role)

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <Logo light={false} />
        </div>
        <nav aria-label="Main">
          {NAV.map((n, i) => (
            <a key={n} href="#" className={i === 0 ? 'active' : ''} onClick={(e) => e.preventDefault()}>
              {n}
            </a>
          ))}
        </nav>
      </aside>
      <main className="shell-main">
        <header className="shell-top">
          <div>
            <p className="muted small">{state.org?.name || 'Your organization'}</p>
            <h1 className="title">Welcome, {name}</h1>
          </div>
          <span className="chip">{role}</span>
        </header>
        <section className="placeholder">
          <h2>{isAdmin ? 'Overview dashboard' : 'My tasks'}</h2>
          <p>
            Onboarding is complete. {isAdmin ? `You invited ${state.invites.length} ${state.invites.length === 1 ? 'person' : 'people'}.` : 'Your team lead can now assign clients to you.'} The{' '}
            {isAdmin ? 'dashboard' : 'accountant home'} screens are the next build step.
          </p>
          <div className="actions start">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                reset()
                nav('/signup')
              }}
            >
              Restart onboarding demo
            </button>
            <button type="button" className="btn btn-outline" onClick={() => nav('/invite/demo')}>
              Try accountant invite
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}
