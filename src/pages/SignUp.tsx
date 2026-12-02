import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import OnboardingLayout, { ADMIN_STEPS } from '../components/OnboardingLayout'
import { Field, PasswordInput, TextInput } from '../components/Field'
import Button from '../components/Button'
import PasswordRules from '../components/PasswordRules'
import { GoogleG } from '../components/Icons'
import { isEmail, isStrongPassword, useStore } from '../store'

export default function SignUp() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const [name, setName] = useState(state.user?.name ?? '')
  const [email, setEmail] = useState(state.user?.email ?? '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<'' | 'form' | 'google'>('')

  const clear = (k: string) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e))

  function submit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Enter your full name.'
    if (!isEmail(email)) errs.email = 'Enter a valid work email, like name@company.com.'
    if (!isStrongPassword(password)) errs.password = 'Use 8+ characters with a number and a symbol.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy('form')
    update({ user: { name: name.trim(), email: email.trim() } })
    setTimeout(() => nav('/onboarding/role'), 700)
  }

  function google() {
    setBusy('google')
    update({ user: { name: name.trim() || 'Google user', email: isEmail(email) ? email.trim() : 'you@company.com' } })
    setTimeout(() => nav('/onboarding/role'), 800)
  }

  return (
    <OnboardingLayout steps={ADMIN_STEPS} current={0}>
      <h2 className="title">Create your account</h2>
      <p className="subtitle">Start with your work email. It takes less than a minute.</p>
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
              placeholder="Enter your full name"
              autoComplete="name"
              autoFocus
            />
          )}
        </Field>
        <Field label="Mail id" error={errors.email}>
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
              placeholder="Enter your work email"
              autoComplete="email"
            />
          )}
        </Field>
        <Field label="Password" error={errors.password}>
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
              placeholder="Create a password"
              autoComplete="new-password"
            />
          )}
        </Field>
        <PasswordRules value={password} />
        <Button type="submit" className="btn-primary btn-block mt-md" loading={busy === 'form'} disabled={!!busy}>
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
      <p className="center muted mt-md">
        Already have an account? <Link to="/signin" className="link-strong">Sign in</Link>
      </p>
    </OnboardingLayout>
  )
}
