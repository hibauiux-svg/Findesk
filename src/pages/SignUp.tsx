import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import OnboardingLayout, { ADMIN_STEPS } from '../components/OnboardingLayout'
import { Field, PasswordInput, TextInput } from '../components/Field'
import { GoogleG } from '../components/Icons'
import { isEmail, isStrongPassword, useStore } from '../store'

export default function SignUp() {
  const nav = useNavigate()
  const { update } = useStore()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  function submit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Enter your full name.'
    if (!isEmail(email)) errs.email = 'Enter a valid work email, like name@company.com.'
    if (!isStrongPassword(password)) errs.password = 'Use 8+ characters with a number and a symbol.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    update({ user: { name: name.trim(), email: email.trim() } })
    nav('/onboarding/role')
  }

  function google() {
    update({ user: { name: 'Priya Nair', email: 'priya@arctraders.com' } })
    nav('/onboarding/role')
  }

  return (
    <OnboardingLayout steps={ADMIN_STEPS} current={0}>
      <h2 className="title">Create your account</h2>
      <p className="subtitle">Start with your work email. It takes less than a minute.</p>
      <form onSubmit={submit} noValidate className="form">
        <Field label="Full name" error={errors.name}>
          {(id, d) => <TextInput id={id} aria-describedby={d} invalid={!!errors.name} value={name} onChange={(e) => setName(e.target.value)} placeholder="Priya Nair" autoComplete="name" />}
        </Field>
        <Field label="Mail id" error={errors.email}>
          {(id, d) => (
            <TextInput id={id} aria-describedby={d} invalid={!!errors.email} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="priya@arctraders.com" autoComplete="email" />
          )}
        </Field>
        <Field label="Password" error={errors.password}>
          {(id, d) => (
            <PasswordInput id={id} aria-describedby={d} invalid={!!errors.password} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8+ characters" autoComplete="new-password" />
          )}
        </Field>
        <button type="submit" className="btn btn-primary btn-block mt-lg">
          Create account
        </button>
      </form>
      <p className="fine center">
        By continuing you agree to FinDesk's <a href="#terms">Terms and Privacy Policy</a>
      </p>
      <div className="divider">
        <span>or</span>
      </div>
      <button type="button" className="btn btn-outline btn-block btn-google" onClick={google}>
        <GoogleG /> Continue with Google
      </button>
      <p className="center muted mt-lg">
        Already have an account? <Link to="/signin" className="link-strong">Sign in</Link>
      </p>
    </OnboardingLayout>
  )
}
