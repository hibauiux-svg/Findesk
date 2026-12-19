import { useEffect, useRef } from 'react'
import type { Behavior, UI } from '../design/Interactive'
import { appPath } from '../design/routes'
import type { DNode } from '../design/types'
import { Chips, Visual, type Viz } from './agent-viz'
import { LISTENING, toggleListening } from './voice'
import { AttCards, attachMenu, PendingChips, type Att } from './attach'
import { appDocs } from './agent-brain'

/* FinDesk Agent: a working chat on the Agent screen. Answers come from the sample books shown
   across the app, so the figures match what the other screens show. */

export interface Msg { from: 'you' | 'agent'; text: string; files?: Att[]; link?: { label: string; slug: string }; viz?: Viz[]; chips?: string[] }

const ANSWERS: { re: RegExp; text: string; link?: Msg['link']; viz?: Viz[]; chips?: string[] }[] = [
  { re: /payments? (up|higher|increase)|why .*payments/i, text: 'Payments are ₹8,45,000 this month, up 12.5% on November. Most of the rise is two things:\n\n• ₹1,80,000 to Kerala Fabrics and Tiruppur Knits for winter stock, paid early to get the 2% discount.\n• ₹65,000 office rent for December and January, paid together.\n\nWithout the early stock payments you would be up about 4%.', link: { label: 'Open Payments', slug: 'accounting-payments' }, viz: [
    { kind: 'kpis', items: [{ label: 'Paid out in December', value: '₹8,45,000', sub: '▲ 12.5% on November', tone: 'warn' }, { label: 'Without early stock payments', value: 'about +4%', sub: 'normal for December', tone: 'good' }] },
    { kind: 'bars', title: 'What pushed payments up', items: [
      { label: 'Winter stock, paid early', value: 180000, display: '₹1,80,000', sub: 'Kerala Fabrics and Tiruppur Knits · 2% discount', ask: 'Tell me about Kerala Fabrics' },
      { label: 'Rent for Dec + Jan', value: 65000, display: '₹65,000', sub: 'paid together', ask: 'TDS on rent' },
    ] },
  ], chips: ['Biggest payment this month', 'How many payments are scheduled?'] },
  { re: /\bdue\b|deadline|this week/i, text: 'Due in the next 7 days:\n\n• TDS deposit for December — ₹30,540, by 7 Jan (challan 281 is ready).\n• GSTR-1 for December — 212 invoices, by 11 Jan.\n• GSTR-9 annual return for FY 2025-26 — 31 Dec, prepared by Rahul and waiting for your review.', link: { label: 'Open Due Dates', slug: 'tax-and-compliance-due-dates' }, viz: [
    { kind: 'rows', title: 'Coming up', items: [
      { title: 'GSTR-9 annual return', sub: 'FY 2025-26 · prepared by Rahul, waiting for your review', status: '31 Dec', tone: 'bad', slug: 'tax-and-compliance-due-dates' },
      { title: 'TDS deposit · December', sub: 'Challan 281 is ready', amount: '₹30,540', status: '7 Jan', tone: 'warn', slug: 'tax-and-compliance-tds' },
      { title: 'GSTR-1 · December', sub: '212 sales invoices', status: '11 Jan', tone: 'info', ask: 'GSTR-1 status' },
    ] },
  ], chips: ['Any notices?', 'What is the GST to pay?'] },
  { re: /owe|late|overdue|customers|receivable/i, text: 'Customers owe you ₹12,20,000. These three are the most overdue:\n\n• Trivandrum Retail Hub — ₹1,02,900, 34 days late, no reply to 2 emails.\n• Hotel Coastal Grand — ₹46,600, over 90 days.\n• Kerala Spice Mart — ₹84,500, 61–90 days.\n\nI can send reminders to all six late customers if you like.', link: { label: 'Open Receivables', slug: 'reports-receivables' }, viz: [
    { kind: 'kpis', items: [{ label: 'Customers owe you', value: '₹12,20,000', sub: 'still to collect', tone: 'warn' }, { label: 'Late customers', value: '6', sub: 'reminders ready', tone: 'bad' }] },
    { kind: 'bars', title: 'Most overdue', items: [
      { label: 'Trivandrum Retail Hub', value: 102900, display: '₹1,02,900', sub: '34 days late · no reply to 2 emails', tone: 'bad', ask: 'Trivandrum Retail Hub' },
      { label: 'Kerala Spice Mart', value: 84500, display: '₹84,500', sub: '61–90 days', tone: 'bad', ask: 'Kerala Spice Mart' },
      { label: 'Hotel Coastal Grand', value: 46600, display: '₹46,600', sub: 'over 90 days · disputed rate', tone: 'bad', ask: 'Hotel Coastal Grand' },
    ] },
  ], chips: ['How many invoices are overdue?', 'Receivables chart'] },
  { re: /bank (balance|accounts?)|cash at bank|across 3 bank|net cash|how much (money|cash) do (i|we) have|balances?$/i, text: 'You have ₹50,60,900 at the bank today. After the SBI overdraft and the card bill, your net cash position is ₹42,22,250.', link: { label: 'Open Bank Accounts', slug: 'banking-bank-accounts' }, viz: [
    { kind: 'kpis', items: [{ label: 'Cash at bank', value: '₹50,60,900', sub: 'HDFC + ICICI', tone: 'good' }, { label: 'Net cash position', value: '₹42,22,250', sub: 'after overdraft and card', tone: 'info' }] },
    { kind: 'bars', title: 'By account', items: [
      { label: 'HDFC ••4521', value: 3842600, display: '₹38,42,600', sub: 'Books ₹38,24,010 · ₹18,590 to reconcile', tone: 'good', ask: 'HDFC' },
      { label: 'ICICI ••8830', value: 1218300, display: '₹12,18,300', sub: 'Matches the books', tone: 'good', ask: 'ICICI balance' },
      { label: 'SBI overdraft', value: -840000, display: '−₹8,40,000', sub: '34% of the ₹25,00,000 limit used', tone: 'bad', ask: 'SBI overdraft' },
      { label: 'HDFC card', value: -46850, display: '−₹46,850', sub: 'due 5 Jan', tone: 'warn' },
      { label: 'Petty cash', value: 48200, display: '₹48,200', tone: 'info' },
    ] },
    { kind: 'bars', title: 'December · money in vs out', items: [{ label: 'In', value: 1620000, display: '₹16,20,000', tone: 'good' }, { label: 'Out', value: 984600, display: '₹9,84,600', tone: 'warn' }] },
  ], chips: ['Reconciliation status', 'Cash forecast for January'] },
  { re: /reconcil/i, text: 'HDFC ••4521 is 92% matched — ₹18,590 left to explain (3 items, Anu is on it). ICICI ••8830 is fully matched. SBI OD ••6617 is behind at 64% — Rahul is waiting on the bank statement.', link: { label: 'Open Reconciliation', slug: 'banking-reconciliation' }, viz: [
    { kind: 'progress', title: 'Bank reconciliation', items: [
      { label: 'HDFC ••4521', pct: 92, display: '92%', sub: '₹18,590 left · 3 items · Anu', ask: 'HDFC' },
      { label: 'ICICI ••8830', pct: 100, display: '100%', sub: 'Fully matched', ask: 'ICICI balance' },
      { label: 'SBI OD ••6617', pct: 64, display: '64%', sub: 'Waiting on bank statement · Rahul', tone: 'bad', ask: 'SBI overdraft' },
    ] },
  ], chips: ['Bank balance', 'How many receipts are not matched?'] },
  { re: /team|help|behind|stuck|sent.?back/i, text: 'Meera needs help most: she is stuck on the ICICI reconciliation because the bank hasn’t sent the December statement for 2 days.\n\nAnu has 2 entries sent back (Orion Textiles bill — wrong GST rate, missing bill). Alvi is on track with GSTR-1, and Rahul and Joel are on schedule.', link: { label: 'Open Work Status', slug: 'review-work-status' }, viz: [
    { kind: 'progress', title: 'Team progress · November', items: [
      { label: 'Meera · Bank reco ICICI', pct: 44, display: '4 of 9', sub: 'Stuck — no December statement for 2 days', tone: 'bad', ask: 'Who is Meera?' },
      { label: 'Alvi · GSTR-1', pct: 25, display: 'Step 1 of 4', sub: 'On track · due 11 Dec', ask: 'Who is Alvi?' },
      { label: 'Rahul · TDS payment', pct: 25, display: 'Step 1 of 4', sub: 'On schedule · due 7 Dec', ask: 'Who is Rahul?' },
      { label: 'Anu · Purchase entries', pct: 70, display: '7 of 10', sub: '2 entries sent back', ask: 'Who is Anu?' },
      { label: 'Joel · Expense entries', pct: 100, display: '8 of 8', sub: 'All submitted', ask: 'Who is Joel?' },
    ] },
  ], chips: ['What was sent back?', 'Orion Textiles'] },
  { re: /notice|reply|asmt/i, text: 'Here is a draft reply for the ASMT-10 notice (FY 2024-25):\n\n“The difference of ₹48,200 between GSTR-1 and GSTR-3B is due to credit notes issued in August 2024 that were shown in GSTR-1 but missed in GSTR-3B. They were adjusted in the following month’s return. The reconciliation is attached.”\n\nSuresh & Associates should review it before 1 Jan.', link: { label: 'Open Notices', slug: 'tax-and-compliance-notices' }, viz: [
    { kind: 'kpis', items: [{ label: 'ASMT-10 difference', value: '₹48,200', sub: 'GSTR-1 vs GSTR-3B', tone: 'bad' }, { label: 'Reply by', value: '1 Jan', sub: 'review with Suresh & Associates', tone: 'warn' }] },
  ], chips: ['What is due this week?', 'GSTR-1 status'] },
  { re: /(?<!petty )cash|forecast/i, text: 'Cash forecast for January: you start with ₹51.1L across 3 banks. Expected in: ₹9.8L from customers. Expected out: ₹7.4L to vendors, ₹4.7L salaries and ₹30,540 TDS. You should end January around ₹48.4L.', link: { label: 'Open Cash Flow', slug: 'reports-cash-flow' }, viz: [
    { kind: 'flow', title: 'January cash, in lakh', items: [
      { label: 'Start', value: 51.1, display: '₹51.1L' }, { label: 'Customers', value: 9.8, display: '+9.8L' }, { label: 'Vendors', value: -7.4, display: '−7.4L' },
      { label: 'Salaries', value: -4.7, display: '−4.7L' }, { label: 'TDS', value: -0.3, display: '−0.3L' }, { label: 'End', value: 48.4, display: '₹48.4L' },
    ] },
  ], chips: ['Bank balance', 'Who owes me the most?'] },
  { re: /itc|input tax|risk/i, text: '₹27,600 of ITC is on hold. Two vendors haven’t filed: Sunrise Plastics (₹8,640) and Lakshmi Agencies (₹11,520), and Coastal Logistics differs by ₹7,440. I can remind them today.', link: { label: 'Open GST', slug: 'tax-and-compliance-gst' }, viz: [
    { kind: 'kpis', items: [{ label: 'ITC on hold', value: '₹27,600', sub: '3 vendors', tone: 'bad' }, { label: 'ITC used in November', value: '₹1,48,620', tone: 'good' }] },
    { kind: 'bars', title: 'ITC at risk by vendor', items: [
      { label: 'Lakshmi Agencies', value: 11520, display: '₹11,520', sub: 'vendor hasn’t filed', tone: 'bad', ask: 'Lakshmi Agencies' },
      { label: 'Sunrise Plastics', value: 8640, display: '₹8,640', sub: 'vendor hasn’t filed', tone: 'bad', ask: 'Sunrise Plastics' },
      { label: 'Coastal Logistics', value: 7440, display: '₹7,440', sub: 'GSTR-2B shows ₹6,840', tone: 'warn', ask: 'Coastal Logistics' },
    ] },
  ], chips: ['What is the GST to pay?', 'Show purchases chart'] },
  { re: /p&l|profit|last year/i, text: 'Profit so far this year is ₹41,17,000, up 29% on the same period last year. Sales grew 15.6%, while expenses grew 10%. Net margin is 18.2%, up from 16.1%.', link: { label: 'Open Profit & Loss', slug: 'reports-profit-and-loss' }, viz: [
    { kind: 'kpis', items: [{ label: 'Profit this year', value: '₹41,17,000', sub: '▲ 29% on last year', tone: 'good' }, { label: 'Net margin', value: '18.2%', sub: 'from 16.1%', tone: 'good' }] },
    { kind: 'bars', title: 'Growth on last year', items: [
      { label: 'Profit', value: 29, display: '+29%', tone: 'good' }, { label: 'Sales', value: 15.6, display: '+15.6%', tone: 'info' }, { label: 'Expenses', value: 10, display: '+10%', tone: 'warn' },
    ] },
  ], chips: ['Balance sheet total assets', 'Largest expense'] },
  { re: /bills? over|lakh/i, text: 'Bills over ₹1 lakh this month:\n\n• Kerala Fabrics — ₹1,26,000 (KF/2302)\n• Orion Textiles — ₹96,000 is just under, sent back\n• Metro Packaging — ₹42,480 waiting approval\n\nOnly Kerala Fabrics is over ₹1 lakh; it’s approved and unpaid.', link: { label: 'Open Purchases', slug: 'accounting-purchases' }, viz: [
    { kind: 'bars', title: 'Biggest bills this month', note: '₹1 lakh line', items: [
      { label: 'Kerala Fabrics', value: 126000, display: '₹1,26,000', sub: 'KF/2302 · approved, unpaid', tone: 'warn', ask: 'Kerala Fabrics' },
      { label: 'Orion Textiles', value: 96000, display: '₹96,000', sub: 'sent back', tone: 'bad', ask: 'Orion Textiles' },
      { label: 'Metro Packaging', value: 42480, display: '₹42,480', sub: 'waiting approval', tone: 'info', ask: 'Metro Packaging' },
    ] },
  ], chips: ['How many purchase bills are overdue?', 'Biggest bill this month'] },
  { re: /checklist|month.?end/i, text: 'Month-end checklist for December:\n\n✓ Bank feeds synced\n✓ Depreciation posted\n• 14 entries waiting for your approval\n• HDFC reconciliation — ₹18,590 left\n• GSTR-1 due 11 Jan\n• TDS deposit due 7 Jan', viz: [
    { kind: 'checks', title: 'December close', items: [
      { label: 'Bank feeds synced', done: true }, { label: 'Depreciation posted', done: true }, { label: '14 entries to approve', done: false },
      { label: 'HDFC reconciliation · ₹18,590 left', done: false }, { label: 'GSTR-1 · due 11 Jan', done: false }, { label: 'TDS deposit · due 7 Jan', done: false },
    ] },
  ], chips: ['What is waiting for approval?', 'Reconciliation status'] },
  { re: /approv/i, text: '14 entries are waiting for your approval — ₹1,84,200 in total. 9 look fine; 5 need a look (a missing bill, a rate change and a duplicate check).', link: { label: 'Open To Approve', slug: 'review-to-approve' }, viz: [
    { kind: 'kpis', items: [{ label: 'Waiting for you', value: '14 entries', sub: '₹1,84,200', tone: 'warn' }] },
    { kind: 'split', title: 'What the Agent found', items: [{ label: 'Look fine', value: 9, display: '9', tone: 'good' }, { label: 'Need a look', value: 5, display: '5', tone: 'bad' }] },
  ], chips: ['Orion Textiles', 'Meridian Traders'] },
  { re: /gst/i, text: 'For November you owe ₹35,640 in cash after using ₹1,48,620 of input tax credit. GSTR-3B is filed; GSTR-9 for last year is due 31 Dec.', link: { label: 'Open GST', slug: 'tax-and-compliance-gst' }, viz: [
    { kind: 'kpis', items: [{ label: 'GST to pay · Nov', value: '₹35,640', sub: 'in cash', tone: 'warn' }, { label: 'Credit used', value: '₹1,48,620', sub: 'input tax credit', tone: 'good' }] },
    { kind: 'rows', items: [
      { title: 'GSTR-3B · November', status: 'Filed', slug: 'tax-and-compliance-filing-history' },
      { title: 'GSTR-9 · FY 2025-26', status: 'Due 31 Dec', tone: 'bad', slug: 'tax-and-compliance-due-dates' },
    ] },
  ], chips: ['Vendors with ITC at risk', 'GSTR-1 status'] },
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
  if (!hit) return
  // the charts carry the list, so the words keep only the summary
  const text = hit.viz ? hit.text.split('\n').filter((l) => !/^\s*(•|✓)/.test(l)).join('\n').replace(/:(\n|$)/g, '.$1').replace(/\n{3,}/g, '\n\n').trim() : hit.text
  return { from: 'agent', text, link: hit.link, viz: hit.viz, chips: hit.chips }
}

