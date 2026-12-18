import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { reskin } from '../design/annotate'
import { activeWhen, combine, copy, type Behavior, type UI } from '../design/Interactive'
import type { DNode } from '../design/types'
import { supabaseConfigured } from '../lib/supabase'
import {
  acceptInvitation, createInvites, createOrganization, createShareLink, friendlyError, getInvitation, isUuid, loadWorkspace,
  PROVIDER_NAME, rememberPendingInvite, saveRole, signIn, signInWithProvider, signOut, signUp, type OAuthProvider,
} from '../lib/api'
import { DEMO_INVITE, decodeInvite, encodeInvite, isEmail, isStrongPassword, useStore, type InvitePayload, type Org, type Role } from '../store'
import { DesignPage, setText } from './screens'
import { inviteIllustration, orgIllustration, roleIllustration, signupIllustration, teamIllustration, trackMouse } from './illustrations'

/* The onboarding screens from the design, wired to the real sign-up, organization and invite flow.
   With Supabase configured they create real accounts and records; without it they run locally. */

const byText = (ui: UI, t: string | RegExp) => ui.findText(t)?.i ?? ''
/** A button's label re-centred in its button (for labels that change length). */
function centered(n: DNode, ui: UI, text: string) {
  const btn = ui.ann.parent.get(n.i)!
  const o = setText(n, text)
  o.patch = { ...o.patch, x: 0, w: btn.w, tx: { ...o.patch!.tx!, al: 'CENTER', ar: 'HEIGHT' } }
  return o
}
const shortOrg = (name: string) => name.replace(/\s+(Pvt\.?|Private)\s*(Ltd\.?|Limited)?$|\s+(LLP|Ltd\.?|Limited)$/i, '').trim() || name
const initials = (name: string) => shortOrg(name).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
const busyGuard = { on: false }

