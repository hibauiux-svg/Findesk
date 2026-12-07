import { supabase, supabaseAnonKey, supabaseUrl } from './supabase'
import type { Invite, InvitePayload, Org, Role } from '../store'

/* All Supabase calls used by onboarding live here, so pages stay simple. */

const db = () => {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

const PENDING_INVITE = 'findesk-pending-invite'
export const rememberPendingInvite = (token: string, name: string) => {
  try { localStorage.setItem(PENDING_INVITE, JSON.stringify({ token, name })) } catch { /* ignore */ }
}
export const peekPendingInvite = (): { token: string; name: string } | null => {
  try {
    const raw = localStorage.getItem(PENDING_INVITE)
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}
export const clearPendingInvite = () => {
  try { localStorage.removeItem(PENDING_INVITE) } catch { /* ignore */ }
}
/** Errors that retrying will never fix (wrong account, revoked or used link). */
export const isPermanentInviteError = (e: unknown) => /not valid|different email|already used/i.test(String((e as Error)?.message ?? e))

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)

/** Plain-language messages for the errors people actually hit. */
export function friendlyError(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e)
  const off = /provider-off:(\w+)|unsupported provider|provider is not enabled/i.exec(msg)
  if (off) return `${off[1] ? PROVIDER_NAME[off[1] as OAuthProvider] ?? 'This' : 'This'} sign-in isn’t switched on yet. Use your email, or ask your admin to enable it.`
  if (/already registered|already been registered/i.test(msg)) return 'An account with this email already exists. Sign in instead.'
  if (/invalid login credentials/i.test(msg)) return 'Email or password is incorrect.'
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first — check your inbox.'
  if (/password should be/i.test(msg)) return 'Use 8+ characters with a number and a symbol.'
  if (/email rate limit/i.test(msg)) return 'We’ve sent too many sign-up emails in the last hour. Please try again later, or sign in if you already have an account.'
  if (/rate limit|only request this after/i.test(msg)) return 'Too many attempts. Please wait a minute and try again.'
  if (/invalid path specified/i.test(msg)) return 'Can’t reach the account server — the Supabase URL setting looks wrong. Please contact support.'
  if (/invalid api key|no api key/i.test(msg)) return 'Can’t reach the account server — the Supabase key setting looks wrong. Please contact support.'
  if (/fetch|network/i.test(msg)) return 'Can’t reach the server. Check your connection and try again.'
  return msg
}

export async function signUp(fullName: string, email: string, password: string, emailRedirectTo: string) {
  const { data, error } = await db().auth.signUp({ email, password, options: { data: { full_name: fullName }, emailRedirectTo } })
  if (error) throw error
  // With "Confirm email" on, Supabase hides existing accounts: no error, but a user with no identities
  // and no email is sent. Treat it as "already registered" so the caller can sign in instead.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('User already registered')
  // When "Confirm email" is on in Supabase, there is no session until the link is clicked.
  return { needsConfirmation: !data.session }
}

export async function signIn(email: string, password: string) {
  const { error } = await db().auth.signInWithPassword({ email, password })
  if (error) throw error
}

export type OAuthProvider = 'google' | 'facebook' | 'apple'
export const PROVIDER_NAME: Record<OAuthProvider, string> = { google: 'Google', facebook: 'Facebook', apple: 'Apple' }

/** Which social logins are switched on in Supabase (Authentication > Sign In / Providers).
    Returns null when it can't be checked, so the caller can still try. */
export async function enabledProviders(): Promise<Partial<Record<OAuthProvider, boolean>> | null> {
  if (!supabaseUrl || !supabaseAnonKey) return null
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseAnonKey } })
    if (!res.ok) return null
    const json = (await res.json()) as { external?: Record<string, boolean> }
    return json.external ?? null
  } catch {
    return null
  }
}

/** Sends the browser to Google / Facebook / Apple. Throws a friendly error if that login isn't switched on. */
export async function signInWithProvider(provider: OAuthProvider, redirectTo: string) {
  const enabled = await enabledProviders()
  if (enabled && enabled[provider] === false) throw new Error(`provider-off:${provider}`)
  const { error } = await db().auth.signInWithOAuth({ provider, options: { redirectTo } })
  if (error) throw error
}

