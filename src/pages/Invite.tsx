import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import OnboardingLayout, { INVITE_STEPS } from '../components/OnboardingLayout'
import { Field, PasswordInput } from '../components/Field'
import Button from '../components/Button'
import PasswordRules from '../components/PasswordRules'
import { Lock } from '../components/Icons'
import { DEMO_INVITE, decodeInvite, isEmail, isStrongPassword, useStore } from '../store'

const initials = (s: string) =>
  s
    .replace(/\b(pvt|ltd|llp|private|limited)\b\.?/gi, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

export default function Invite() {
  const { token = '' } = useParams()
  const nav = useNavigate()
  const { update } = useStore()
  const invite = token === 'demo' ? DEMO_INVITE : decodeInvite(token)

  const [name, setName] = useState(invite?.name ?? '')
  const [editingName, setEditingName] = useState(!invite?.name)
  const [email, setEmail] = useState(invite?.email ?? '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  if (!invite) {
    return (
      <OnboardingLayout steps={INVITE_STEPS} current={0}>
        <h2 className="title">This invite link isn’t valid</h2>
        <p className="subtitle">It may be incomplete or expired. Ask the person who invited you to send a new link.</p>
        <div className="actions start">
          <Link to="/signin" className="btn btn-primary">
            Go to sign in
          </Link>
        </div>
      </OnboardingLayout>
    )
  }

  const lockedEmail = !!invite.email
  const orgShort = invite.org.replace(/\s+(pvt\.?\s*)?(ltd\.?|limited|llp)$/i, '').trim()

  function join(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Enter your name.'
    if (!isEmail(email)) errs.email = 'Enter a valid email address.'
    if (!isStrongPassword(password)) errs.password = 'Use 8+ characters with a number and a symbol.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    update({
      user: { name: name.trim(), email: email.trim() },
      role: invite!.role as never,
      org: {
        name: invite!.org,
        type: '',
        industry: '',
        country: 'India',
        state: '',
        currency: 'INR Indian Rupee',
        financialYear: 'April 26 - March 27',
        gstRegistered: true,
        gstin: '',
      },
      invites: [],
    })
    setBusy(true)
    setTimeout(() => nav('/joining', { state: { org: invite!.org, inviter: invite!.inviter, role: invite!.role, name: name.trim() } }), 700)
  }

  return (
    <OnboardingLayout steps={INVITE_STEPS} current={1}>
      <h2 className="title">You've been invited to {orgShort}</h2>
      <p className="subtitle">
        {invite.inviter} added you to the team. Review the details and join.
      </p>

      <div className="org-card">
        <span className="verified-badge">Link verified</span>
        <span className="avatar">{initials(invite.org) || 'FD'}</span>
        <div>
          <strong>{invite.org}</strong>
          <span>
            Invited by {invite.inviter} · {invite.inviterRole}
          </span>
        </div>
      </div>

      <form onSubmit={join} noValidate>
        <p className="section-label">YOUR DETAILS</p>
        <dl className="details">
          <div className="details-row">
            <dt>Name</dt>
            <dd>
              {editingName ? (
                <input
                  className={`input input-sm${errors.name ? ' invalid' : ''}`}
                  aria-label="Your name"
                  value={name}
                  autoFocus={!!invite.name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => name.trim() && setEditingName(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      if (name.trim()) setEditingName(false)
                    }
                  }}
                  placeholder="Your full name"
                />
              ) : (
                <strong>{name}</strong>
              )}
            </dd>
            <span className="details-meta">
              {!editingName && (
                <button type="button" className="link-underline" onClick={() => setEditingName(true)}>
                  Edit
                </button>
              )}
            </span>
          </div>
          <div className="details-row">
            <dt>Email</dt>
            <dd>
              {lockedEmail ? (
                <strong>{email}</strong>
              ) : (
                <input className={`input input-sm${errors.email ? ' invalid' : ''}`} aria-label="Your email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
              )}
            </dd>
            <span className="details-meta">
              {lockedEmail && (
                <>
                  From invite <Lock />
                </>
              )}
            </span>
          </div>
          <div className="details-row">
            <dt>Role</dt>
            <dd>
              <span className="chip">{invite.role}</span>
            </dd>
            <span className="details-meta">
              Set by {invite.inviter} <Lock />
            </span>
          </div>
        </dl>
        {(errors.name || errors.email) && (
          <p className="msg msg-error" role="alert">
            {errors.name || errors.email}
          </p>
        )}

        <div className="mt-lg">
          <Field label="Create Password" error={errors.password}>
            {(id, d) => (
              <PasswordInput
                id={id}
                aria-describedby={d}
                invalid={!!errors.password}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setErrors((er) => ({ ...er, password: '' }))
                }}
                autoComplete="new-password"
                placeholder="Create a password"
                autoFocus
              />
            )}
          </Field>
          <PasswordRules value={password} />
        </div>

        <div className="actions">
          <Link to="/signin" className="btn btn-outline">
            Cancel
          </Link>
          <Button type="submit" className="btn-primary" loading={busy}>
            {busy ? 'Joining…' : `Join ${orgShort}`}
          </Button>
        </div>
      </form>
    </OnboardingLayout>
  )
}