/* ---- Create account / Sign in ---- */
export function SignUpPage({ mode }: { mode: 'signup' | 'signin' }) {
  const nav = useNavigate()
  const { update } = useStore()
  const signin = mode === 'signin'

  const behavior = useMemo<Behavior>(() => {
    const field = (ui: UI, re: RegExp) => ui.value(byText(ui, re)).trim()
    const finish = async (ui: UI) => {
      const name = field(ui, /^Full name$/)
      const email = field(ui, /^Email address$/)
      const pw = ui.value(byText(ui, /^(Use 8\+ characters|Your password)/))
      if (!signin && name.length < 2) { ui.toast('Enter your full name.'); return ui.focus(byText(ui, /^Full name$/)) }
      if (!isEmail(email)) { ui.toast('Enter a valid work email, like name@company.com.'); return ui.focus(byText(ui, /^Email address$/)) }
      if (!signin && !isStrongPassword(pw)) { ui.toast('Use 8+ characters with a number.'); return ui.focus(byText(ui, /^Use 8\+/)) }
      if (signin && !pw) { ui.toast('Enter your password.'); return ui.focus(byText(ui, /^(Use 8\+|Your password)/)) }
      if (busyGuard.on) return
      busyGuard.on = true
      try {
        if (supabaseConfigured) {
          if (signin) {
            await signIn(email, pw)
            const ws = await loadWorkspace()
            if (ws) update(ws)
            nav(!ws?.role ? '/onboarding/role' : !ws.orgId ? '/onboarding/organization' : '/app/overview')
          } else {
            const { needsConfirmation } = await signUp(name, email, pw, `${window.location.origin}/onboarding/role`)
            update({ user: { name, email }, role: null, org: null, orgId: undefined, invites: [] })
            if (needsConfirmation) ui.toast(`We sent a confirmation link to ${email}. Open it to continue.`)
            else nav('/onboarding/role')
          }
        } else {
          if (signin) { update({ user: { name: name || email.split('@')[0], email } }); nav('/app/overview') }
          else { update({ user: { name, email }, role: null, org: null, invites: [] }); nav('/onboarding/role') }
        }
      } catch (err) {
        const msg = friendlyError(err)
        ui.toast(/already/i.test(msg) ? 'This email already has a FinDesk account — sign in instead.' : msg)
      } finally {
        busyGuard.on = false
      }
    }
    const social = async (p: OAuthProvider, ui: UI) => {
      if (!supabaseConfigured) { update({ user: { name: `${PROVIDER_NAME[p]} user`, email: 'you@company.com' } }); return nav(signin ? '/app/overview' : '/onboarding/role') }
      try { await signInWithProvider(p, `${window.location.origin}${signin ? '/app/overview' : '/onboarding/role'}`) } catch (err) {
        const m = String((err as Error).message)
        ui.toast(m.startsWith('provider-off') ? `${PROVIDER_NAME[p]} sign-in isn’t switched on yet. Use your email for now.` : friendlyError(err))
      }
    }
    const shift = 116 // height of the Full name field, removed on Sign in
    return {
      patch(n, ui) {
        if (/^Social · /.test(n.n)) {
          const p = n.n.replace('Social · ', '').toLowerCase() as OAuthProvider
          return { className: 'd-btn', props: { role: 'button', 'aria-label': `Continue with ${PROVIDER_NAME[p]}`, onClick: () => social(p, ui) } }
        }
        const c = n.tx?.c
        if (c?.startsWith('Joining a team?')) return { className: 'd-link', props: { onClick: () => nav('/invite/demo') } }
        if (c?.startsWith('Already have an account?')) {
          if (!signin) return { className: 'd-link', props: { onClick: () => nav('/signin') } }
          const o = setText(n, 'New to FinDesk?  ', 'Create account')
          o.patch = { ...o.patch, x: 0, w: 563 + 58 * 2, tx: { ...o.patch!.tx!, al: 'CENTER', ar: 'HEIGHT' }, y: n.y - shift }
          return { ...o, className: 'd-link', props: { onClick: () => nav('/signup') } }
        }
        if (!signin) return
        // Sign in: same screen without the Full name field
        const root = ui.ann.byId.get(ui.ann.byId.keys().next().value!)!
        if (ui.ann.parent.get(n.i) === root && n.x < 700 && n.y > 240) {
          if (n.n === 'Organization Name Field' && n.y < 300) return { patch: { hid: 1 } }
          return { patch: { y: n.y - shift } }
        }
        if (c === 'Create your account') { const o = setText(n, 'Welcome back'); o.patch!.tx = { ...o.patch!.tx!, al: 'LEFT' }; return o }
        if (c?.startsWith('Start with your work email')) return setText(n, 'Sign in to your FinDesk workspace.')
        if (c === 'or sign up with') return setText(n, 'or sign in with')
        if (c === 'Create account' && n.n === 'Button Label') return centered(n, ui, 'Sign in')
        if (c === 'Use 8+ characters with a number') return setText(n, 'Your password')
      },
      onAction(a, ui) {
        if (/^(Create account|Sign in)$/.test(a.label)) { finish(ui); return true }
      },
      onEnter(_id, _v, ui) { finish(ui); return true },
    }
  }, [signin, nav, update])
  // The main button turns active once every field has something typed in it.
  const withState = useMemo(() => combine(behavior, activeWhen('Save Role Button', (ui) =>
    (signin || !!ui.value(byText(ui, /^Full name$/)).trim()) && !!ui.value(byText(ui, /^Email address$/)).trim()
    && !!ui.value(byText(ui, /^(Use 8\+ characters|Your password)/))),
  signupIllustration((ui) => ({
    name: signin ? '' : ui.value(byText(ui, /^Full name$/)).trim(),
    email: ui.value(byText(ui, /^Email address$/)).trim(),
    pw: ui.value(byText(ui, /^(Use 8\+ characters|Your password)/)),
  }), signin)), [behavior, signin])
  useEffect(trackMouse, [])

  useEffect(() => { document.title = `${signin ? 'Sign in' : 'Create your account'} · FinDesk` }, [signin])
  return <DesignPage key={mode} slug="onb-create-account" behavior={withState} />
}

