import { useEffect, useRef } from 'react'
import type { Behavior, UI } from '../design/Interactive'
import { appPath } from '../design/routes'
import type { DNode } from '../design/types'

/* FinDesk Agent: a working chat on the Agent screen. Answers come from the sample books shown
   across the app, so the figures match what the other screens show. */

export interface Msg { from: 'you' | 'agent'; text: string; link?: { label: string; slug: string } }

const ANSWERS: { re: RegExp; text: string; link?: Msg['link'] }[] = [
  { re: /payments? (up|higher|increase)|why .*payments/i, text: 'Payments are ₹8,45,000 this month, up 12.5% on November. Most of the rise is two things:\n\n• ₹1,80,000 to Kerala Fabrics and Tiruppur Knits for winter stock, paid early to get the 2% discount.\n• ₹65,000 office rent for December and January, paid together.\n\nWithout the early stock payments you would be up about 4%.', link: { label: 'Open Payments', slug: 'accounting-payments' } },
  { re: /\bdue\b|deadline|this week/i, text: 'Due in the next 7 days:\n\n• TDS deposit for December — ₹30,540, by 7 Jan (challan 281 is ready).\n• GSTR-1 for December — 212 invoices, by 11 Jan.\n• GSTR-9 annual return for FY 2025-26 — 31 Dec, prepared by Rahul and waiting for your review.', link: { label: 'Open Due Dates', slug: 'tax-and-compliance-due-dates' } },
  { re: /owe|late|overdue|customers|receivable/i, text: 'Customers owe you ₹12,20,000. The most overdue:\n\n• Trivandrum Retail Hub — ₹1,02,900, 34 days late, no reply to 2 emails.\n• Hotel Coastal Grand — ₹46,600, over 90 days.\n• Kerala Spice Mart — ₹84,500, 61–90 days.\n\nI can send reminders to all six late customers if you like.', link: { label: 'Open Receivables', slug: 'reports-receivables' } },
  { re: /team|help|behind|stuck|sent.?back/i, text: 'Meera needs help most: she is stuck on the ICICI reconciliation because the bank hasn’t sent the December statement for 2 days.\n\nAnu has 2 entries sent back (Orion Textiles bill — wrong GST rate, missing bill). Alvi is on track with GSTR-1, and Rahul and Joel are on schedule.', link: { label: 'Open Work Status', slug: 'review-work-status' } },
  { re: /notice|reply|asmt/i, text: 'Here is a draft reply for the ASMT-10 notice (FY 2024-25):\n\n“The difference of ₹48,200 between GSTR-1 and GSTR-3B is due to credit notes issued in August 2024 that were shown in GSTR-1 but missed in GSTR-3B. They were adjusted in the following month’s return. The reconciliation is attached.”\n\nSuresh & Associates should review it before 1 Jan.', link: { label: 'Open Notices', slug: 'tax-and-compliance-notices' } },
  { re: /reconcil/i, text: 'HDFC ••4521 is 92% matched — ₹18,590 left to explain (3 items, Anu is on it). ICICI ••8830 is fully matched. SBI OD ••6617 is behind at 64% — Rahul is waiting on the bank statement.', link: { label: 'Open Reconciliation', slug: 'banking-reconciliation' } },
  { re: /(?<!petty )cash|forecast/i, text: 'Cash forecast for January: you start with ₹51.1L across 3 banks. Expected in: ₹9.8L from customers. Expected out: ₹7.4L to vendors, ₹4.7L salaries and ₹30,540 TDS. You should end January around ₹48.4L.', link: { label: 'Open Cash Flow', slug: 'reports-cash-flow' } },
  { re: /itc|input tax|risk/i, text: '₹27,600 of ITC is on hold. Two vendors haven’t filed: Sunrise Plastics (₹8,640) and Lakshmi Agencies (₹11,520), and Coastal Logistics differs by ₹7,440. I can remind them today.', link: { label: 'Open GST', slug: 'tax-and-compliance-gst' } },
  { re: /p&l|profit|last year/i, text: 'Profit so far this year is ₹41,17,000, up 29% on the same period last year. Sales grew 15.6%, while expenses grew 10%. Net margin is 18.2%, up from 16.1%.', link: { label: 'Open Profit & Loss', slug: 'reports-profit-and-loss' } },
  { re: /bills? over|lakh/i, text: 'Bills over ₹1 lakh this month:\n\n• Kerala Fabrics — ₹1,26,000 (KF/2302)\n• Orion Textiles — ₹96,000 is just under, sent back\n• Metro Packaging — ₹42,480 waiting approval\n\nOnly Kerala Fabrics is over ₹1 lakh; it’s approved and unpaid.', link: { label: 'Open Purchases', slug: 'accounting-purchases' } },
  { re: /checklist|month.?end/i, text: 'Month-end checklist for December:\n\n✓ Bank feeds synced\n✓ Depreciation posted\n• 14 entries waiting for your approval\n• HDFC reconciliation — ₹18,590 left\n• GSTR-1 due 11 Jan\n• TDS deposit due 7 Jan' },
  { re: /approv/i, text: '14 entries are waiting for your approval — ₹1,84,200 in total. 9 look fine; 5 need a look (a missing bill, a rate change and a duplicate check).', link: { label: 'Open To Approve', slug: 'review-to-approve' } },
  { re: /gst/i, text: 'For November you owe ₹35,640 in cash after using ₹1,48,620 of input tax credit. GSTR-3B is filed; GSTR-9 for last year is due 31 Dec.', link: { label: 'Open GST', slug: 'tax-and-compliance-gst' } },
]

