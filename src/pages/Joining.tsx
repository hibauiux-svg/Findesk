import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import FitStage from '../components/FitStage'
import { Check, Logo } from '../components/Icons'
import { useStore } from '../store'

/* Loading screen for people who join through an invite link (accountants etc.).
   Different from the manager's "Preparing your workspace": nothing is created, they are being added to an existing one. */
const initials = (s: string) =>
  s
    .replace(/\b(pvt|ltd|llp|private|limited)\b\.?/gi, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

export default function Joining() {
  const nav = useNavigate()
  const loc = useLocation()
  const { state } = useStore()
  const info = (loc.state ?? {}) as { org?: string; inviter?: string; role?: string; name?: string }
  const org = info.org || state.org?.name || 'your team'
  const orgShort = org.replace(/\s+(pvt\.?\s*)?(ltd\.?|limited|llp)$/i, '').trim()
  const role = info.role || state.role || 'Accountant'
  const name = info.name || state.user?.name || 'You'
  const inviter = info.inviter || 'your manager'

  const tasks = [
    `Invitation from ${inviter} verified`,
    `Adding you to ${orgShort} as ${role}`,
    'Loading your clients, tasks and deadlines',
  ]
  const [done, setDone] = useState(0)

  useEffect(() => {
    if (done < tasks.length) {
      const t = setTimeout(() => setDone((d) => d + 1), done === 0 ? 700 : 1000)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => nav('/dashboard', { replace: true, state: { welcome: true } }), 900)
    return () => clearTimeout(t)
  }, [done, nav, tasks.length])

  const complete = done >= tasks.length

  return (
    <FitStage>
      <div className="joining">
        <div className="preparing-logo">
          <Logo />
        </div>
        <div className="joining-body" role="status" aria-live="polite">
          <div className={`join-link${complete ? ' complete' : ''}`}>
            <span className="join-avatar you">{initials(name) || 'Y'}</span>
            <span className="join-track" aria-hidden="true">
              <span className="join-pulse" />
            </span>
            <span className="join-avatar org">{initials(org) || 'FD'}</span>
            {complete && (
              <span className="join-done" aria-hidden="true">
                <Check size={22} />
              </span>
            )}
          </div>

          <h1>{complete ? `Welcome to ${orgShort}!` : `Joining ${orgShort}`}</h1>
          <p>{complete ? 'Taking you to your tasks…' : `Setting up your ${role} workspace. This only takes a moment.`}</p>

          <ul className="join-tasks">
            {tasks.map((t, i) => {
              const st = i < done ? 'done' : i === done ? 'active' : 'todo'
              return (
                <li key={t} className={st}>
                  <span className="join-icon">{st === 'done' ? <Check size={14} /> : st === 'active' ? <span className="spinner light" /> : null}</span>
                  {t}
                </li>
              )
            })}
          </ul>

          <div className="join-bar" aria-hidden="true">
            <span style={{ width: `${(done / tasks.length) * 100}%` }} />
          </div>
        </div>
      </div>
    </FitStage>
  )
}