/* ---- Role ---- */
const ROLE_OPTIONS = ['Business Owner Option', 'Finance Manager Option', 'Accountant Option']
export function RolePage() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const [sel, setSel] = useState(() => {
    // Nothing is chosen until the person picks a role (or comes back to change it).
    return ['Business Owner', 'Finance Manager', 'CAs and auditors'].indexOf(state.role ?? '')
  })
  const behavior = useMemo<Behavior>(() => ({
    patch(n, ui) {
      const isIcon = (c: DNode) => !!c.svg && c.w === 48
      if (isIcon(n)) {
        // Each option keeps its own icon; only its colours follow the selected / unselected look.
        const opt = ui.ann.parent.get(n.i)
        const i = opt ? ROLE_OPTIONS.indexOf(opt.n) : -1
        if (i < 0) return
        const darkInDesign = opt!.n === 'Finance Manager Option'
        if ((i === sel) === darkInDesign) return
        const svgMap: Record<string, string> = darkInDesign ? { '#1E4634': '#E9F3EC', white: '#1E4634' } : { '#1E4634': 'white', '#E9F3EC': '#1E4634' }
        return { svgMap }
      }
      const i = ROLE_OPTIONS.indexOf(n.n)
      if (i < 0) return
      const root = ui.ann.parent.get(n.i)!
      const on = root.k!.find((c) => c.n === 'Finance Manager Option')!
      const off = root.k!.find((c) => c.n === 'Business Owner Option')!
      const look = i === sel ? (n === on ? undefined : reskin(n, on)) : n === on ? reskin(n, off) : undefined
      const own = n.k?.find(isIcon)
      const kids = look?.k?.map((c) => (own && isIcon(c) ? own : c))
      return { className: 'd-tab', patch: look ? { k: kids, f: look.f, s: look.s, sw: look.sw } : undefined, props: { role: 'radio', 'aria-checked': i === sel, onClick: () => setSel(i) } }
    },
    onAction(a, ui) {
      if (a.label === 'Save Role') {
        if (sel < 0) return true
        const opt = ui.ann.byId.values()
        let title = ''
        for (const n of opt) if (n.n === ROLE_OPTIONS[sel]) title = (n.k?.find((c) => /Content/.test(c.n))?.k?.[0]?.tx?.c ?? '').trim()
        const role = title as Role
        update({ role })
        if (supabaseConfigured) saveRole(role).catch((e) => ui.toast(friendlyError(e)))
        nav('/onboarding/organization')
        return true
      }
      if (a.label === 'Skip for now') { nav('/onboarding/organization'); return true }
    },
  }), [sel, nav, update])
  const withState = useMemo(() => combine(behavior, activeWhen('Save Role Button', () => sel >= 0),
    roleIllustration(sel, ['Business Owner', 'Finance Manager', 'CAs and auditors'][sel] ?? '')), [behavior, sel])
  useEffect(trackMouse, [])
  return <DesignPage slug="onb-role" behavior={withState} />
}

