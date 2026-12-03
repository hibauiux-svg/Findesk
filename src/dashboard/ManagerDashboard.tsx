import { useMemo, useState } from 'react'
import { useStore } from '../store'
import AgentPanel from './AgentPanel'
import CashFlow, { SERIES_COLORS } from './CashFlow'
import Drawer, { type DrawerRow } from './Drawer'
import { Ic } from './icons'
import Shell, { type NavItem } from './Shell'

const NAV: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: Ic.grid },
  { id: 'agent', label: 'Agent', icon: Ic.sparkle, badge: 'Ai' },
  { id: 'accounting', label: 'Accounting', icon: Ic.ledger, children: ['Sales', 'Purchases', 'Expenses', 'Chart of Accounts'] },
  { id: 'banking', label: 'Banking', icon: Ic.bank, children: ['Bank accounts', 'Reconciliation'] },
  { id: 'documents', label: 'Documents', icon: Ic.docs, children: ['All documents', 'Client requests'] },
  { id: 'tax', label: 'Tax & Compliance', icon: Ic.tax, children: ['GST', 'TDS', 'Filing calendar'] },
  { id: 'reports', label: 'Reports', icon: Ic.reports, children: ['Profit & Loss', 'Balance Sheet', 'MIS'] },
  { id: 'review', label: 'Review', icon: Ic.review, children: ['Awaiting my approval', 'Returned', 'Audit trail'] },
]
const BOTTOM: NavItem[] = [
  { id: 'settings', label: 'Settings', icon: Ic.settings },
  { id: 'support', label: 'Support', icon: Ic.support },
]

const MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar']
const PAY_M = [2.6, 3.8, 3.4, 2.6, 4.0, 5.4, 2.9, 5.6, 3.9, 10.6, 5.8, 4.4]
const REC_M = [4.2, 5.6, 5.0, 4.0, 4.4, 2.5, 2.7, 5.4, 6.8, 5.9, 4.3, 6.4]
const WEEKS = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9', 'W10', 'W11', 'W12']
const PAY_W = [1.1, 0.8, 1.6, 1.2, 0.9, 2.1, 1.4, 1.0, 1.8, 1.3, 2.4, 1.7]
const REC_W = [1.4, 1.2, 1.1, 1.9, 1.5, 1.3, 2.0, 1.6, 1.2, 2.2, 1.8, 2.3]
const FY_FACTOR: Record<string, number> = { 'FY 2026-27': 1, 'FY 2025-26': 0.86, 'FY 2024-25': 0.74 }

const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')
const lakh = (n: number) => `₹${(n / 100000).toFixed(2)} L`

const PENDING: DrawerRow[] = [
  { id: 'p1', title: 'Purchase · Sahara Foods', sub: 'Entered by Anu · waiting for your approval', right: '₹48,200', tag: { label: 'Awaiting approval', tone: 'blue' }, actions: [{ label: 'Approve', done: 'Approved purchase from Sahara Foods' }, { label: 'Return', done: 'Returned to Anu for correction' }] },
  { id: 'p2', title: 'Expense · Office rent (Nov)', sub: 'Entered by Rahul · bill attached', right: '₹65,000', tag: { label: 'Awaiting approval', tone: 'blue' }, actions: [{ label: 'Approve', done: 'Approved office rent' }, { label: 'Return', done: 'Returned to Rahul for correction' }] },
  { id: 'p3', title: 'Sale · Kochi Spice Co. INV-1051', sub: 'GST rate missing on 2 lines', right: '₹1,12,400', tag: { label: 'Needs correction', tone: 'red' }, actions: [{ label: 'Send back', done: 'Sent back with a note: add GST rate' }] },
  { id: 'p4', title: 'Payment · Blue Lotus Clinic', sub: 'Draft saved 2 days ago', right: '₹22,500', tag: { label: 'Draft', tone: 'gray' }, actions: [{ label: 'Remind owner', done: 'Reminder sent to the entry owner' }] },
]
const UNMATCHED: DrawerRow[] = [
  { id: 'u1', title: 'HDFC ••4521 · NEFT MERIDIAN TRA', sub: 'Bank: 27 Nov · Best match: Receipt INV-1044 (₹1,20,000)', right: '₹1,20,000', tag: { label: '98% match', tone: 'green' }, actions: [{ label: 'Match', done: 'Matched with INV-1044' }, { label: 'Not this', done: 'Kept for manual review' }] },
  { id: 'u2', title: 'ICICI ••8830 · UPI ORIONTEX', sub: 'Bank: 26 Nov · Possible duplicate of INV-1042', right: '₹20,000', tag: { label: 'Check duplicate', tone: 'red' }, actions: [{ label: 'Match', done: 'Matched with INV-1042' }, { label: 'Not this', done: 'Kept for manual review' }] },
  { id: 'u3', title: 'HDFC ••4521 · CHQ 004512', sub: 'Bank: 24 Nov · No entry in books yet', right: '₹36,750', tag: { label: 'Missing entry', tone: 'amber' }, actions: [{ label: 'Create entry', done: 'Draft entry created from bank line' }] },
]

