import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

export type Role = 'Business Owner' | 'Finance Manager' | 'CAs and auditors' | 'Accountant' | 'Team head' | 'Auditor' | 'CA'

export interface Org {
  name: string
  type: string
  industry: string
  country: string
  state: string
  currency: string
  financialYear: string
  gstRegistered: boolean
  gstin: string
}

export interface Invite {
  email: string
  position: string
}

export interface AppState {
  user: { name: string; email: string } | null
  role: Role | null
  org: Org | null
  orgId?: string // Supabase organization id (when connected)
  invites: Invite[]
}

const empty: AppState = { user: null, role: null, org: null, invites: [] }
const KEY = 'findesk-state'

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...empty, ...JSON.parse(raw) } : empty
  } catch {
    return empty
  }
}

const Ctx = createContext<{ state: AppState; update: (p: Partial<AppState>) => void; reset: () => void } | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(load)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* storage unavailable: keep state in memory */
    }
  }, [state])
  const update = useCallback((p: Partial<AppState>) => setState((s) => ({ ...s, ...p })), [])
  const reset = useCallback(() => setState(empty), [])
  return (
    <Ctx.Provider value={{ state, update, reset }}>
      {children}
    </Ctx.Provider>
  )
}

export function useStore() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useStore outside provider')
  return c
}

/* Invite links carry their details in the token so they work on any device (no backend in this prototype). */
export interface InvitePayload {
  org: string
  inviter: string
  inviterRole: string
  name: string
  email: string
  role: string
}

export function encodeInvite(p: InvitePayload): string {
  const json = JSON.stringify(p)
  const b64 = btoa(unescape(encodeURIComponent(json)))
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeInvite(token: string): InvitePayload | null {
  try {
    const b64 = token.replace(/-/g, '+').replace(/_/g, '/')
    const json = decodeURIComponent(escape(atob(b64)))
    const p = JSON.parse(json)
    return p && p.email && p.org ? p : null
  } catch {
    return null
  }
}

export const DEMO_INVITE: InvitePayload = {
  org: 'Arc Traders Pvt Ltd',
  inviter: 'Priya Nair',
  inviterRole: 'Finance Manager',
  name: 'Alvi Thomas',
  email: 'alvi@arctraders.com',
  role: 'Accountant',
}

export function nameFromEmail(email: string) {
  const local = email.split('@')[0] || ''
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ')
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())
export const isStrongPassword = (v: string) => v.length >= 8 && /\d/.test(v) && /[^A-Za-z0-9]/.test(v)