/* ---- Organization ---- */
export function OrganizationPage() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const behavior = useMemo<Behavior>(() => {
    const toggleId = (ui: UI) => [...ui.ann.byId.values()].find((n) => n.n === 'Toggle')?.i ?? ''
    const submit = async (ui: UI) => {
      const sel = (t: string) => ui.text(byText(ui, t))
      const org: Org = {
        name: ui.value(byText(ui, /^e\.g\. Arc Traders/)).trim(),
        type: sel('Select type'), industry: sel('Select Industry'), country: sel('Select Country'), state: sel('Select State'),
        currency: sel('INR Indian Rupee'), financialYear: sel('April 26 - March 27'),
        gstRegistered: ui.isOn(toggleId(ui)), gstin: ui.value(byText(ui, '22AAAAA0000A1Z5')).trim().toUpperCase(),
      }
      if (org.name.length < 2) { ui.toast('Enter your organization’s name.'); return ui.focus(byText(ui, /^e\.g\. Arc Traders/)) }
      const missing = (['type', 'country', 'state'] as const).find((k) => /^Select /.test(org[k]))
      if (missing) return ui.toast(`Choose your organization ${missing}.`)
      if (/^Select /.test(org.industry)) org.industry = ''
      if (org.gstRegistered && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(org.gstin)) { ui.toast('Enter a valid 15-character GSTIN, like 32AAKCA1234M1Z5.'); return ui.focus(byText(ui, '22AAAAA0000A1Z5')) }
      if (!org.gstRegistered) org.gstin = ''
      if (busyGuard.on) return
      busyGuard.on = true
      try {
        if (supabaseConfigured) {
          const orgId = await createOrganization(org)
          update({ org, orgId })
        } else update({ org })
        nav('/onboarding/team')
      } catch (err) { ui.toast(friendlyError(err)) } finally { busyGuard.on = false }
    }
    return {
      placeholder: (n) => n.tx?.c === '22AAAAA0000A1Z5',
      patch(n, ui) {
        if (n.n === 'Toggle Label') return setText(n, ui.isOn(toggleId(ui)) ? 'Yes' : 'No')
        if (n.n === 'GSTIN Field' && !ui.isOn(toggleId(ui))) return { patch: { op: 0.4 }, style: { pointerEvents: 'none' } }
      },
      onAction(a, ui) {
        if (a.label === 'Create organization') { submit(ui); return true }
        if (a.label === 'Back') { nav('/onboarding/role'); return true }
        if (a.label === 'Skip for now') { nav('/onboarding/team'); return true }
      },
      onEnter(_id, _v, ui) { submit(ui); return true },
    }
  }, [nav, update])
  // Create organization turns active once the name and the required choices are filled in.
  const withState = useMemo(() => combine(behavior, activeWhen('Save Role Button', (ui) =>
    !!ui.value(byText(ui, /^e\.g\. Arc Traders/)).trim()
    && ['Select type', 'Select Country', 'Select State'].every((t) => !/^Select /.test(ui.text(byText(ui, t))))),
  orgIllustration((ui) => {
    const name = ui.value(byText(ui, /^e\.g\. Arc Traders/)).trim()
    return {
      name, role: state.role ?? undefined,
      done: [!!name, ...['Select type', 'Select Country', 'Select State'].map((t) => !/^Select /.test(ui.text(byText(ui, t))))],
    }
  })), [behavior, state.role])
  useEffect(trackMouse, [])
  return <DesignPage slug="onb-organization" behavior={withState} />
}