export default function ManagerDashboard() {
  const { state } = useStore()
  const [fy, setFy] = useState('FY 2026-27')
  const [mode, setMode] = useState<'Weekly' | 'Monthly'>('Monthly')
  const [toast, setToast] = useState('')
  const [drawer, setDrawer] = useState<'' | 'pending' | 'unmatched'>('')
  const [pending, setPending] = useState(PENDING)
  const [unmatched, setUnmatched] = useState(UNMATCHED)

  const f = FY_FACTOR[fy]
  const first = state.user?.name?.split(' ')[0] || 'there'
  const org = state.org?.name || 'your organization'
  const yearStart = Number(fy.slice(3, 7))

  const chart = useMemo(
    () =>
      mode === 'Monthly'
        ? { labels: MONTHS, pay: PAY_M.map((v) => +(v * f).toFixed(1)), rec: REC_M.map((v) => +(v * f).toFixed(1)), label: (i: number) => `${MONTHS[i]} ${i < 9 ? yearStart : yearStart + 1}` }
        : { labels: WEEKS, pay: PAY_W.map((v) => +(v * f).toFixed(1)), rec: REC_W.map((v) => +(v * f).toFixed(1)), label: (i: number) => `Week ${i + 1} of the last 12` },
    [mode, f, yearStart],
  )

  const pays = 845000 * f
  const recs = 920000 * f
  const recv = 720100 * f
  const payb = 489000 * f
  const pendingBase = 28 - (PENDING.length - pending.length)
  const unmatchedBase = 16 - (UNMATCHED.length - unmatched.length)

  const notices = [
    ...state.invites.map((i, n) => ({ id: 'inv' + n, title: `${i.email} hasn't joined yet`, sub: `Invited as ${i.position} · link sent today`, unread: true })),
    { id: 'ws', title: 'Workspace ready', sub: `${org} is set up for ${fy}`, unread: state.invites.length === 0 },
    { id: 'gst', title: 'GSTR-3B due 20 Dec', sub: '2 clients not ready yet', unread: false },
  ]

  const answer = (q: string) => {
    const s = q.toLowerCase()
    const last = PAY_M.length - 2
    const profit = (REC_M[last] - PAY_M[last]) * f
    if (s.includes('last month')) return `Last month (Feb) you received ${lakh(REC_M[last] * f * 1e5)} and paid ${lakh(PAY_M[last] * f * 1e5)}, so net cash was ${profit >= 0 ? '+' : '−'}${lakh(Math.abs(profit) * 1e5)}. This is cash, not accrual profit — open Reports › Profit & Loss for the full view.`
    if (s.includes('vs')) {
      const a = (REC_M[11] - PAY_M[11]) * f
      return `This month net cash is ${lakh(a * 1e5)} vs ${lakh(profit * 1e5)} last month — ${a > profit ? 'up' : 'down'} ${lakh(Math.abs(a - profit) * 1e5)}. Receipts rose while payments fell.`
    }
    if (s.includes('most') || s.includes('earned')) {
      const i = REC_M.indexOf(Math.max(...REC_M))
      return `${MONTHS[i]} had the highest receipts at ${lakh(REC_M[i] * f * 1e5)}.`
    }
    if (s.includes('receipt')) return `Receipts this month: ${inr(recs)}, up 8.2% on last month. ${inr(recv * 0.7)} of receivables is overdue.`
    if (s.includes('payment') || s.includes('paid')) return `Payments this month: ${inr(pays)}. Biggest jump was January (${lakh(PAY_M[9] * f * 1e5)}) from annual vendor settlements.`
    if (s.includes('tax') || s.includes('gst') || s.includes('itc')) return `₹14,400 of input tax credit is at risk: 4 purchase bills are missing in GSTR-2B. GSTR-3B is due 20 Dec.`
    if (s.includes('overdue')) return `${inr(recv * 0.7)} receivable and ${inr(payb * 0.62)} payable is overdue.`
    return `I can answer questions about profit, receipts, payments and tax for ${org}. Try one of the suggestions below.`
  }

  return (
    <Shell
      title={
        <>
          Overview <span className="sample-tag" title="You're seeing sample numbers until you connect your books">Sample data</span>
        </>
      }
      nav={NAV}
      bottomNav={BOTTOM}
      fy={fy}
      onFy={(v) => {
        setFy(v)
        setToast(`Showing ${v}`)
      }}
      notices={notices}
      addOptions={['Sale', 'Purchase', 'Expense', 'Payment', 'Receipt']}
      searchItems={[
        { kind: 'Customer', label: 'Meridian Traders', meta: '₹1,20,000 receivable' },
        { kind: 'Invoice', label: 'INV-1042 · Orion Textiles', meta: 'Possible duplicate' },
        { kind: 'Report', label: 'Profit & Loss', meta: fy },
        { kind: 'Transaction', label: 'Office rent (Nov)', meta: '₹65,000 · awaiting approval' },
        { kind: 'Customer', label: 'Kochi Spice Co.', meta: 'INV-1051' },
        { kind: 'Report', label: 'GST summary', meta: 'Nov 2026' },
      ]}
      toast={toast}
      setToast={setToast}
    >
      <div className="m-grid">
        <section className="stats">
          <article className="stat">
            <header>
              <span className="stat-ic">
                <Ic.out />
              </span>
              Total Payments
            </header>
            <p className="stat-val">{inr(pays)}</p>
            <footer>
              <span className="pill up">▲ +12.5%</span>
              <span className="muted">vs last month</span>
            </footer>
          </article>
          <article className="stat">
            <header>
              <span className="stat-ic">
                <Ic.in />
              </span>
              Total Receipts
            </header>
            <p className="stat-val">{inr(recs)}</p>
            <footer>
              <span className="pill up">▲ +8.2%</span>
              <span className="muted">vs last month</span>
            </footer>
          </article>
          <button type="button" className="stat stat-btn" onClick={() => setDrawer('pending')}>
            <header>
              <span className="stat-ic">
                <Ic.clock />
              </span>
              Pending Transactions
            </header>
            <p className="stat-val">{pendingBase}</p>
            <footer>
              <span className="pill bad">▲ +12.5%</span>
              <span className="stat-link">
                Review <Ic.right />
              </span>
            </footer>
          </button>
          <button type="button" className="stat stat-btn" onClick={() => setDrawer('unmatched')}>
            <header>
              <span className="stat-ic">
                <Ic.swap />
              </span>
              Unmatched Transactions
            </header>
            <p className="stat-val">{unmatchedBase}</p>
            <footer>
              <span className="pill bad">▲ +50.0%</span>
              <span className="stat-link">
                Match now <Ic.right />
              </span>
            </footer>
          </button>
        </section>

        <div className="m-left">
          <section className="card cashflow">
            <header className="card-head">
              <h2>Cash Flow</h2>
              <div className="legend">
                <span>
                  <i style={{ background: SERIES_COLORS.PAY }} />
                  Payments
                </span>
                <span>
                  <i style={{ background: SERIES_COLORS.REC }} />
                  Receipts
                </span>
              </div>
              <div className="seg" role="tablist" aria-label="Period">
                {(['Weekly', 'Monthly'] as const).map((m) => (
                  <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                    {m}
                  </button>
                ))}
              </div>
            </header>
            <CashFlow labels={chart.labels} payments={chart.pay} receipts={chart.rec} periodLabel={chart.label} />
          </section>

          <div className="split">
            <section className="card money">
              <header>
                <h2>Receivables</h2>
                <p className="money-val">{inr(recv)}</p>
              </header>
              <div className="bar" role="img" aria-label="70% overdue, 30% due soon">
                <span className="b1 recv" style={{ width: '70%' }} title={`Overdue: ${inr(recv * 0.7)}`} />
                <span className="b2 recv" style={{ width: '30%' }} title={`Due soon: ${inr(recv * 0.3)}`} />
              </div>
              <div className="money-legend">
                <span>
                  <i className="recv1" />
                  70% Overdue <em>{lakh(recv * 0.7)}</em>
                </span>
                <span>
                  <i className="recv2" />
                  30% Due soon <em>{lakh(recv * 0.3)}</em>
                </span>
              </div>
            </section>
            <section className="card money">
              <header>
                <h2>Payables</h2>
                <p className="money-val">{inr(payb)}</p>
              </header>
              <div className="bar" role="img" aria-label="62% overdue, 38% due soon">
                <span className="b1 pay" style={{ width: '62%' }} title={`Overdue: ${inr(payb * 0.62)}`} />
                <span className="b2 pay" style={{ width: '38%' }} title={`Due soon: ${inr(payb * 0.38)}`} />
              </div>
              <div className="money-legend">
                <span>
                  <i className="pay1" />
                  62% Overdue <em>{lakh(payb * 0.62)}</em>
                </span>
                <span>
                  <i className="pay2" />
                  38% Due soon <em>{lakh(payb * 0.38)}</em>
                </span>
              </div>
            </section>
          </div>

          <section className="card recent">
            <header className="card-head">
              <h2>Recent Transactions</h2>
              <button type="button" className="link-btn" onClick={() => setToast('Full transaction list opens in the next build step.')}>
                View all <Ic.arrow />
              </button>
            </header>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Party</th>
                  <th>Type</th>
                  <th>Account</th>
                  <th>Status</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>27 Nov</td>
                  <td>Meridian Traders</td>
                  <td>Receipt</td>
                  <td>HDFC ••4521</td>
                  <td>
                    <span className="tag green">Matched</span>
                  </td>
                  <td className="num">+₹1,20,000</td>
                </tr>
                <tr className="clickable" onClick={() => setDrawer('unmatched')}>
                  <td>26 Nov</td>
                  <td>Orion Textiles · INV-1042</td>
                  <td>Receipt</td>
                  <td>ICICI ••8830</td>
                  <td>
                    <span className="tag red">Possible duplicate</span>
                  </td>
                  <td className="num">+₹20,000</td>
                </tr>
                <tr className="clickable" onClick={() => setDrawer('pending')}>
                  <td>25 Nov</td>
                  <td>Office rent (Nov)</td>
                  <td>Expense</td>
                  <td>HDFC ••4521</td>
                  <td>
                    <span className="tag blue">Awaiting approval</span>
                  </td>
                  <td className="num">−₹65,000</td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>

        <AgentPanel
          greeting={`Good morning, ${first}`}
          onToast={setToast}
          placeholder="Ask about profit, receipts, bills..."
          insights={[
            { id: 'a1', tone: 'red', title: '4 bills missing in GSTR-2B', sub: '₹14,400 of your ITC is at risk', detail: 'Suppliers Sahara Foods (2), Kochi Spice Co. and Metro Packaging haven’t filed these bills. ITC can’t be claimed until they do.', actions: [{ label: 'Remind suppliers', done: 'Reminder drafted for 3 suppliers' }, { label: 'View bills', done: 'Opening the 4 bills…' }] },
            { id: 'a2', tone: 'amber', title: 'Possible duplicate payment', sub: '₹20,000 on INV-1042', detail: 'Two receipts of ₹20,000 were recorded against INV-1042 by different team members on 26 Nov.', actions: [{ label: 'Merge entries', done: 'Duplicate merged — INV-1042 now has one receipt' }, { label: 'Not a duplicate', done: 'Marked as two separate payments' }] },
            { id: 'a3', tone: 'blue', title: '12 entries need a bank statement', sub: 'HDFC ••4521, after 14 Nov', detail: 'The last HDFC statement ends on 14 Nov, so 12 entries after that date can’t be reconciled yet.', actions: [{ label: 'Request statement', done: 'Statement request sent to the accountant' }] },
          ]}
          topics={{
            Profit: ['What was the last month’s profit?', 'Profit this month vs last month', 'Which month earned the most?'],
            Receipts: ['How much is overdue?', 'Show receipts this month'],
            Payments: ['Show payments this month', 'How much is overdue?'],
            Tax: ['How much ITC is at risk?', 'When is GSTR-3B due?'],
          }}
          answer={answer}
        />
      </div>

      {drawer === 'pending' && (
        <Drawer
          title="Pending transactions"
          subtitle={`${pendingBase} waiting · showing the ones that need you first`}
          rows={pending}
          onClose={() => setDrawer('')}
          onResolve={(id, msg) => {
            setPending((r) => r.filter((x) => x.id !== id))
            setToast(msg)
          }}
        />
      )}
      {drawer === 'unmatched' && (
        <Drawer
          title="Unmatched transactions"
          subtitle="Bank lines with no matching entry in the books"
          rows={unmatched}
          onClose={() => setDrawer('')}
          onResolve={(id, msg) => {
            setUnmatched((r) => r.filter((x) => x.id !== id))
            setToast(msg)
          }}
        />
      )}
    </Shell>
  )
}