/** A reply: its words, then its charts and figures, the screen it came from and follow-up questions. */
function Body({ m, ui, ask, last }: { m: Msg; ui: UI; ask: (q: string) => void; last: boolean }) {
  const open = (slug: string) => ui.nav(appPath(slug))
  return (
    <>
      {m.files?.length ? <AttCards files={m.files} /> : null}
      {m.text && m.text.split('\n').map((l, j) => (l ? <p key={j}>{l}</p> : <br key={j} />))}
      {m.viz?.map((v, j) => <Visual key={j} v={v} ask={ask} open={open} />)}
      {m.link && <button className="agent-link" onClick={() => open(m.link!.slug)}>{m.link.label} →</button>}
      {last && m.chips?.length ? <Chips items={m.chips} ask={ask} /> : null}
    </>
  )
}

const AGENT_ICON = (
  <svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z" fill="#1e4634" /><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="#f4a93b" /></svg>
)

function Chat({ msgs, typing, ui, width, height, ask }: { msgs: Msg[]; typing: boolean; ui: UI; width: number; height: number; ask: (q: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => scrollToNewest(ref.current), [msgs.length, typing])
  return (
    <div ref={ref} className="agent-chat" style={{ position: 'absolute', left: 28, top: 109, width, height }}>
      {msgs.map((m, i) => (
        <div key={i} className={`agent-msg ${m.from}`}>
          {m.from === 'agent' && <span className="agent-av">{AGENT_ICON}</span>}
          <div className={`agent-bubble${m.viz?.length ? ' wide' : ''}`}><Body m={m} ui={ui} ask={ask} last={i === msgs.length - 1} /></div>
        </div>
      ))}
      {typing && <div className="agent-msg agent"><span className="agent-av">{AGENT_ICON}</span><div className="agent-bubble agent-typing"><i /><i /><i /></div></div>}
    </div>
  )
}

const HIDE_WHEN_CHATTING = new Set(['Welcome', 'Today’s brief', 'Try asking', 'Spacer'])
const textsIn = (n: DNode): string => (n.tx ? n.tx.c : (n.k ?? []).map(textsIn).filter(Boolean).join(' ')).trim()

const AGENT_MIC = '1123:25429'
const AGENT_PLUS = '1123:25426'
const AGENT_INPUT_FRAME = '1123:25425'

/** Files waiting to go with the next question, and how to add or drop them. */
export interface Attach { files: Att[]; add: (a: Att[]) => void; remove: (id: string) => void }

/** The + button in the question box: opens the attach menu. */
function plusButton(ui: UI, n: DNode, att: Attach, focusId: string) {
  const open = (el: HTMLElement) => {
    if (att.files.length >= 5) { ui.toast('Up to 5 files at a time'); return }
    attachMenu(el, n, ui, (a) => { att.add(a); ui.focus(focusId) }, appDocs)
  }
  return {
    className: 'd-icon',
    props: {
      role: 'button', tabIndex: 0, 'aria-label': 'Attach a file', title: 'Attach a file',
      onClick: (e: React.MouseEvent) => { e.stopPropagation(); open(e.currentTarget as HTMLElement) },
      onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); open(e.currentTarget as HTMLElement) } },
    },
  }
}