/* ---- Invite your team ---- */
export function TeamPage() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const [visible, setVisible] = useState([0, 1, 2])
  const behavior = useMemo<Behavior>(() => {
    const rowsOf = (ui: UI) => {
      const root = ui.ann.byId.values().next().value as DNode
      const rows = root.k!.filter((c) => c.n === 'Financial Year Field').sort((a, b) => a.y - b.y)
      const cancels = root.k!.filter((c) => c.n === 'cancel').sort((a, b) => a.y - b.y)
      return { rows, cancels }
    }
    const textIn = (n: DNode, name: string): DNode | undefined => (n.n === name && n.tx ? n : (n.k ?? []).map((c) => textIn(c, name)).find(Boolean))
    const payload = (email: string, role: string): InvitePayload => ({
      org: state.org?.name || 'Arc Traders Pvt Ltd', inviter: state.user?.name || 'Priya Nair', inviterRole: state.role || 'Finance Manager',
      name: '', email, role,
    })
    const send = async (ui: UI) => {
      const { rows } = rowsOf(ui)
      const list = visible.map((i) => rows[i]).map((r) => {
        const pos = textIn(r, 'Position')!.i
        return { email: ui.value(textIn(r, 'Email Address')!.i).trim(), position: ui.text(pos), picked: ui.touched(pos) }
      })
      const filled = list.filter((r) => r.email)
      const bad = filled.find((r) => !isEmail(r.email))
      if (bad) return ui.toast(`“${bad.email}” doesn’t look like an email address.`)
      const noPos = filled.find((r) => !r.picked)
      if (noPos) return ui.toast(`Choose a position for ${noPos.email}.`)
      if (!filled.length) return ui.toast('Add at least one email, or choose Skip for now.')
      update({ invites: filled.map(({ email, position }) => ({ email, position })) })
      if (busyGuard.on) return
      busyGuard.on = true
      try {
        let links: string[]
        if (supabaseConfigured && state.orgId) {
          const saved = await createInvites(state.orgId, filled.map(({ email, position }) => ({ email, position })))
          links = saved.map((s) => `${window.location.origin}/invite/${s.token}`)
        } else links = filled.map((f) => `${window.location.origin}/invite/${encodeInvite(payload(f.email, f.position))}`)
        await navigator.clipboard?.writeText(links.join('\n')).catch(() => undefined)
        ui.toast(`${filled.length} ${filled.length === 1 ? 'invite' : 'invites'} created — invite links copied to share`)
        setTimeout(() => nav('/preparing'), 1200)
      } catch (err) { ui.toast(friendlyError(err)) } finally { busyGuard.on = false }
    }
    // The design's first row shows a typed example (alvi@…, Accountant in bold). On screen every row
    // starts empty like the other rows; what the person types or picks takes the first row's filled style.
    const restyle = (t: NonNullable<DNode['tx']>, c: string, look: NonNullable<DNode['tx']>) =>
      ({ ...t, c, seg: look.seg.slice(0, 1).map((g) => ({ ...g, s: 0, e: c.length })) })
    const fieldText = (n: DNode, ui: UI) => {
      const { rows } = rowsOf(ui)
      const row = rows.find((r) => textIn(r, n.n) === n)
      if (!row || rows.length < 3) return
      const filled = textIn(rows[0], n.n)!.tx!
      if (n.n === 'Email Address') {
        const empty = textIn(rows[1], n.n)!
        const typed = !!ui.value(n.i)
        return { patch: { x: empty.x, tx: restyle(n.tx!, empty.tx!.c, typed ? filled : empty.tx!) } }
      }
      const x = row === rows[0] ? textIn(rows[2], n.n)!.x : n.x
      if (ui.touched(n.i)) { const c = ui.text(n.i); return { patch: { x, tx: { ...restyle(n.tx!, c, filled), al: 'LEFT', ar: 'HEIGHT' as const, tr: 1 as const, ml: 1 } } } }
      if (row === rows[0]) { const empty = textIn(rows[2], n.n)!; return { patch: { x, tx: restyle(n.tx!, empty.tx!.c, empty.tx!) } } }
    }
    return {
      placeholder: (n) => n.n === 'Email Address',
      patch(n, ui) {
        if (n.n === 'Email Address' || n.n === 'Position') return fieldText(n, ui)
        const { rows, cancels } = rowsOf(ui)
        const ri = rows.indexOf(n), ci = cancels.indexOf(n)
        const idx = ri >= 0 ? ri : ci
        if (idx < 0) return
        const slot = visible.indexOf(idx)
        if (slot < 0) return { patch: { hid: 1 } }
        const ref = ri >= 0 ? rows : cancels
        if (ci >= 0) return { className: 'd-icon', patch: { y: ref[slot].y }, props: { role: 'button', 'aria-label': 'Remove row', onClick: () => setVisible((v) => (v.length > 1 ? v.filter((x) => x !== idx) : v)) } }
        return { patch: { y: ref[slot].y } }
      },
      onAction(a, ui) {
        const l = a.label
        if (l === 'Add another') {
          const next = [0, 1, 2].find((i) => !visible.includes(i))
          if (next == null) ui.toast('You can invite more people later from Workspace › Invitations.')
          else setVisible((v) => [...v, next])
          return true
        }
        if (l === 'Send Invites') { send(ui); return true }
        if (l === 'Back') { nav('/onboarding/organization'); return true }
        if (l === 'Skip for now') { nav('/preparing'); return true }
        if (/Copy invite link/.test(l)) {
          const make = async () => (supabaseConfigured && state.orgId ? `${window.location.origin}/invite/${await createShareLink(state.orgId)}` : `${window.location.origin}/invite/${encodeInvite(payload('', 'Accountant'))}`)
          make().then((link) => copy(link, ui, 'Invite link copied'), (e) => ui.toast(friendlyError(e)))
          return true
        }
        if (/Download CSV template/.test(l)) {
          const el = document.createElement('a')
          el.href = URL.createObjectURL(new Blob(['email,position\nname@company.com,Accountant\n'], { type: 'text/csv' }))
          el.download = 'findesk-team-template.csv'
          el.click()
          return true
        }
        if (/Upload CSV/.test(l)) {
          const input = document.createElement('input')
          input.type = 'file'; input.accept = '.csv,text/csv'
          input.onchange = async () => {
            const text = await input.files?.[0]?.text()
            const emails = (text ?? '').match(/[^\s,;"]+@[^\s,;"]+\.[a-z]{2,}/gi) ?? []
            if (!emails.length) return ui.toast('No email addresses found in that file.')
            const { rows } = rowsOf(ui)
            emails.slice(0, 3).forEach((e, i) => ui.setValue(textIn(rows[i], 'Email Address')!.i, e))
            setVisible([0, 1, 2].slice(0, Math.max(1, Math.min(3, emails.length))))
            ui.toast(emails.length > 3 ? `Added 3 of ${emails.length} — invite the rest from Workspace › Invitations` : `Added ${emails.length} from the file`)
          }
          input.click()
          return true
        }
        if (/Google Workspace|Slack/.test(l)) { ui.toast(`${/Slack/.test(l) ? 'Slack' : 'Google Workspace'} import will be available soon — add emails below for now.`); return true }
      },
    }
  }, [visible, nav, update, state.org?.name, state.user?.name, state.role, state.orgId])
  // Send Invites turns active once a row has an email typed in and a position picked.
  const withState = useMemo(() => combine(behavior, activeWhen('Save Role Button', (ui) => {
    const root = ui.ann.byId.values().next().value as DNode
    const rows = root.k!.filter((c) => c.n === 'Financial Year Field').sort((a, b) => a.y - b.y)
    const find = (n: DNode, name: string): DNode | undefined => (n.n === name && n.tx ? n : (n.k ?? []).map((c) => find(c, name)).find(Boolean))
    return visible.some((i) => rows[i] && !!ui.value(find(rows[i], 'Email Address')!.i).trim() && ui.touched(find(rows[i], 'Position')!.i))
  }), teamIllustration((ui) => {
    const root = ui.ann.byId.values().next().value as DNode
    const rows = root.k!.filter((c) => c.n === 'Financial Year Field').sort((a, b) => a.y - b.y)
    const find = (n: DNode, name: string): DNode | undefined => (n.n === name && n.tx ? n : (n.k ?? []).map((c) => find(c, name)).find(Boolean))
    const invited = visible.filter((i) => rows[i] && isEmail(ui.value(find(rows[i], 'Email Address')!.i).trim())).length
    return { invited, role: state.role ?? undefined, org: state.org?.name || undefined }
  })), [behavior, visible, state.role, state.org?.name])
  useEffect(trackMouse, [])
  return <DesignPage slug="onb-team" behavior={withState} />
}

