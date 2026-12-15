import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FitStage from '../components/FitStage'
import OnbPanel from '../components/OnbPanel'
import { Field, PasswordInput, TextInput } from '../components/Field'
import Button from '../components/Button'
import { Logo } from '../components/Icons'
import { AppleLogo, FacebookF, GoogleG } from '../components/SocialIcons'
import { isEmail, useStore } from '../store'
import { supabaseConfigured } from '../lib/supabase'
import { friendlyError, loadWorkspace, PROVIDER_NAME, signIn, signInWithProvider, type OAuthProvider } from '../lib/api'
import '../auth.css'

const SOCIAL: { id: OAuthProvider; icon: ReactNode }[] = [
  { id: 'google', icon: <GoogleG /> },
  { id: 'facebook', icon: <FacebookF /> },
  { id: 'apple', icon: <AppleLogo /> },
]

/** Same frame and orange panel as Create account. */
export default function SignIn() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const [email, setEmail] = useState(state.user?.email ?? '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState<'' | 'form' | OAuthProvider>('')

  const emailOk = isEmail(email)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!emailOk) errs.email = 'Enter a valid work email, like name@company.com.'
    if (!password) errs.password = 'Enter your password.'
    setErrors(errs)
    setFormError('')
    if (Object.keys(errs).length) {
      document.querySelector<HTMLInputElement>(`.auth-fields [name="${errs.email ? 'email' : 'password'}"]`)?.focus()
      return
    }
    setBusy('form')
    if (supabaseConfigured) {
      try {
        await signIn(email.trim(), password)
        const ws = await loadWorkspace()
        if (ws) update(ws)
        // Not finished onboarding yet? Continue where they stopped.
        nav(!ws?.role ? '/onboarding/role' : !ws.orgId ? '/onboarding/organization' : '/dashboard')
      } catch (err) {
        setBusy('')
        setFormError(friendlyError(err))
      }
      return
    }
    if (!state.user) update({ user: { name: email.split('@')[0], email: email.trim() } })
    setTimeout(() => nav('/dashboard'), 600)
  }

  async function social(p: OAuthProvider) {
    setBusy(p)
    setFormError('')
    if (supabaseConfigured) {
      try {
        await signInWithProvider(p, `${window.location.origin}/dashboard`) // leaves the page
      } catch (err) {
        setBusy('')
        setFormError(friendlyError(err))
      }
      return
    }
    if (!state.user) update({ user: { name: `${PROVIDER_NAME[p]} user`, email: emailOk ? email.trim() : 'you@company.com' } })
    setTimeout(() => nav('/dashboard'), 800)
  }

  const dim = !!busy
  return (
    <FitStage minH={930}>
      <div className="auth">
        <div className="auth-card">
          <main className="auth-form-col">
            <div className="auth-form">
              <Link to="/" className="auth-logo" aria-label="FinDesk home">
                <Logo light={false} />
              </Link>

              <h1 className="auth-title">Welcome back</h1>
              <p className="auth-sub">Sign in with your work email to pick up where you left off.</p>

              <form onSubmit={submit} noValidate className={`auth-fields${dim ? ' is-busy' : ''}`}>
                <Field label="Email address" error={errors.email}>
                  {(id, d) => (
                    <TextInput
                      id={id}
                      name="email"
                      aria-describedby={d}
                      invalid={!!errors.email}
                      valid={emailOk && !errors.email}
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        if (errors.email) setErrors((x) => ({ ...x, email: '' }))
                      }}
                      placeholder="Email address"
                      autoComplete="email"
                      autoFocus
                      disabled={dim}
                    />
                  )}
                </Field>

                <div className="field auth-pw">
                  <label htmlFor="si-password" className="label">
                    Password
                  </label>
                  <PasswordInput
                    id="si-password"
                    name="password"
                    aria-describedby={errors.password ? 'si-pwhelp' : undefined}
                    invalid={!!errors.password}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      if (errors.password) setErrors((x) => ({ ...x, password: '' }))
                    }}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    disabled={dim}
                  />
                  {errors.password && (
                    <p id="si-pwhelp" className="msg msg-error" role="alert">
                      {errors.password}
                    </p>
                  )}
                </div>

                {formError && (
                  <p className="msg msg-error auth-form-error" role="alert">
                    {formError}
                  </p>
                )}

                <Button type="submit" className="btn-primary btn-block auth-submit" loading={busy === 'form'} disabled={dim}>
                  {busy === 'form' ? 'Signing in…' : 'Sign in'}
                </Button>
              </form>

              <div className="auth-divider">
                <span>or sign in with</span>
              </div>

              <div className="auth-social">
                {SOCIAL.map(({ id, icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={`auth-social-btn${busy === id ? ' is-loading' : ''}`}
                    onClick={() => social(id)}
                    disabled={dim}
                    aria-label={`Continue with ${PROVIDER_NAME[id]}`}
                  >
                    {busy === id ? <span className="spinner" aria-hidden="true" /> : icon}
                  </button>
                ))}
              </div>

              <p className="auth-switch">
                New to FinDesk? <Link to="/signup" className="link-strong">Create an account</Link>
              </p>
            </div>
          </main>
          <OnbPanel scene="signup" person={{}} />
        </div>
      </div>
    </FitStage>
  )
}
