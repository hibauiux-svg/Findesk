import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { combine, InteractiveScreen, topBarBehavior, type Behavior } from '../design/Interactive'
import { useScreen } from '../design/ScreenView'
import { SCREENS } from '../design/routes'
import type { Override } from '../design/render'
import type { DNode, ScreenData } from '../design/types'
import { useStore } from '../store'
import { agentBehavior, dashAgentBehavior, type Attach, type Msg } from './agent'
import { agentReply, fileReply } from './agent-brain'
import type { Att } from './attach'
import { speak, takeVoiceFlag } from './voice'
import { dashboardBehavior } from './dashboard'
import { kpiBehavior, reconciliationBehavior, statementBehavior, tdsBehavior } from './review'
import { invitedTeam, teamBehavior } from './team'
import './app.css'

/** Replace a text layer's content, keeping its style (multi-style texts take one string per style run). */
export function setText(n: DNode, ...parts: string[]): Override {
  const t = n.tx!
  if (parts.length === 1 || t.seg.length <= 1) {
    const c = parts.join('')
    return { patch: { tx: { ...t, c, seg: t.seg.slice(0, 1).map((s) => ({ ...s, s: 0, e: c.length })) } } }
  }
  let pos = 0
  const seg = t.seg.slice(0, parts.length).map((s, i) => { const out = { ...s, s: pos, e: pos + parts[i].length }; pos += parts[i].length; return out })
  return { patch: { tx: { ...t, c: parts.join(''), seg } } }
}