export const signInWithGoogle = (redirectTo: string) => signInWithProvider('google', redirectTo)

export async function signOut() {
  await db().auth.signOut()
}

async function userId() {
  const { data } = await db().auth.getUser()
  if (!data.user) throw new Error('Your session has ended. Please sign in again.')
  return data.user.id
}

export async function saveRole(role: Role) {
  const { error } = await db().from('profiles').update({ role }).eq('id', await userId())
  if (error) throw error
}

export async function createOrganization(org: Org): Promise<string> {
  const { data, error } = await db().rpc('create_organization', {
    p_name: org.name, p_type: org.type, p_industry: org.industry, p_country: org.country, p_state: org.state,
    p_currency: org.currency, p_financial_year: org.financialYear, p_gst_registered: org.gstRegistered, p_gstin: org.gstin,
  })
  if (error) throw error
  return data as string
}

export async function createInvites(orgId: string, invites: Invite[]): Promise<(Invite & { token: string })[]> {
  const invitedBy = await userId()
  const rows = invites.map((i) => ({ org_id: orgId, email: i.email.toLowerCase(), role: i.position, invited_by: invitedBy }))
  const { data, error } = await db().from('invitations').insert(rows).select('email, role, token')
  if (error) throw error
  return (data ?? []).map((r) => ({ email: r.email, position: r.role, token: r.token }))
}

export async function createShareLink(orgId: string, role = 'Accountant'): Promise<string> {
  const { data, error } = await db().from('invitations').insert({ org_id: orgId, email: null, role, invited_by: await userId() }).select('token').single()
  if (error) throw error
  return data.token as string
}

export async function getInvitation(token: string): Promise<(InvitePayload & { status: string }) | null> {
  const { data, error } = await db().rpc('get_invitation', { p_token: token })
  if (error) throw error
  const r = (data as { org_name: string; inviter_name: string | null; inviter_role: string | null; email: string | null; role: string; status: string }[])?.[0]
  if (!r || r.status === 'revoked') return null
  const local = (r.email ?? '').split('@')[0]
  const name = local.split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')
  return { org: r.org_name, inviter: r.inviter_name ?? 'Your manager', inviterRole: r.inviter_role ?? 'Manager', name, email: r.email ?? '', role: r.role, status: r.status }
}

export async function acceptInvitation(token: string, fullName: string): Promise<string> {
  const { data, error } = await db().rpc('accept_invitation', { p_token: token, p_full_name: fullName })
  if (error) throw error
  return data as string
}

/** Everything the app needs after sign-in: profile, organization and pending invites. */
export async function loadWorkspace() {
  const client = db()
  const { data: auth } = await client.auth.getUser()
  if (!auth.user) return null
  const { data: profile } = await client.from('profiles').select('full_name, email, role').eq('id', auth.user.id).maybeSingle()
  const { data: member } = await client.from('organization_members').select('org_id, organizations(*)').eq('user_id', auth.user.id).order('created_at').limit(1).maybeSingle()
  const o = (member?.organizations ?? null) as Record<string, unknown> | null
  let invites: Invite[] = []
  if (member?.org_id) {
    const { data } = await client.from('invitations').select('email, role').eq('org_id', member.org_id).eq('status', 'pending').not('email', 'is', null)
    invites = (data ?? []).map((i) => ({ email: i.email as string, position: i.role as string }))
  }
  return {
    user: { name: profile?.full_name ?? auth.user.email?.split('@')[0] ?? '', email: profile?.email ?? auth.user.email ?? '' },
    role: (profile?.role ?? null) as Role | null,
    orgId: member?.org_id as string | undefined,
    org: o ? {
      name: String(o.name), type: String(o.type ?? ''), industry: String(o.industry ?? ''), country: String(o.country ?? ''), state: String(o.state ?? ''),
      currency: String(o.currency ?? 'INR Indian Rupee'), financialYear: String(o.financial_year ?? ''), gstRegistered: Boolean(o.gst_registered), gstin: String(o.gstin ?? ''),
    } as Org : null,
    invites,
  }
}