/** The written-up answer for one of the big questions, if the question is one of them. */
/** Long replies start at their top, so they read from the first line; short ones just scroll to the end. */
function scrollToNewest(el: HTMLElement | null) {
  if (!el) return
  const last = el.lastElementChild as HTMLElement | null
  const top = last && last.offsetHeight > el.clientHeight - 24 ? last.offsetTop - el.offsetTop - 8 : el.scrollHeight
  el.scrollTo({ top, behavior: 'smooth' })
}

export function curatedAnswer(q: string): Msg | undefined {
  const hit = ANSWERS.find((a) => a.re.test(q))
  return hit && { from: 'agent', text: hit.text, link: hit.link }
}

const AGENT_ICON = (
  <svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z" fill="#1e4634" /><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="#f4a93b" /></svg>
)

function Chat({ msgs, typing, ui, width }: { msgs: Msg[]; typing: boolean; ui: UI; width: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => scrollToNewest(ref.current), [msgs.length, typing])
  return (
    <div ref={ref} className="agent-chat" style={{ position: 'absolute', left: 28, top: 109, width, height: 745 }}>
      {msgs.map((m, i) => (
        <div key={i} className={`agent-msg ${m.from}`}>
          {m.from === 'agent' && <span className="agent-av">{AGENT_ICON}</span>}
          <div className="agent-bubble">
            {m.text.split('\n').map((l, j) => (l ? <p key={j}>{l}</p> : <br key={j} />))}
            {m.link && <button className="agent-link" onClick={() => ui.nav(appPath(m.link!.slug))}>{m.link.label} →</button>}
          </div>
        </div>
      ))}
      {typing && <div className="agent-msg agent"><span className="agent-av">{AGENT_ICON}</span><div className="agent-bubble agent-typing"><i /><i /><i /></div></div>}
    </div>
  )
}

const HIDE_WHEN_CHATTING = new Set(['Welcome', 'Today’s brief', 'Try asking', 'Spacer'])
const textsIn = (n: DNode): string => (n.tx ? n.tx.c : (n.k ?? []).map(textsIn).filter(Boolean).join(' ')).trim()

export function agentBehavior(msgs: Msg[], typing: boolean, ask: (q: string) => void, reset: () => void): Behavior {
  let inputId = ''
  return {
    patch(n, ui) {
      if (n.tx?.c.startsWith('Ask about payments')) inputId = n.i
      if (msgs.length && HIDE_WHEN_CHATTING.has(n.n)) return { patch: { hid: 1 } }
      if (n.n === 'Agent canvas' && msgs.length) return { extra: <Chat msgs={msgs} typing={typing} ui={ui} width={n.w - 56} /> }
      if (n.n === 'Suggestion') {
        const q = n.k?.[0]?.tx?.c ?? ''
        return { className: 'd-btn', props: { role: 'button', onClick: () => ask(q) } }
      }
      // history items in the right-hand panel
      const p = ui.ann.parent.get(n.i)
      if (p && p.w === 272 && n.w === 240 && !n.f?.length && n.k?.some((c) => c.tx)) {
        const q = textsIn(n)
        return { className: 'd-btn', props: { role: 'button', onClick: () => ask(q) } }
      }
      if (n.n === 'Frame' && p?.n === 'List card') {
        const q = n.k?.[0]?.k?.[0]?.tx?.c ?? ''
        return { className: 'd-row d-click', props: { onClick: () => ask(q) } }
      }
      return undefined
    },
    onAction(a, ui) {
      if (/^new chat/i.test(a.label)) { reset(); ui.toast('New chat started'); return true }
      if (a.role.kind === 'icon' && /^send/i.test(a.role.name) || a.node.n === 'Send') {
        const v = ui.value(inputId)
        if (v.trim()) { ask(v); ui.setValue(inputId, '') }
        return true
      }
      if (/^(review|details|31 dec)$/i.test(a.label)) return false
    },
    onEnter(id, v, ui) {
      if (id !== inputId) return
      if (v.trim()) { ask(v); ui.setValue(id, '') }
      return true
    },
  }
}