/* ---- You've been invited ---- */
export function InvitePage() {
  const { token = 'demo' } = useParams()
  const nav = useNavigate()
  const { update } = useStore()
  const remote = supabaseConfigured && isUuid(token)
  const [invite, setInvite] = useState<InvitePayload | null>(remote ? null : decodeInvite(token) ?? DEMO_INVITE)
  const [name, setName] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!remote) return
    getInvitation(token).then((i) => (i ? setInvite(i) : setFailed(true)), () => setFailed(true))
  }, [remote, token])
  const inv = invite ?? DEMO_INVITE
  const fullName = name || inv.name || ''

  const behavior = useMemo<Behavior>(() => {
    const join = async (ui: UI) => {
      if (failed) return ui.toast('This invite link isn’t valid any more. Ask your manager for a new one.')
      const pw = ui.value(byText(ui, /^Use 8\+ characters/))
      const email = inv.email
      if (!fullName.trim()) return ui.toast('Add your name first — use Edit next to Name.')
      if (!email) return ui.toast('This invite link has no email. Ask your manager to invite you by email.')
      if (!isStrongPassword(pw)) { ui.toast('Use 8+ characters with a number.'); return ui.focus(byText(ui, /^Use 8\+ characters/)) }
      if (busyGuard.on) return
      busyGuard.on = true
      try {
        if (remote) {
          await signOut()
          let needsConfirmation = false
          try { ({ needsConfirmation } = await signUp(fullName, email, pw, `${window.location.origin}/preparing`)) } catch (err) {
            if (!/already/i.test(String((err as Error).message))) throw err
            await signIn(email, pw).catch(() => { throw new Error(`${email} already has a FinDesk account. Enter that account’s password to join.`) })
          }
          if (needsConfirmation) { rememberPendingInvite(token, fullName); return ui.toast(`We sent a confirmation link to ${email}. Open it to finish joining.`) }
          await acceptInvitation(token, fullName)
          const ws = await loadWorkspace()
          if (ws) update(ws)
        } else {
          update({
            user: { name: fullName, email }, role: inv.role as Role, invites: [],
            org: { name: inv.org, type: '', industry: '', country: 'India', state: '', currency: 'INR Indian Rupee', financialYear: 'April 26 - March 27', gstRegistered: true, gstin: '' },
          })
        }
        nav('/preparing', { state: { joining: true } })
      } catch (err) { ui.toast(friendlyError(err)) } finally { busyGuard.on = false }
    }
    const editName = (ui: UI, el: HTMLElement, node: DNode) => {
      ui.popover(el, node, (
        <form className="d-edit" onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('n') ?? '').trim(); if (v) setName(v); ui.close() }}>
          <label>Your name<input name="n" defaultValue={fullName} autoFocus /></label>
          <button type="submit">Save</button>
        </form>
      ), { width: 260, align: 'right' })
    }
    const org = inv.org
    return {
      patch(n, ui) {
        const c = n.tx?.c
        if (!c) return
        if (c === "You've been invited to Arc Traders") return setText(n, `You've been invited to ${shortOrg(org)}`)
        if (c.startsWith('Priya Nair added you')) return setText(n, `${inv.inviter} added you to the team. Review the details and join.`)
        if (c === 'AT') return setText(n, initials(org))
        if (c === 'Arc Traders Pvt Ltd') return setText(n, org)
        if (c.startsWith('Invited by')) return setText(n, `Invited by ${inv.inviter} · ${inv.inviterRole}`)
        if (c === 'Alvi Thomas') return setText(n, fullName || 'Add your name')
        if (c === 'alvi@arctraders.com') return setText(n, inv.email || '—')
        if (c === 'Accountant' && n.n === 'Accountant') return setText(n, inv.role)
        if (c === 'Set by Priya Nair') return setText(n, `Set by ${inv.inviter.split(' ')[0]} ${inv.inviter.split(' ')[1] ?? ''}`.trim())
        if (c === 'Join Arc Traders') return centered(n, ui, `Join ${shortOrg(org)}`)
        if (c === 'Edit' && n.n === 'Edit') return { className: 'd-link', props: { onClick: (e: React.MouseEvent<HTMLElement>) => { e.stopPropagation(); editName(ui, e.currentTarget, n) } } }
      },
      onAction(a, ui) {
        if (/^Join /.test(a.label)) { join(ui); return true }
        if (a.label === 'Cancel') { nav('/signup'); return true }
        if (a.label === 'Skip for now') { nav('/signin'); return true }
        if (a.label === 'Edit') return true
      },
      onEnter(_id, _v, ui) { join(ui); return true },
    }
  }, [inv, fullName, failed, remote, token, nav, update])

  const withArt = useMemo(() => combine(behavior, inviteIllustration((ui) => {
    const pw = ui.value(byText(ui, /^Use 8\+ characters/))
    return { pwOk: isStrongPassword(pw), typing: !!pw }
  })), [behavior])
  useEffect(trackMouse, [])
  if (remote && !invite && !failed) return null
  return <DesignPage slug="onb-invited" behavior={withArt} />
}

/* ---- Sign out ---- */
export function SignOutPage() {
  const nav = useNavigate()
  const { reset } = useStore()
  useEffect(() => {
    const done = () => { reset(); nav('/signin', { replace: true }) }
    if (supabaseConfigured) signOut().finally(done)
    else done()
  }, [nav, reset])
  return null
}
