import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import FitStage from '../components/FitStage'
import AuthShowcase from '../components/AuthShowcase'
import { Field, PasswordInput, TextInput } from '../components/Field'
import Button from '../components/Button'
import { Logo } from '../components/Icons'
import { AppleLogo, FacebookF, GoogleG } from '../components/SocialIcons'
import { isEmail, isStrongPassword, useStore } from '../store'
import { supabaseConfigured } from '../lib/supabase'
import { friendlyError, PROVIDER_NAME, signInWithProvider, signUp, type OAuthProvider } from '../lib/api'
import '../auth.css'

const RULES: [string, (p: string) => boolean][] = [
  ['8+ characters', (p) => p.length >= 8],
  ['A number', (p) => /\d/.test(p)],
  ['A symbol', (p) => /[^A-Za-z0-9]/.test(p)],
]
const STRENGTH = ['', 'Weak', 'Fair', 'Good', 'Strong']

function strength(p: string) {
  if (!p) return 0
  let s = RULES.filter(([, ok]) => ok(p)).length
  if (s === 3 && p.length >= 12) s = 4
  return Math.max(1, s)
}

const SOCIAL: { id: OAuthProvider; icon: ReactNode }[] = [
  { id: 'google', icon: <GoogleG /> },
  { id: 'facebook', icon: <FacebookF /> },
  { id: 'apple', icon: <AppleLogo /> },
]

/** Card + showcase frame shared by the sign-up states. */
function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <FitStage>
      <div className="auth">
        <div className="auth-blob b1" aria-hidden="true" />
        <div className="auth-blob b2" aria-hidden="true" />
        <div className="auth-blob b3" aria-hidden="true" />
        <div className="auth-card">
          <main className="auth-form-col">
            <div className="auth-form">
              <Link to="/" className="auth-logo" aria-label="FinDesk home">
                <Logo light={false} />
              </Link>
              {children}
            </div>
          </main>
          <AuthShowcase />
        </div>
      </div>
    </FitStage>
  )
}

