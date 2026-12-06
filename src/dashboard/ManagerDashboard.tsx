import { useMemo, useState } from 'react'
import { useStore } from '../store'
import AgentPanel, { type Reply } from './AgentPanel'
import CashFlow, { SERIES_COLORS } from './CashFlow'
import Drawer, { type DrawerRow } from './Drawer'
import { Ic } from './icons'
import Shell, { type NavItem } from './Shell'

const NAV: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: Ic.grid },
  { id: 'agent', label: 'Agent', icon: Ic.sparkle, badge: 'Ai' },
  { id: 'workspace', label: 'Workspace', icon: Ic.clients },
  {
    id: 'accounting',
    label: 'Accounting',
    icon: Ic.ledger,
    children: [{ label: 'Transactions', children: ['Sales', 'Purchases', 'Expenses', 'Payments', 'Receipts', 'Journal Entries'] }, 'Chart of Accounts', 'General Ledger'],
  },
  { id: 'banking', label: 'Banking', icon: Ic.bank, children: ['Bank Accounts', 'Bank Transactions', 'Reconciliation'] },
  { id: 'documents', label: 'Documents', icon: Ic.docs, children: ['Bills & Invoices', 'Receipts', 'Documents', 'Import Data'] },
  { id: 'tax', label: 'Tax & Compliance', icon: Ic.tax, children: ['GST', 'TDS', 'Tax Tasks', 'Filing Status'] },
  { id: 'reports', label: 'Reports', icon: Ic.reports, children: ['Trial Balance', 'Profit & Loss', 'Balance Sheet', 'General Ledger', 'Receivables', 'Payables'] },
  { id: 'review', label: 'Review', icon: Ic.review, children: ['My Submissions', 'Work Status', 'Returned for Correction', 'Pending Approval', 'Approved'] },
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
  { id: 'p5', title: 'Purchase · Metro Packaging', sub: 'Entered by Anu · bill attached', right: '₹31,860', tag: { label: 'Awaiting approval', tone: 'blue' }, actions: [{ label: 'Approve', done: 'Approved purchase from Metro Packaging' }, { label: 'Return', done: 'Returned to Anu for correction' }] },
  { id: 'p6', title: 'Receipt · Meridian Traders', sub: 'Entered by Rahul · amount differs from bank by ₹500', right: '₹1,19,500', tag: { label: 'Needs correction', tone: 'red' }, actions: [{ label: 'Send back', done: 'Sent back with a note: check amount' }] },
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

  const L = (v: number) => `₹${v.toFixed(1)} L` // values are already in lakh
  const signed = (v: number) => `${v >= 0 ? '+' : '−'}${L(Math.abs(v))}`
  const NET = MONTHS.map((_, i) => +((REC_M[i] - PAY_M[i]) * f).toFixed(2))
  const netBars = (from: number, to: number, hl: number) =>
    MONTHS.slice(from, to + 1).map((m, k) => ({ label: m, value: NET[from + k], display: signed(NET[from + k]), hl: from + k === hl, tone: NET[from + k] >= 0 ? ('pos' as const) : ('neg' as const) }))

  const answer = (q: string): string | Reply => {
    const s = q.toLowerCase()
    const cur = 11
    const last = 10
    if (/(last month|previous month).*(profit|net|earn)|profit.*last month/.test(s) && !s.includes('vs')) {
      const net = NET[last]
      return {
        text: `In ${MONTHS[last]} you received ${L(REC_M[last] * f)} and paid ${L(PAY_M[last] * f)}, so net cash was ${signed(net)}. ${net >= 0 ? 'Money coming in covered everything going out.' : 'You paid out more than you collected.'}`,
        stats: [
          { label: 'Receipts', value: L(REC_M[last] * f) },
          { label: 'Payments', value: L(PAY_M[last] * f) },
          { label: 'Net cash', value: signed(net), tone: net >= 0 ? 'up' : 'down' },
        ],
        bars: { title: 'Net cash · last 6 months', items: netBars(5, 10, last) },
        note: 'This is cash profit (money in minus money out). Accrual profit, with unpaid invoices and bills, is in Reports › Profit & Loss.',
        actions: [{ label: 'Open Profit & Loss', done: 'Opening Profit & Loss…' }],
      }
    }
    if (s.includes('vs') || s.includes('compare') || (s.includes('this month') && /profit|net/.test(s))) {
      const a = NET[cur]
      const b = NET[last]
      const d = a - b
      return {
        text: `This month net cash is ${signed(a)} against ${signed(b)} last month — ${d >= 0 ? 'up' : 'down'} ${L(Math.abs(d))}. Receipts ${REC_M[cur] > REC_M[last] ? 'rose' : 'fell'} by ${L(Math.abs(REC_M[cur] - REC_M[last]) * f)} while payments ${PAY_M[cur] < PAY_M[last] ? 'dropped' : 'rose'} by ${L(Math.abs(PAY_M[cur] - PAY_M[last]) * f)}.`,
        stats: [
          { label: MONTHS[cur], value: signed(a), tone: a >= 0 ? 'up' : 'down' },
          { label: MONTHS[last], value: signed(b), tone: b >= 0 ? 'up' : 'down' },
          { label: 'Change', value: signed(d), tone: d >= 0 ? 'up' : 'down' },
        ],
        rows: [
          { label: 'Receipts', sub: `${MONTHS[last]} → ${MONTHS[cur]}`, value: `${L(REC_M[last] * f)} → ${L(REC_M[cur] * f)}`, tone: 'green' },
          { label: 'Payments', sub: `${MONTHS[last]} → ${MONTHS[cur]}`, value: `${L(PAY_M[last] * f)} → ${L(PAY_M[cur] * f)}`, tone: 'red' },
        ],
        note: 'Main driver: Meridian Traders and Kochi Spice Co. paid their October invoices this month.',
      }
    }
    if (s.includes('most') || s.includes('best') || s.includes('highest') || s.includes('earned')) {
      const i = NET.indexOf(Math.max(...NET))
      const r = REC_M.indexOf(Math.max(...REC_M))
      return {
        text: `${MONTHS[i]} earned the most, with net cash of ${signed(NET[i])}. ${MONTHS[r]} had the highest receipts at ${L(REC_M[r] * f)}.`,
        bars: { title: 'Net cash by month', items: netBars(0, 11, i) },
        note: `Weakest month: ${MONTHS[NET.indexOf(Math.min(...NET))]} (${signed(Math.min(...NET))}) — annual vendor settlements were paid then.`,
      }
    }
    if (s.includes('overdue') || s.includes('owe') || s.includes('pending')) {
      return {
        text: `${inr(recv * 0.7)} is overdue from customers and you owe ${inr(payb * 0.62)} in overdue bills. Collecting the top 3 customers alone would cover all overdue payables.`,
        stats: [
          { label: 'To collect', value: lakh(recv * 0.7), tone: 'up' },
          { label: 'To pay', value: lakh(payb * 0.62), tone: 'down' },
        ],
        rows: [
          { label: 'Meridian Traders', sub: '3 invoices · 45 days late', value: inr(186000 * f), tone: 'red' },
          { label: 'Kochi Spice Co.', sub: 'INV-1051 · 32 days late', value: inr(112400 * f), tone: 'red' },
          { label: 'Orion Textiles', sub: '2 invoices · 18 days late', value: inr(94300 * f), tone: 'amber' },
        ],
        actions: [{ label: 'Send reminders', done: 'Payment reminders sent to 3 customers' }],
      }
    }
    if (s.includes('receipt') || s.includes('collect') || s.includes('income')) {
      return {
        text: `You received ${inr(recs)} this month, up 8.2% on last month. Three customers made up 58% of it.`,
        stats: [
          { label: 'This month', value: lakh(recs), tone: 'up' },
          { label: 'Vs last month', value: '+8.2%', tone: 'up' },
        ],
        rows: [
          { label: 'Meridian Traders', value: inr(240000 * f), tone: 'green' },
          { label: 'Kochi Spice Co.', value: inr(162000 * f), tone: 'green' },
          { label: 'Blue Lotus Clinic', value: inr(132000 * f), tone: 'green' },
        ],
        bars: { title: 'Receipts · last 6 months', items: MONTHS.slice(6).map((m, k) => ({ label: m, value: REC_M[6 + k] * f, display: L(REC_M[6 + k] * f), hl: 6 + k === cur })) },
      }
    }
    if (s.includes('payment') || s.includes('paid') || s.includes('spend') || s.includes('expense')) {
      return {
        text: `You paid ${inr(pays)} this month. Rent and salaries are 61% of it. January was the biggest month (${L(PAY_M[9] * f)}) because of annual vendor settlements.`,
        stats: [
          { label: 'This month', value: lakh(pays), tone: 'down' },
          { label: 'Vs last month', value: '+12.5%', tone: 'down' },
        ],
        rows: [
          { label: 'Salaries', value: inr(372000 * f), tone: 'red' },
          { label: 'Office rent', value: inr(143000 * f), tone: 'red' },
          { label: 'Suppliers', value: inr(214000 * f), tone: 'amber' },
          { label: 'Other', value: inr(116000 * f), tone: 'amber' },
        ],
      }
    }
    if (s.includes('tax') || s.includes('gst') || s.includes('itc') || s.includes('3b') || s.includes('2b')) {
      return {
        text: '₹14,400 of input tax credit is at risk because 4 purchase bills are missing in GSTR-2B. GSTR-3B for November is due on 20 Dec; 2 clients aren’t ready yet.',
        stats: [
          { label: 'ITC at risk', value: '₹14,400', tone: 'down' },
          { label: 'GSTR-3B due', value: '20 Dec' },
          { label: 'Days left', value: '14' },
        ],
        rows: [
          { label: 'Sahara Foods', sub: '2 bills not in 2B', value: '₹7,200', tone: 'red' },
          { label: 'Kochi Spice Co.', sub: '1 bill not in 2B', value: '₹4,500', tone: 'red' },
          { label: 'Metro Packaging', sub: '1 bill not in 2B', value: '₹2,700', tone: 'amber' },
        ],
        actions: [{ label: 'Remind suppliers', done: 'Reminder drafted for 3 suppliers' }],
      }
    }
    if (s.includes('cash') || s.includes('balance') || s.includes('bank')) {
      return {
        text: `Across both bank accounts you have ${inr(1834000 * f)}. At this month’s spending that covers about 2.2 months.`,
        rows: [
          { label: 'HDFC ••4521', sub: 'Statement till 14 Nov', value: inr(1212000 * f) },
          { label: 'ICICI ••8830', sub: 'Statement till 30 Nov', value: inr(622000 * f) },
        ],
        note: 'HDFC balance may be out of date: the statement after 14 Nov hasn’t been uploaded.',
      }
    }
    if (s.includes('duplicate')) {
      return {
        text: 'Two receipts of ₹20,000 were recorded against INV-1042 (Orion Textiles) on 26 Nov by different team members. The bank shows only one credit.',
        rows: [
          { label: 'Receipt by Anu', sub: '26 Nov, 11:02', value: '₹20,000', tone: 'amber' },
          { label: 'Receipt by Rahul', sub: '26 Nov, 16:40', value: '₹20,000', tone: 'amber' },
        ],
        actions: [{ label: 'Merge entries', done: 'Duplicate merged — INV-1042 now has one receipt' }],
      }
    }
    return {
      text: `I couldn’t find an exact answer to “${q}”. I can analyse profit, cash and bank balances, receipts, payments, overdue amounts and GST for ${org}. Try asking, for example, “How much is overdue?”`,
    }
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
                Review {pending.length} <Ic.right />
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
                  Overdue <em>{lakh(recv * 0.7)}</em>
                </span>
                <span>
                  <i className="recv2" />
                  Due soon <em>{lakh(recv * 0.3)}</em>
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
                  Overdue <em>{lakh(payb * 0.62)}</em>
                </span>
                <span>
                  <i className="pay2" />
                  Due soon <em>{lakh(payb * 0.38)}</em>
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
          scope={`Ask anything about ${org} — profit, cash flow, receivables, payables or GST. I’ll break it down with numbers.`}
          insights={[
            {
              id: 'a1',
              tone: 'red',
              title: '4 bills missing in GSTR-2B',
              sub: '₹14,400 of your ITC is at risk',
              detail: 'These suppliers haven’t filed 4 of your purchase bills yet, so the input tax credit can’t be claimed in GSTR-3B until they do.',
              analysis: {
                stats: [
                  { label: 'ITC at risk', value: '₹14,400', tone: 'down' },
                  { label: 'Bills', value: '4' },
                  { label: 'Claim by', value: '20 Dec' },
                ],
                rows: [
                  { label: 'Sahara Foods', sub: '2 bills · Oct', value: '₹7,200', tone: 'red' },
                  { label: 'Kochi Spice Co.', sub: '1 bill · Oct', value: '₹4,500', tone: 'red' },
                  { label: 'Metro Packaging', sub: '1 bill · Nov', value: '₹2,700', tone: 'amber' },
                ],
              },
              actions: [
                { label: 'Remind suppliers', done: 'Reminder drafted for 3 suppliers' },
                { label: 'View bills', done: 'Opening the 4 bills…' },
              ],
            },
            {
              id: 'a2',
              tone: 'amber',
              title: 'Possible duplicate payment',
              sub: '₹20,000 on INV-1042',
              detail: 'Two receipts of ₹20,000 were recorded against INV-1042 (Orion Textiles) by different team members on 26 Nov. The bank shows only one credit.',
              analysis: {
                rows: [
                  { label: 'Receipt by Anu', sub: '26 Nov, 11:02 · ICICI ••8830', value: '₹20,000', tone: 'amber' },
                  { label: 'Receipt by Rahul', sub: '26 Nov, 16:40 · ICICI ••8830', value: '₹20,000', tone: 'amber' },
                ],
                note: 'If both stay, receivables will be understated by ₹20,000.',
              },
              actions: [
                { label: 'Merge entries', done: 'Duplicate merged — INV-1042 now has one receipt' },
                { label: 'Not a duplicate', done: 'Marked as two separate payments' },
              ],
            },
            {
              id: 'a3',
              tone: 'blue',
              title: '2 clients not ready for GSTR‑3B',
              sub: 'Due 20 Dec · bank statements missing',
              detail: 'GSTR-3B for November is due on 20 Dec. Two clients can’t be filed yet because their November bank statements haven’t been uploaded.',
              analysis: {
                stats: [
                  { label: 'Ready', value: '6 of 8', tone: 'up' },
                  { label: 'Days left', value: '14' },
                ],
                rows: [
                  { label: 'Blue Lotus Clinic', sub: 'HDFC statement missing · Anu', value: 'Blocked', tone: 'red' },
                  { label: 'Sahara Foods', sub: 'ICICI statement missing · Rahul', value: 'Blocked', tone: 'red' },
                ],
              },
              actions: [{ label: 'Request statements', done: 'Statement requests sent to 2 clients' }],
            },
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
