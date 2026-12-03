import { useState } from 'react'
import { useStore } from '../store'
import AgentPanel from './AgentPanel'
import Drawer, { type DrawerRow } from './Drawer'
import { Ic } from './icons'
import Shell from './Shell'

type Status = 'Overdue' | 'Requested' | 'Received' | 'Needs correction' | 'Ready'
interface Client {
  id: string
  name: string
  filing: string
  missing: string
  due: string
  dueNote: string
  status: Status
  ready: number
  reminders: number
  lastReminder: string
}

const CLIENTS: Client[] = [
  { id: 'c1', name: 'Meridian Traders', filing: 'GSTR-3B · Nov', missing: 'Bank statement (14–30 Nov)', due: '5 Dec', dueNote: 'Overdue 2 days', status: 'Overdue', ready: 60, reminders: 3, lastReminder: '3 days ago' },
  { id: 'c2', name: 'Orion Textiles', filing: 'GSTR-1 · Nov', missing: '4 purchase bills', due: '8 Dec', dueNote: 'in 5 days', status: 'Requested', ready: 45, reminders: 1, lastReminder: 'yesterday' },
  { id: 'c3', name: 'Sahara Foods', filing: 'TDS · Q3', missing: 'Salary register uploaded', due: '7 Jan', dueNote: 'in 35 days', status: 'Received', ready: 85, reminders: 0, lastReminder: '—' },
  { id: 'c4', name: 'Kochi Spice Co.', filing: 'GSTR-3B · Nov', missing: 'Sales invoices: wrong month', due: '10 Dec', dueNote: 'in 7 days', status: 'Needs correction', ready: 50, reminders: 2, lastReminder: '2 days ago' },
  { id: 'c5', name: 'Blue Lotus Clinic', filing: 'GSTR-3B · Nov', missing: 'Nothing missing', due: '20 Dec', dueNote: 'in 17 days', status: 'Ready', ready: 100, reminders: 0, lastReminder: '—' },
]
const TONE: Record<Status, string> = { Overdue: 'red', Requested: 'blue', Received: 'amber', 'Needs correction': 'red', Ready: 'green' }
const LABEL: Record<Status, string> = { Overdue: 'Overdue', Requested: 'Requested', Received: 'Waiting for review', 'Needs correction': 'Needs correction', Ready: 'Ready to file' }

const RETURNED: DrawerRow[] = [
  { id: 'r1', title: 'Sale · Kochi Spice Co. INV-1051', sub: '“GST rate missing on 2 lines” — returned by your team head', right: '₹1,12,400', tag: { label: 'Returned', tone: 'red' }, actions: [{ label: 'Fix & resubmit', done: 'INV-1051 fixed and sent back for review' }] },
  { id: 'r2', title: 'Purchase · Metro Packaging', sub: '“Attach the bill PDF” — returned by your team head', right: '₹18,900', tag: { label: 'Returned', tone: 'red' }, actions: [{ label: 'Attach & resubmit', done: 'Bill attached and resubmitted' }] },
]
const DRAFTS: DrawerRow[] = [
  { id: 'd1', title: 'Payment · Blue Lotus Clinic', sub: 'Draft · saved 2 days ago', right: '₹22,500', tag: { label: 'Draft', tone: 'gray' }, actions: [{ label: 'Submit for review', done: 'Submitted to your team head' }] },
  { id: 'd2', title: 'Expense · Courier charges', sub: 'Draft · bill attached', right: '₹1,250', tag: { label: 'Draft', tone: 'gray' }, actions: [{ label: 'Submit for review', done: 'Submitted to your team head' }] },
  { id: 'd3', title: 'Purchase · Sahara Foods', sub: 'Draft · ledger not chosen', right: '₹48,200', tag: { label: 'Incomplete', tone: 'amber' }, actions: [{ label: 'Complete', done: 'Opened entry to finish' }] },
]
const UNMATCHED: DrawerRow[] = [
  { id: 'u1', title: 'HDFC ••4521 · NEFT MERIDIAN TRA', sub: 'Best match: Receipt INV-1044', right: '₹1,20,000', tag: { label: '98% match', tone: 'green' }, actions: [{ label: 'Match', done: 'Matched with INV-1044' }, { label: 'Not this', done: 'Kept for manual review' }] },
  { id: 'u2', title: 'HDFC ••4521 · CHQ 004512', sub: 'No entry in books yet', right: '₹36,750', tag: { label: 'Missing entry', tone: 'amber' }, actions: [{ label: 'Create entry', done: 'Draft entry created from bank line' }] },
]

