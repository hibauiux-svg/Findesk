import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import AccountantDashboard from '../dashboard/AccountantDashboard'
import ManagerDashboard from '../dashboard/ManagerDashboard'
import { Ic } from '../dashboard/icons'
import { useStore } from '../store'
import '../dashboard/dashboard.css'

/* Owners, finance managers and CAs see the financial overview; everyone who joined
   through an invite (accountant, team head, auditor) sees their own work first. */
const OVERVIEW_ROLES = ['Business Owner', 'Finance Manager', 'CAs and auditors', 'CA']

export default function Dashboard() {
  const { state } = useStore()
  const loc = useLocation()
  const nav = useNavigate()
  const [welcome, setWelcome] = useState(!!(loc.state as { welcome?: boolean } | null)?.welcome)
  const role = state.role || 'Finance Manager'
  const isOverview = OVERVIEW_ROLES.includes(role)
  const first = state.user?.name?.split(' ')[0] || 'there'
  const org = state.org?.name || 'your organization'
  const invited = state.invites.length

  const close = () => {
    setWelcome(false)
    nav('/dashboard', { replace: true, state: null })
  }

  const steps = isOverview
    ? [
        { done: true, label: `${org} created`, sub: state.org?.gstin ? `GSTIN ${state.org.gstin}` : 'Organization profile saved' },
        { done: invited > 0, label: invited ? `${invited} ${invited === 1 ? 'person' : 'people'} invited` : 'Invite your team', sub: invited ? 'They’ll appear here once they join' : 'Accountants and team heads work faster together' },
        { done: false, label: 'Connect a bank account', sub: 'Unlocks auto-matching and real cash flow' },
        { done: false, label: 'Import from Tally or Excel', sub: 'Replace the sample numbers with your books' },
      ]
    : [
        { done: true, label: `Joined ${org} as ${role}`, sub: 'Your access is set by your manager' },
        { done: false, label: 'Check your 5 assigned clients', sub: 'See what each client still owes you' },
        { done: false, label: 'Send your first document request', sub: 'Reminders and follow-ups are logged automatically' },
      ]

  return (
    <>
      {isOverview ? <ManagerDashboard /> : <AccountantDashboard />}
      {welcome && (
        <div className="welcome-wrap" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
          <div className="welcome">
            <span className="welcome-badge">
              <Ic.sparkle />
            </span>
            <h2 id="welcome-title">{isOverview ? `Welcome, ${first}! Your workspace is ready.` : `Welcome to ${org}, ${first}!`}</h2>
            <p>{isOverview ? 'You’re looking at sample numbers so you can explore. Finish these to see your real books.' : 'Here’s how to get started. Everything you need for today is on your “My work” page.'}</p>
            <ul>
              {steps.map((s) => (
                <li key={s.label} className={s.done ? 'done' : ''}>
                  <span className="w-check">{s.done && <Ic.check />}</span>
                  <div>
                    <strong>{s.label}</strong>
                    <span>{s.sub}</span>
                  </div>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-primary btn-block" onClick={close} autoFocus>
              {isOverview ? 'Explore dashboard' : 'Go to my work'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