const firstName = (name?: string) => (name ?? '').trim().split(/\s+/)[0]
export function greeting(d = new Date()) {
  const h = d.getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

/** Personal touches on every app screen: greeting with the signed-in person's first name. */
function personalBehavior(name: string | undefined): Behavior {
  const first = firstName(name)
  return {
    patch(n) {
      const c = n.tx?.c
      if (!c) return
      if (/^Good (morning|afternoon|evening), Priya$/.test(c)) return setText(n, `${greeting()}, ${first || 'Priya'}`)
      if (first && c === 'How can we help, Priya?') return setText(n, `How can we help, ${first}?`)
    },
  }
}

/** The Agent screen fits one window like the dashboard: the empty space above the question box shrinks so
    nothing needs scrolling (the conversation itself scrolls inside the chat). */
const fitted = new WeakMap<ScreenData, ScreenData>()
function fitAgent(data: ScreenData): ScreenData {
  const hit = fitted.get(data)
  if (hit) return hit
  const cut = data.tree.h - 1024
  const spacer = (n: DNode): DNode | undefined => n.n === 'Spacer' ? n : n.k?.map(spacer).find(Boolean)
  const sp = spacer(data.tree)
  if (cut <= 0 || !sp) return data
  // The Agent page always fits the window (it never scrolls): the spacer above the input gives up its height,
  // and if that is not enough it goes away with its gap and the canvas's top and bottom padding shrink evenly.
  // What follows in a column moves up, and full-height panels beside it (the chat history) shrink with it.
  const walk = (n: DNode): DNode => {
    const holds = n.k?.find((c) => spacer(c) === sp)
    if (!holds) return n
    if (holds === sp) {
      const gap = n.L?.m === 'V' ? n.L.g : 0
      if (sp.h >= cut) {
        return { ...n, h: n.h - cut, k: n.k!.map((c) => c === sp ? { ...c, h: c.h - cut } : c.y > sp.y ? { ...c, y: c.y - cut } : c) }
      }
      const pad = (cut - sp.h - gap) / 2
      return {
        ...n, h: n.h - cut,
        k: n.k!.map((c) => c === sp ? { ...c, h: 0, hid: 1 as const } : { ...c, y: c.y - pad - (c.y > sp.y ? sp.h + gap : 0) }),
      }
    }
    const k = n.k!.map((c) => {
      if (c === holds) return walk(c)
      if (n.L?.m === 'V' && c.y > holds.y) return { ...c, y: c.y - cut }
      if (n.L?.m === 'H' && c.h >= n.h - 1) return { ...c, h: c.h - cut }
      return c
    })
    return { ...n, h: n.h - cut, k }
  }
  const out = { ...data, tree: { ...walk(data.tree), h: data.tree.h - cut } }
  fitted.set(data, out)
  return out
}

export function AppPage() {
  const { slug = 'overview' } = useParams()
  const known = SCREENS.some((s) => s.slug === slug)
  const data = useScreen(known ? slug : 'overview')
  const { state } = useStore()
  const [params, setParams] = useSearchParams()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [typing, setTyping] = useState(false)
  const [pending, setPending] = useState<Att[]>([])
  const pendingRef = useRef(pending)
  pendingRef.current = pending
  const info = SCREENS.find((s) => s.slug === slug)

  useEffect(() => { document.title = `${info?.title ?? 'Overview'} · FinDesk` }, [info])
  useEffect(() => setPending([]), [slug])

  const ask = useMemo(() => (q: string) => {
    const files = pendingRef.current
    if (!q.trim() && !files.length) return
    setPending([])
    setMsgs((m) => [...m, { from: 'you', text: q.trim(), files: files.length ? files : undefined }])
    setTyping(true)
    const wait = new Promise((r) => window.setTimeout(r, 700))
    ;(files.length ? fileReply(q.trim(), files) : agentReply(q))
      .catch((): Msg => ({ from: 'agent', text: 'Sorry, I couldn’t read your books just now. Please try again.' }))
      .then(async (m) => { const spoken = takeVoiceFlag(); await wait; setTyping(false); setMsgs((ms) => [...ms, m]); if (spoken) speak(m.text) })
  }, [])

  // Questions sent from other screens (/app/agent?q=…)
  const q = params.get('q')
  const askedFromLink = useRef('')
  useEffect(() => {
    if (slug === 'agent' && q && askedFromLink.current !== q) { askedFromLink.current = q; ask(q); setParams({}, { replace: true }) }
  }, [slug, q, ask, setParams])

  const att = useMemo<Attach>(() => ({
    files: pending,
    add: (a) => setPending((p) => [...p, ...a].slice(0, 5)),
    remove: (id) => setPending((p) => p.filter((f) => f.id !== id)),
  }), [pending])

  const team = useMemo(() => invitedTeam(state.invites), [state.invites])
  const behavior = useMemo(() => combine(
    topBarBehavior,
    personalBehavior(state.user?.name),
    teamBehavior(team),
    slug === 'overview' ? kpiBehavior() : undefined,
    slug === 'banking-reconciliation' ? reconciliationBehavior() : undefined,
    slug === 'banking-bank-statement' ? statementBehavior() : undefined,
    slug === 'tax-and-compliance-tds' ? tdsBehavior() : undefined,
    slug === 'agent' ? agentBehavior(msgs, typing, ask, () => setMsgs([]), att) : undefined,
    slug === 'overview' ? dashAgentBehavior(msgs, typing, ask, () => setMsgs([]), att) : undefined,
    slug === 'overview' ? dashboardBehavior(team) : undefined,
  ), [state.user?.name, team, slug, msgs, typing, ask, att])

  if (!known) return <Navigate to="/app/overview" replace />
  if (!data) return null
  return <InteractiveScreen key={slug} data={slug === 'agent' ? fitAgent(data) : data} kind="app" behavior={behavior} title={info?.title} scrollKey={slug} />
}

/* ---- Loading ---- */
export function LoadingPage() {
  const data = useScreen('loading')
  const nav = useNavigate()
  const loc = useLocation()
  const { state } = useStore()
  const [step, setStep] = useState(0)
  useEffect(() => {
    document.title = 'Preparing your workspace · FinDesk'
    const t1 = window.setTimeout(() => setStep(1), 900)
    const t2 = window.setTimeout(() => setStep(2), 1800)
    const t3 = window.setTimeout(() => nav('/app/overview', { replace: true }), 3000)
    return () => { [t1, t2, t3].forEach(clearTimeout) }
  }, [nav])
  const joining = (loc.state as { joining?: boolean } | null)?.joining
  const steps = ['Step 1 of 3 · Role', 'Step 2 of 3 · Organization', 'Step 3 of 3 · Done']
  const behavior = useMemo<Behavior>(() => ({
    patch(n) {
      if (n.n === 'Progress' && n.t === 'RECTANGLE') return { replace: (box) => <div style={{ ...box, width: undefined }} className="load-fill" /> }
      if (n.n === 'Step count') return setText(n, steps[step])
      if (n.n === 'Title' && joining) return setText(n, 'Joining your team')
      const c = n.tx?.c
      if (c === 'Arc Traders Pvt Ltd' && state.org?.name) return setText(n, state.org.name)
      if (c === 'Finance Manager' && state.role) return setText(n, state.role)
      if (c === '3 Members' && state.invites.length) return setText(n, `${state.invites.length + 1} Members`)
    },
  }), [step, joining, state.org?.name, state.role, state.invites.length])
  if (!data) return null
  return <InteractiveScreen data={data} kind="fit" behavior={behavior} />
}

export const PAGE_TITLES: Record<string, string> = {
  'onb-create-account': 'Create your account',
  'onb-role': 'Your role',
  'onb-organization': 'Organization profile',
  'onb-team': 'Invite your team',
  'onb-invited': 'Join your team',
}

export function DesignPage({ slug, behavior }: { slug: string; behavior?: Behavior }) {
  const data = useScreen(slug)
  useEffect(() => { document.title = `${PAGE_TITLES[slug] ?? 'FinDesk'} · FinDesk` }, [slug])
  if (!data) return null
  return <InteractiveScreen data={data} kind="fit" behavior={behavior} />
}