/** The mic: tap to talk, tap again to stop. It pulses while listening. */
function micButton(ui: UI, inputId: string, ask: (q: string) => void) {
  const on = !!inputId && ui.value(LISTENING) === inputId
  return {
    className: `d-icon d-mic${on ? ' d-mic-on' : ''}`,
    props: {
      role: 'button', tabIndex: 0, 'aria-pressed': on, 'aria-label': on ? 'Stop listening' : 'Ask by voice', title: on ? 'Listening… tap to stop' : 'Ask by voice',
      onClick: (e: React.MouseEvent) => { e.stopPropagation(); toggleListening(ui, inputId, (t) => { ask(t); ui.setValue(inputId, '') }) },
      onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggleListening(ui, inputId, (t) => { ask(t); ui.setValue(inputId, '') }) } },
    },
  }
}

export function agentBehavior(msgs: Msg[], typing: boolean, ask: (q: string) => void, reset: () => void, att: Attach): Behavior {
  let inputId = ''
  return {
    patch(n, ui) {
      if (n.tx?.c.startsWith('Ask about payments')) inputId = n.i
      if (n.i === AGENT_MIC) return micButton(ui, inputId || '1123:25428', ask)
      if (n.i === AGENT_PLUS) return plusButton(ui, n, att, inputId || '1123:25428')
      if (n.i === AGENT_INPUT_FRAME) return { patch: { cl: undefined }, extra: <PendingChips files={att.files} remove={att.remove} /> }
      if (msgs.length && HIDE_WHEN_CHATTING.has(n.n)) return { patch: { hid: 1 } }
      if (n.n === 'Agent canvas' && msgs.length) {
        // the chat fills the space down to the question box
        const has = (x: DNode): boolean => !!x.tx?.c.startsWith('Ask about payments') || !!x.k?.some(has)
        const box = n.k?.find((c) => !c.hid && has(c))
        const height = (box ? box.y : n.h - 120) - 109 - 14
        return { extra: <Chat msgs={msgs} typing={typing} ui={ui} width={n.w - 56} height={height} ask={ask} /> }
      }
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
        if (v.trim() || att.files.length) { ask(v); ui.setValue(inputId, '') }
        return true
      }
      if (/^(review|details|31 dec)$/i.test(a.label)) return false
    },
    onEnter(id, v, ui) {
      if (id !== inputId) return
      if (v.trim() || att.files.length) { ask(v); ui.setValue(id, '') }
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

function CardChat({ msgs, typing, ui, onClear, w, h, ask }: { msgs: Msg[]; typing: boolean; ui: UI; onClear: () => void; w: number; h: number; ask: (q: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => scrollToNewest(ref.current), [msgs.length, typing])
  return (
    <div className="agent-card" style={{ position: 'absolute', left: 20, top: 70, width: w - 40, height: h - 146 }}>
      <div ref={ref} className="agent-chat dark">
        {msgs.map((m, i) => (
          <div key={i} className={`agent-msg ${m.from}`}>
            <div className={`agent-bubble${m.viz?.length ? ' wide' : ''}`}><Body m={m} ui={ui} ask={ask} last={i === msgs.length - 1} /></div>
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

export function dashAgentBehavior(msgs: Msg[], typing: boolean, ask: (q: string) => void, reset: () => void, att: Attach): Behavior {
  const send = (ui: UI) => {
    const v = ui.value(CARD_INPUT)
    if (!v.trim() && !att.files.length) { ui.focus(CARD_INPUT); ui.toast('Type a question first'); return }
    ask(v); ui.setValue(CARD_INPUT, '')
  }
  return {
    patch(n, ui) {
      if (msgs.length && CARD_HIDE.has(n.i)) return { patch: { hid: 1 } }
      if (n.i === CARD && msgs.length) return { extra: <CardChat msgs={msgs} typing={typing} ui={ui} onClear={reset} w={n.w} h={n.h} ask={ask} /> }
      if (n.i === '1123:8842') return { className: 'd-btn', props: { role: 'button', 'aria-label': 'Send', onClick: (e: React.MouseEvent) => { e.stopPropagation(); send(ui) } } }
      if (n.i === '1123:8839') return micButton(ui, CARD_INPUT, ask)
      if (n.i === '1123:8834') return plusButton(ui, n, att, CARD_INPUT)
      if (n.i === '1123:8832') return { patch: { cl: undefined }, extra: <PendingChips files={att.files} remove={att.remove} dark /> }
      return undefined
    },
    onAction(a, ui) {
      if (!inCard(a.node.i, ui)) return
      if (a.role.kind === 'input') return
      if (/\?$/.test(a.label.trim())) { ask(a.label.trim()); return true }
    },
    onEnter(id, v, ui) {
      if (id !== CARD_INPUT) return
      if (v.trim() || att.files.length) { ask(v); ui.setValue(id, '') }
      return true
    },
  }
}