/* ---- The FinDesk Agent card on the Overview dashboard: answers right inside the card. ---- */

const CARD = '1123:8824'
const CARD_INPUT = '1123:8837'
const CARD_HIDE = new Set(['1123:8831', '1123:8847', '1123:8848', '1123:8849'])

function inCard(id: string, ui: UI) {
  for (let n = ui.ann.byId.get(id); n; n = ui.ann.parent.get(n.i)) if (n.i === CARD) return true
  return false
}

/** Fills a field from the microphone where the browser supports speech input. */
export function listen(ui: UI, inputId: string, onDone: (text: string) => void) {
  const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }
  const Rec = W.SpeechRecognition ?? W.webkitSpeechRecognition
  if (!Rec) { ui.toast('Voice input needs Chrome or Edge — type your question instead'); ui.focus(inputId); return }
  const rec = new Rec()
  rec.lang = 'en-IN'
  rec.interimResults = true
  ui.toast('Listening… ask your question')
  let last = ''
  rec.onresult = (e) => { last = [...e.results].map((r) => r[0].transcript).join(''); ui.setValue(inputId, last) }
  rec.onerror = () => ui.toast('Couldn’t hear that — try again or type it')
  rec.onend = () => { if (last.trim()) onDone(last) }
  rec.start()
}
interface SpeechRec { lang: string; interimResults: boolean; start(): void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> & Iterable<ArrayLike<{ transcript: string }>> }) => void; onerror: () => void; onend: () => void }

function CardChat({ msgs, typing, ui, onClear, w, h }: { msgs: Msg[]; typing: boolean; ui: UI; onClear: () => void; w: number; h: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => scrollToNewest(ref.current), [msgs.length, typing])
  return (
    <div className="agent-card" style={{ position: 'absolute', left: 20, top: 70, width: w - 40, height: h - 146 }}>
      <div ref={ref} className="agent-chat dark">
        {msgs.map((m, i) => (
          <div key={i} className={`agent-msg ${m.from}`}>
            <div className="agent-bubble">
              {m.text.split('\n').map((l, j) => (l ? <p key={j}>{l}</p> : <br key={j} />))}
              {m.link && <button className="agent-link" onClick={() => ui.nav(appPath(m.link!.slug))}>{m.link.label} →</button>}
            </div>
          </div>
        ))}
        {typing && <div className="agent-msg agent"><div className="agent-bubble agent-typing"><i /><i /><i /></div></div>}
      </div>
      <div className="agent-card-foot">
        <button onClick={onClear}>Clear chat</button>
        <button onClick={() => ui.nav(appPath('agent'))}>Open full chat →</button>
      </div>
    </div>
  )
}

export function dashAgentBehavior(msgs: Msg[], typing: boolean, ask: (q: string) => void, reset: () => void): Behavior {
  const send = (ui: UI) => {
    const v = ui.value(CARD_INPUT)
    if (!v.trim()) { ui.focus(CARD_INPUT); ui.toast('Type a question first'); return }
    ask(v); ui.setValue(CARD_INPUT, '')
  }
  return {
    patch(n, ui) {
      if (msgs.length && CARD_HIDE.has(n.i)) return { patch: { hid: 1 } }
      if (n.i === CARD && msgs.length) return { extra: <CardChat msgs={msgs} typing={typing} ui={ui} onClear={reset} w={n.w} h={n.h} /> }
      if (n.i === '1123:8842') return { className: 'd-btn', props: { role: 'button', 'aria-label': 'Send', onClick: (e: React.MouseEvent) => { e.stopPropagation(); send(ui) } } }
      if (n.i === '1123:8839') return { className: 'd-icon', props: { role: 'button', 'aria-label': 'Speak', onClick: (e: React.MouseEvent) => { e.stopPropagation(); listen(ui, CARD_INPUT, (t) => { ask(t); ui.setValue(CARD_INPUT, '') }) } } }
      if (n.i === '1123:8834') return { className: 'd-icon', props: { role: 'button', 'aria-label': 'New chat', onClick: (e: React.MouseEvent) => { e.stopPropagation(); reset(); ui.focus(CARD_INPUT) } } }
      return undefined
    },
    onAction(a, ui) {
      if (!inCard(a.node.i, ui)) return
      if (a.role.kind === 'input') return
      if (/\?$/.test(a.label.trim())) { ask(a.label.trim()); return true }
    },
    onEnter(id, v, ui) {
      if (id !== CARD_INPUT) return
      if (v.trim()) { ask(v); ui.setValue(id, '') }
      return true
    },
  }
}