export default function SignUp() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const editing = !!(useLocation().state as { edit?: boolean } | null)?.edit
  const [name, setName] = useState(editing ? state.user?.name ?? '' : '')
  const [email, setEmail] = useState(editing ? state.user?.email ?? '' : '')
  const [password, setPassword] = useState('')
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<'' | 'form' | OAuthProvider>('')
  const [formError, setFormError] = useState('')
  const [exists, setExists] = useState(false)
  const [sentTo, setSentTo] = useState('')

  const nameOk = name.trim().length >= 2
  const emailOk = isEmail(email)
  const pwOk = isStrongPassword(password)
  const score = strength(password)

  const clear = (k: string) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e))
  const blur = (k: string, ok: boolean, msg: string, value: string) => {
    setTouched((t) => ({ ...t, [k]: true }))
    if (value && !ok) setErrors((e) => ({ ...e, [k]: msg }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!nameOk) errs.name = 'Enter your full name.'
    if (!emailOk) errs.email = 'Enter a valid work email, like name@company.com.'
    if (!pwOk) errs.password = 'Use 8+ characters with a number and a symbol.'
    setErrors(errs)
    setExists(false)
    if (Object.keys(errs).length) {
      const first = (['name', 'email', 'password'] as const).find((k) => errs[k])
      document.querySelector<HTMLInputElement>(`.auth-fields [name="${first}"]`)?.focus()
      return
    }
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
        const msg = friendlyError(err)
        if (/already exists/i.test(msg)) {
          setExists(true)
          setErrors({ email: 'This email already has a FinDesk account.' })
        } else setFormError(msg)
      }
      return
    }
    update(editing ? { user } : { user, role: null, org: null, invites: [] })
    setTimeout(() => nav('/onboarding/role'), 700)
  }

  async function social(p: OAuthProvider) {
    setBusy(p)
    setFormError('')
    if (supabaseConfigured) {
      try {
        await signInWithProvider(p, `${window.location.origin}/onboarding/role`) // leaves the page
      } catch (err) {
        setBusy('')
        setFormError(friendlyError(err))
      }
      return
    }
    update({ user: { name: name.trim() || `${PROVIDER_NAME[p]} user`, email: emailOk ? email.trim() : 'you@company.com' }, role: null, org: null, invites: [] })
    setTimeout(() => nav('/onboarding/role'), 800)
  }

  if (sentTo) {
    return (
      <AuthFrame>
        <div className="auth-sent">
          <span className="auth-sent-icon" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 5h18v14H3zM3 7l9 6 9-6" />
            </svg>
          </span>
          <h1 className="auth-title">Check your email</h1>
          <p className="auth-sub">
            We sent a confirmation link to <strong>{sentTo}</strong>. Click it to continue setting up FinDesk. You’ll come straight back to the next step.
          </p>
          <p className="auth-fine">Didn’t get it? Check spam, or wait a minute before trying again.</p>
          <div className="auth-sent-actions">
            <Button type="button" className="btn-outline" onClick={() => setSentTo('')}>
              Use a different email
            </Button>
            <Link to="/signin" className="btn btn-primary">
              I’ve confirmed, sign in
            </Link>
          </div>
        </div>
      </AuthFrame>
    )
  }

  const dim = !!busy
  return (
    <AuthFrame>
      <h1 className="auth-title">Create your account</h1>
      <p className="auth-sub">Start with your work email. It takes less than a minute.</p>

      <Link to="/join" className="team-banner auth-banner">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 11v5M12 7.5v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span>
          Joining a team? <strong>Open the invite link from your email instead.</strong>
        </span>
      </Link>

      <form onSubmit={submit} noValidate className={`auth-fields${dim ? ' is-busy' : ''}`}>
        <Field label="Full name" error={errors.name}>
          {(id, d) => (
            <TextInput
              id={id}
              name="name"
              aria-describedby={d}
              invalid={!!errors.name}
              valid={nameOk && !errors.name}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                clear('name')
              }}
              onBlur={() => blur('name', nameOk, 'Enter your full name.', name)}
              placeholder="Priya Nair"
              autoComplete="name"
              autoFocus
              disabled={dim}
            />
          )}
        </Field>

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
                clear('email')
                setExists(false)
              }}
              onBlur={() => blur('email', emailOk, 'Enter a valid work email, like name@company.com.', email)}
              placeholder="priya@arctraders.com"
              autoComplete="email"
              disabled={dim}
            />
          )}
        </Field>
        {exists && (
          <p className="auth-exists" role="alert">
            Already registered? <Link to="/signin" className="link-strong">Sign in instead →</Link>
          </p>
        )}

        <div className="field auth-pw">
          <label htmlFor="su-password" className="label">
            Password
          </label>
          <PasswordInput
            id="su-password"
            name="password"
            aria-describedby="su-su-pwhelp"
            invalid={!!errors.password}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              clear('password')
            }}
            onBlur={() => setTouched((t) => ({ ...t, password: true }))}
            placeholder="••••••••••"
            autoComplete="new-password"
            disabled={dim}
          />
          <div id="su-su-pwhelp" className={`su-pwhelp${password ? ' active' : ''}`} aria-live="polite">
            <div className={`su-meter s${score}`} aria-hidden="true">
              {[1, 2, 3, 4].map((n) => (
                <span key={n} className={n <= score ? 'on' : ''} />
              ))}
            </div>
            {errors.password ? (
              <p className="msg msg-error" role="alert">
                {errors.password}
              </p>
            ) : password ? (
              <p className={`su-pwlabel s${score}`}>
                {STRENGTH[score]} password{score === 2 ? ' · add what’s missing below' : ''}
              </p>
            ) : (
              <p className="su-pwhint">Use 8+ characters with a number and a symbol.</p>
            )}
            <ul className="su-rules">
              {RULES.map(([label, ok]) => {
                const met = ok(password)
                return (
                  <li key={label} className={met ? 'met' : touched.password && password ? 'miss' : ''}>
                    <span className="su-dot" aria-hidden="true">
                      {met && (
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12l5 5L20 7" />
                        </svg>
                      )}
                    </span>
                    {label}
                    <span className="sr-only">{met ? ' (done)' : ' (missing)'}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        {formError && (
          <p className="msg msg-error auth-form-error" role="alert">
            {formError}
          </p>
        )}

        <Button type="submit" className="btn-primary btn-block auth-submit" loading={busy === 'form'} disabled={!!busy}>
          {busy === 'form' ? 'Creating account…' : 'Create account'}
          {busy !== 'form' && (
            <svg className="auth-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          )}
        </Button>
      </form>

      <div className="auth-divider">
        <span>or sign up with</span>
      </div>

      <div className="auth-social">
        {SOCIAL.map(({ id, icon }) => (
          <button
            key={id}
            type="button"
            className={`auth-social-btn${busy === id ? ' is-loading' : ''}`}
            onClick={() => social(id)}
            disabled={!!busy}
            aria-label={`Continue with ${PROVIDER_NAME[id]}`}
          >
            {busy === id ? <span className="spinner" aria-hidden="true" /> : icon}
            <span>{PROVIDER_NAME[id]}</span>
          </button>
        ))}
      </div>

      <p className="auth-switch">
        Already have an account? <Link to="/signin" className="link-strong">Sign in</Link>
      </p>
      <p className="auth-fine center">
        By continuing you agree to FinDesk’s <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.
      </p>
    </AuthFrame>
  )
}
