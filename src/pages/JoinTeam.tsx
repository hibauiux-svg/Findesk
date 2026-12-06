import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import OnboardingLayout, { INVITE_STEPS } from '../components/OnboardingLayout'
import { Field, TextInput } from '../components/Field'
import Button from '../components/Button'

/* Entry point for team members (accountants, team heads, auditors) who land on the sign-up page.
   Their manager's invite email contains a link like https://…/invite/<token>; pasting the link or
   just the code takes them to the existing joining screen. */
function tokenFrom(input: string): string | null {
  const s = input.trim()
  if (!s) return null
  const fromUrl = s.match(/\/invite\/([^/?#\s]+)/)
  if (fromUrl) return decodeURIComponent(fromUrl[1])
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return s
  if (/^[A-Za-z0-9_-]{20,}$/.test(s)) return s // demo-style link code
  return null
}

export default function JoinTeam() {
  const nav = useNavigate()
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const token = tokenFrom(value)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!token) {
      setError('That doesn’t look like an invite link. Copy the whole link from your invite email.')
      return
    }
    setBusy(true)
    nav(`/invite/${encodeURIComponent(token)}`)
  }

  return (
    <OnboardingLayout steps={INVITE_STEPS} current={0}>
      <h2 className="title">Join your team</h2>
      <p className="subtitle">Your manager invited you by email. Paste the invite link here and we’ll take you to your team’s workspace.</p>
      <form className="form" onSubmit={submit} noValidate>
        <Field label="Invite link" error={error} hint={token ? '✓ Invite link recognised' : 'It looks like findesk-lemon.vercel.app/invite/…'}>
          {(id, d) => (
            <TextInput
              id={id}
              aria-describedby={d}
              invalid={!!error}
              valid={!!token}
              value={value}
              onChange={(e) => {
                setValue(e.target.value)
                setError('')
              }}
              placeholder="Paste your invite link or code"
              autoFocus
            />
          )}
        </Field>
        <Button type="submit" className="btn-primary btn-block mt-lg" loading={busy}>
          {busy ? 'Opening invite…' : 'Continue'}
        </Button>
      </form>
      <div className="join-help">
        <strong>Can’t find the email?</strong>
        <span>Check your spam folder, or ask your manager to send the invite again from FinDesk → Team.</span>
      </div>
      <p className="center muted mt-lg">
        Setting up FinDesk for your company? <Link to="/signup" className="link-strong">Create an account</Link>
      </p>
      <p className="center muted">
        Already joined? <Link to="/signin" className="link-strong">Sign in</Link>
      </p>
    </OnboardingLayout>
  )
}