const DEADLINES = [
  { d: '7', m: 'Dec', what: 'TDS payment · Nov', who: 'Sahara Foods', ready: 85, blocker: '' },
  { d: '11', m: 'Dec', what: 'GSTR-1 · Nov', who: 'Orion Textiles', ready: 45, blocker: '4 purchase bills missing' },
  { d: '20', m: 'Dec', what: 'GSTR-3B · Nov', who: 'Meridian Traders', ready: 60, blocker: 'Bank statement overdue' },
]

export default function AccountantDashboard() {
  const { state } = useStore()
  const [fy, setFy] = useState('FY 2026-27')
  const [toast, setToast] = useState('')
  const [clients, setClients] = useState(CLIENTS)
  const [tab, setTab] = useState<'All' | 'Overdue' | 'To review'>('All')
  const [drawer, setDrawer] = useState<'' | 'returned' | 'drafts' | 'unmatched'>('')
  const [returned, setReturned] = useState(RETURNED)
  const [drafts, setDrafts] = useState(DRAFTS)
  const [unmatched, setUnmatched] = useState(UNMATCHED)
  const [reminded, setReminded] = useState<Set<string>>(new Set())

  const first = state.user?.name?.split(' ')[0] || 'there'
  const org = state.org?.name || 'your firm'

  const waiting = clients.filter((c) => c.status === 'Overdue' || c.status === 'Requested' || c.status === 'Needs correction')
  const overdue = clients.filter((c) => c.status === 'Overdue')
  const shown = clients.filter((c) => (tab === 'All' ? true : tab === 'Overdue' ? c.status === 'Overdue' || c.status === 'Needs correction' : c.status === 'Received'))

  function remind(ids: string[]) {
    setClients((cs) => cs.map((c) => (ids.includes(c.id) ? { ...c, reminders: c.reminders + 1, lastReminder: 'just now' } : c)))
    setReminded((r) => new Set([...r, ...ids]))
  }
  function verify(id: string) {
    setClients((cs) => cs.map((c) => (c.id === id ? { ...c, status: 'Ready', ready: 100, missing: 'Nothing missing' } : c)))
    setToast('Marked verified — client is ready to file')
  }

  const answer = (q: string) => {
    const s = q.toLowerCase()
    if (s.includes('haven') || s.includes('waiting') || s.includes('documents')) return `${waiting.length} clients still owe documents: ${waiting.map((c) => `${c.name} (${c.missing})`).join('; ')}. ${overdue.length} ${overdue.length === 1 ? 'is' : 'are'} overdue.`
    if (s.includes('due') || s.includes('deadline') || s.includes('week')) return `Coming up: ${DEADLINES.map((d) => `${d.what} for ${d.who} on ${d.d} ${d.m} (${d.ready}% ready${d.blocker ? `, blocked by ${d.blocker.toLowerCase()}` : ''})`).join('; ')}.`
    if (s.includes('mismatch') || s.includes('gst') || s.includes('orion')) return 'Orion Textiles has 4 purchase bills in your books that aren’t in GSTR-2B yet, worth ₹14,400 of ITC. Most likely the supplier hasn’t filed GSTR-1. I can draft a reminder to them.'
    if (s.includes('remind') || s.includes('draft')) return `Draft: “Hi, this is ${first} from ${org}. We still need your bank statement for 14–30 Nov to file your GSTR-3B by 20 Dec. You can upload it here: findesk.app/u/meridian. Thank you!”`
    if (s.includes('returned') || s.includes('fix')) return `${returned.length} entr${returned.length === 1 ? 'y was' : 'ies were'} returned by your team head: ${returned.map((r) => r.title).join(', ') || 'none'}.`
    return 'I can help with client documents, deadlines, GST mismatches and your entries. Try a suggestion below.'
  }

  return (
    <Shell
      title={
        <>
          My work <span className="sample-tag">Sample data</span>
        </>
      }
      nav={[
        { id: 'work', label: 'My work', icon: Ic.work },
        { id: 'agent', label: 'Agent', icon: Ic.sparkle, badge: 'Ai' },
        { id: 'clients', label: 'Clients', icon: Ic.clients, count: clients.length },
        { id: 'requests', label: 'Requests', icon: Ic.inbox, count: waiting.length },
        { id: 'accounting', label: 'Accounting', icon: Ic.ledger, children: ['Sales', 'Purchases', 'Expenses', 'Chart of Accounts'] },
        { id: 'banking', label: 'Banking', icon: Ic.bank, children: ['Bank accounts', 'Reconciliation'] },
        { id: 'tax', label: 'Tax & Compliance', icon: Ic.tax, children: ['GST', 'TDS', 'Filing calendar'] },
        { id: 'review', label: 'Review', icon: Ic.review, children: ['Submitted by me', 'Returned to me'] },
      ]}
      bottomNav={[
        { id: 'settings', label: 'Settings', icon: Ic.settings },
        { id: 'support', label: 'Support', icon: Ic.support },
      ]}
      fy={fy}
      onFy={setFy}
      notices={[
        { id: 'n1', title: 'Sahara Foods uploaded a file', sub: 'Salary register · waiting for your review', unread: true },
        { id: 'n2', title: 'INV-1051 returned to you', sub: 'GST rate missing on 2 lines', unread: true },
        { id: 'n3', title: `You joined ${org}`, sub: `${state.role || 'Accountant'} · ${clients.length} clients assigned`, unread: false },
      ]}
      addOptions={['Document request', 'Sale', 'Purchase', 'Expense', 'Payment', 'Receipt']}
      searchItems={[
        ...clients.map((c) => ({ kind: 'Client', label: c.name, meta: `${c.filing} · ${LABEL[c.status]}` })),
        { kind: 'Invoice', label: 'INV-1051 · Kochi Spice Co.', meta: 'Returned to you' },
        { kind: 'Invoice', label: 'INV-1042 · Orion Textiles', meta: 'Possible duplicate' },
      ]}
      toast={toast}
      setToast={setToast}
    >
      <div className="m-grid">
        <section className="stats">
          <article className="stat">
            <header>
              <span className="stat-ic warm">
                <Ic.inbox />
              </span>
              Waiting on clients
            </header>
            <p className="stat-val">
              {waiting.length} <small>clients</small>
            </p>
            <footer>
              <span className="pill bad">{overdue.length} overdue</span>
              <button
                type="button"
                className="stat-link as-btn"
                onClick={() => {
                  remind(waiting.map((c) => c.id))
                  setToast(`Reminders sent to ${waiting.length} clients · logged in each request`)
                }}
              >
                Remind all <Ic.right />
              </button>
            </footer>
          </article>
          <button type="button" className="stat stat-btn" onClick={() => setDrawer('returned')}>
            <header>
              <span className="stat-ic warm">
                <Ic.undo />
              </span>
              Returned to you
            </header>
            <p className="stat-val">{returned.length}</p>
            <footer>
              <span className={`pill ${returned.length ? 'bad' : 'up'}`}>{returned.length ? 'From team head' : 'All fixed'}</span>
              <span className="stat-link">
                Fix now <Ic.right />
              </span>
            </footer>
          </button>
          <button type="button" className="stat stat-btn" onClick={() => setDrawer('drafts')}>
            <header>
              <span className="stat-ic">
                <Ic.clock />
              </span>
              My pending entries
            </header>
            <p className="stat-val">{11 + drafts.length}</p>
            <footer>
              <span className="pill neutral">{drafts.length} drafts</span>
              <span className="stat-link">
                Continue <Ic.right />
              </span>
            </footer>
          </button>
          <button type="button" className="stat stat-btn" onClick={() => setDrawer('unmatched')}>
            <header>
              <span className="stat-ic">
                <Ic.swap />
              </span>
              Unmatched bank lines
            </header>
            <p className="stat-val">{14 + unmatched.length}</p>
            <footer>
              <span className="pill neutral">HDFC ••4521</span>
              <span className="stat-link">
                Match now <Ic.right />
              </span>
            </footer>
          </button>
        </section>

        <div className="m-left">
          <section className="card docs">
            <header className="card-head">
              <div>
                <h2>Client documents</h2>
                <p className="card-sub">What you asked for, what’s missing, and who must act</p>
              </div>
              <div className="seg" role="tablist" aria-label="Filter clients">
                {(['All', 'Overdue', 'To review'] as const).map((t) => (
                  <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
                    {t}
                  </button>
                ))}
              </div>
            </header>
            <table className="tbl docs-tbl">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Still needed</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th>Ready to file</th>
                  <th>Reminders</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={7} className="empty-row">
                      Nothing here — every client in this view is up to date.
                    </td>
                  </tr>
                )}
                {shown.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      <span className="sub">{c.filing}</span>
                    </td>
                    <td>{c.missing}</td>
                    <td>
                      {c.due}
                      <span className={`sub${c.status === 'Overdue' ? ' danger' : ''}`}>{c.dueNote}</span>
                    </td>
                    <td>
                      <span className={`tag ${TONE[c.status]}`}>{LABEL[c.status]}</span>
                    </td>
                    <td>
                      <div className="ready">
                        <span className="ready-bar">
                          <span style={{ width: `${c.ready}%` }} className={c.ready === 100 ? 'full' : ''} />
                        </span>
                        {c.ready}%
                      </div>
                    </td>
                    <td>
                      {c.reminders ? `${c.reminders}×` : '—'}
                      <span className="sub">{c.lastReminder}</span>
                    </td>
                    <td className="act">
                      {c.status === 'Received' ? (
                        <button type="button" className="mini primary" onClick={() => verify(c.id)}>
                          Verify
                        </button>
                      ) : c.status === 'Ready' ? (
                        <button type="button" className="mini" onClick={() => setToast(`${c.name} added to the filing queue`)}>
                          File
                        </button>
                      ) : reminded.has(c.id) ? (
                        <span className="sent-ok">
                          <Ic.check /> Sent
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="mini"
                          onClick={() => {
                            remind([c.id])
                            setToast(`Reminder sent to ${c.name} · ${c.reminders + 1} so far, all logged`)
                          }}
                        >
                          Remind
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="split">
            <section className="card deadlines">
              <header className="card-head">
                <h2>Deadlines coming up</h2>
              </header>
              <ul>
                {DEADLINES.map((d) => (
                  <li key={d.what + d.who}>
                    <span className="date-chip">
                      <b>{d.d}</b>
                      {d.m}
                    </span>
                    <div className="dl-main">
                      <strong>{d.what}</strong>
                      <span>{d.who}</span>
                      {d.blocker ? <span className="dl-block">⚠ {d.blocker}</span> : <span className="dl-ok">No blockers</span>}
                    </div>
                    <span className={`dl-pct${d.ready >= 80 ? ' good' : d.ready < 50 ? ' low' : ''}`}>{d.ready}%</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="card resume">
              <header className="card-head">
                <h2>Continue where you left off</h2>
              </header>
              <ul>
                {[...returned.slice(0, 1).map((r) => ({ ...r, kind: 'returned' as const })), ...drafts.slice(0, 2).map((r) => ({ ...r, kind: 'drafts' as const }))].map((r) => (
                  <li key={r.id}>
                    <span className="file-ic">
                      <Ic.file />
                    </span>
                    <div className="dl-main">
                      <strong>{r.title}</strong>
                      <span>{r.sub}</span>
                    </div>
                    <button type="button" className="mini" onClick={() => setDrawer(r.kind)}>
                      Resume
                    </button>
                  </li>
                ))}
                {returned.length + drafts.length === 0 && <li className="empty-row">You’re all caught up.</li>}
              </ul>
            </section>
          </div>
        </div>

        <AgentPanel
          greeting={`Good morning, ${first}`}
          onToast={setToast}
          placeholder="Ask about clients, deadlines, GST..."
          insights={[
            { id: 'b1', tone: 'red', title: 'Meridian: bank statement has a gap', sub: '14–30 Nov missing in the upload', detail: 'The statement Meridian Traders uploaded stops on 13 Nov. GSTR-3B can’t be reconciled without the rest of the month.', actions: [{ label: 'Ask client again', done: 'Request sent to Meridian Traders — reminder #4 logged' }, { label: 'Dismiss', done: 'Dismissed' }] },
            { id: 'b2', tone: 'amber', title: '4 bills missing in GSTR-2B', sub: 'Orion Textiles · ₹14,400 ITC at risk', detail: 'These purchase bills are in the books but not in GSTR-2B. The supplier likely hasn’t filed yet.', actions: [{ label: 'Draft reminder', done: 'Reminder drafted for the supplier' }, { label: 'Add to exceptions', done: 'Added to the mismatch queue' }] },
            { id: 'b3', tone: 'blue', title: 'Possible duplicate entry', sub: '₹20,000 on INV-1042', detail: 'You and another accountant both recorded a ₹20,000 receipt against INV-1042.', actions: [{ label: 'Merge', done: 'Merged — one receipt kept' }, { label: 'Keep both', done: 'Marked as two payments' }] },
          ]}
          topics={{
            Clients: ['Which clients haven’t sent documents?', 'Draft a reminder for Meridian'],
            Deadlines: ['What’s due this week?'],
            GST: ['Explain the GST mismatch for Orion'],
            Entries: ['What was returned to me?'],
          }}
          answer={answer}
        />
      </div>

      {drawer === 'returned' && (
        <Drawer title="Returned to you" subtitle="Fix these and they go straight back to your team head" rows={returned} onClose={() => setDrawer('')} onResolve={(id, m) => { setReturned((r) => r.filter((x) => x.id !== id)); setToast(m) }} />
      )}
      {drawer === 'drafts' && (
        <Drawer title="My pending entries" subtitle="Drafts and incomplete entries you started" rows={drafts} onClose={() => setDrawer('')} onResolve={(id, m) => { setDrafts((r) => r.filter((x) => x.id !== id)); setToast(m) }} />
      )}
      {drawer === 'unmatched' && (
        <Drawer title="Unmatched bank lines" subtitle="Bank lines with no matching entry in the books" rows={unmatched} onClose={() => setDrawer('')} onResolve={(id, m) => { setUnmatched((r) => r.filter((x) => x.id !== id)); setToast(m) }} />
      )}
    </Shell>
  )
}
