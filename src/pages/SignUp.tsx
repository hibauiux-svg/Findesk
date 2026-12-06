import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import OnboardingLayout, { ADMIN_STEPS } from '../components/OnboardingLayout'
import { Field, PasswordInput, TextInput } from '../components/Field'
import Button from '../components/Button'
import { GoogleG } from '../components/Icons'
import { isEmail, isStrongPassword, useStore } from '../store'
import { supabaseConfigured } from '../lib/supabase'
import { friendlyError, signInWithGoogle, signUp } from '../lib/api'

export default function SignUp() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const editing = !!(useLocation().state as { edit?: boolean } | null)?.edit
  const [name, setName] = useState(editing ? state.user?.name ?? '' : '')
  const [email, setEmail] = useState(editing ? state.user?.email ?? '' : '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<'' | 'form' | 'google'>('')
  const [formError, setFormError] = useState('')
  const [sentTo, setSentTo] = useState('')

  const clear = (k: string) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Enter your full name.'
    if (!isEmail(email)) errs.email = 'Enter a valid work email, like name@company.com.'
    if (!isStrongPassword(password)) errs.password = 'Use 8+ characters with a number and a symbol.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy('form')
    setFormError('')
    const user = { name: name.trim(), email: email.trim() }
    if (supabaseConfigured && !editing) {
      try {
        const { needsConfirmation } = await signUp(user.name, user.email, password, `${window.location.origin}/onboarding/role`)
        update({ user, role: null, org: null, orgId: undefined, invites: [] })
        if (needsConfirmation) {
          setBusy('')
          setSentTo(user.email)
          return
        }
        nav('/onboarding/role')
      } catch (err) {
        setBusy('')
        setFormError(friendlyError(err))
      }
      return
    }
    update(editing ? { user } : { user, role: null, org: null, invites: [] })
    setTimeout(() => nav('/onboarding/role'), 700)
  }

  async function google() {
    setBusy('google')
    if (supabaseConfigured) {
      try {
        await signInWithGoogle(`${window.location.origin}/onboarding/role`) // leaves the page for Google
      } catch (err) {
        setBusy('')
        setFormError(friendlyError(err))
      }
      return
    }
    update({ user: { name: name.trim() || 'Google user', email: isEmail(email) ? email.trim() : 'you@company.com' }, role: null, org: null, invites: [] })
    setTimeout(() => nav('/onboarding/role'), 800)
  }

  if (sentTo) {
    return (
      <OnboardingLayout steps={ADMIN_STEPS} current={0}>
        <h2 className="title">Check your email</h2>
        <p className="subtitle">
          We sent a confirmation link to <strong>{sentTo}</strong>. Click it to continue setting up FinDesk — you’ll come straight back to the next step.
        </p>
        <p className="fine">Didn’t get it? Check spam, or wait a minute before trying again.</p>
        <div className="actions start">
          <Button type="button" className="btn-outline" onClick={() => setSentTo('')}>
            Use a different email
          </Button>
          <Link to="/signin" className="btn btn-primary">
            I’ve confirmed — sign in
          </Link>
        </div>
      </OnboardingLayout>
    )
  }

  return (
    <OnboardingLayout steps={ADMIN_STEPS} current={0}>
      <h2 className="title">Create your account</h2>
      <p className="subtitle">Start with your work email. It takes less than a minute.</p>
      <Link to="/join" className="team-banner">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 11v5M12 7.5v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span>
          Joining a team? <strong>Open the invite link from your email instead.</strong>
        </span>
      </Link>
      <form onSubmit={submit} noValidate className="form">
        <Field label="Full name" error={errors.name}>
          {(id, d) => (
            <TextInput
              id={id}
              aria-describedby={d}
              invalid={!!errors.name}
              valid={name.trim().length >= 2}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                clear('name')
              }}
              placeholder="Full name"
              autoComplete="name"
              autoFocus
            />
          )}
        </Field>
        <Field label="Email address" error={errors.email}>
          {(id, d) => (
            <TextInput
              id={id}
              aria-describedby={d}
              invalid={!!errors.email}
              valid={isEmail(email)}
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                clear('email')
              }}
              placeholder="Email address"
              autoComplete="email"
            />
          )}
        </Field>
        <Field label="Password" error={errors.password} hint={isStrongPassword(password) ? '✓ Strong password' : 'Use 8+ characters with a number and a symbol.'}>
          {(id, d) => (
            <PasswordInput
              id={id}
              aria-describedby={d}
              invalid={!!errors.password}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                clear('password')
              }}
              placeholder="Password"
              autoComplete="new-password"
            />
          )}
        </Field>
        {formError && (
          <p className="msg msg-error form-error" role="alert">
            {formError}
          </p>
        )}
        <Button type="submit" className="btn-primary btn-block mt-lg" loading={busy === 'form'} disabled={!!busy}>
          {busy === 'form' ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <p className="fine center">
        By continuing you agree to FinDesk's <a href="#terms">Terms and Privacy Policy</a>
      </p>
      <div className="divider">
        <span>or</span>
      </div>
      <Button type="button" className="btn-outline btn-block btn-google" onClick={google} loading={busy === 'google'} disabled={!!busy}>
        {busy !== 'google' && <GoogleG />} {busy === 'google' ? 'Connecting to Google…' : 'Continue with Google'}
      </Button>
      <p className="center muted mt-lg">
        Already have an account? <Link to="/signin" className="link-strong">Sign in</Link>
      </p>
    </OnboardingLayout>
  )
}
