import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Field, PasswordInput, TextInput } from '../components/Field'
import FitStage from '../components/FitStage'
import { Logo } from '../components/Icons'
import AuthShowcase from '../components/AuthShowcase'
import '../auth.css'
import '../onboarding.css'
import { isEmail, useStore } from '../store'
import { supabaseConfigured } from '../lib/supabase'
import { friendlyError, loadWorkspace, signIn } from '../lib/api'

export default function SignIn() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const [email, setEmail] = useState(state.user?.email ?? '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!isEmail(email) || !password) {
      setError('Enter your work email and password.')
      return
    }
    if (supabaseConfigured) {
      setBusy(true)
      setError('')
      try {
        await signIn(email.trim(), password)
        const ws = await loadWorkspace()
        if (ws) update(ws)
        // Not finished onboarding yet? Continue where they stopped.
        nav(!ws?.role ? '/onboarding/role' : !ws.orgId ? '/onboarding/organization' : '/dashboard')
      } catch (err) {
        setBusy(false)
        setError(friendlyError(err))
      }
      return
    }
    if (!state.user) update({ user: { name: email.split('@')[0], email } })
    nav('/dashboard')
  }

  return (
    <FitStage minH={930}>
      <div className="auth onb">
        <div className="auth-blob b1" aria-hidden="true" />
        <div className="auth-blob b2" aria-hidden="true" />
        <div className="auth-blob b3" aria-hidden="true" />
        <div className="auth-card onb-card">
      <main className="onb-main">
        <div className="onb-top">
          <Link to="/" className="auth-logo" aria-label="FinDesk home">
            <Logo light={false} />
          </Link>
        </div>
        <div className="onb-content signin-body">
          <h2 className="title">Sign in</h2>
          <p className="subtitle">Use your work email.</p>
          <form className="form" onSubmit={submit} noValidate>
            <Field label="Mail id">{(id) => <TextInput id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" autoComplete="email" />}</Field>
            <Field label="Password" error={error}>
              {(id, d) => <PasswordInput id={id} aria-describedby={d} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />}
            </Field>
            <button type="submit" className="btn btn-primary btn-block mt-lg" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          <p className="center muted mt-lg">
            New to FinDesk? <Link to="/signup" className="link-strong">Create an account</Link>
          </p>
        </div>
      </main>
          <AuthShowcase />
        </div>
      </div>
    </FitStage>
  )
}
