import { useMemo, useState } from 'react'
import { Ic } from './icons'

/** Generic, interactive module screen used for every sidebar destination
 *  other than Overview: tabs, search, a table and a detail side sheet with actions. */

type Tone = 'green' | 'amber' | 'red' | 'gray' | 'orange'
interface Row {
  id: string
  cells: string[]
  status: { label: string; tone: Tone }
  detail: string
  actions: { label: string; done: string; to?: string }[]
}
interface Spec {
  intro: string
  cols: string[]
  rows: Row[]
  primary?: string
}

const PEOPLE = ['Alvi Thomas', 'Rahul Kumar', 'Anu Joseph', 'Meera Suresh', 'Joel Mathew']
const PARTIES = ['Meridian Traders', 'Kochi Spice Co.', 'Orion Textiles', 'Sahara Foods', 'Metro Packaging', 'Blue Lotus Clinic', 'Green Leaf Agro']
const st = (label: string, tone: Tone) => ({ label, tone })
const approve = [
  { label: 'Approve', done: 'Approved', to: 'Approved' },
  { label: 'Send back', done: 'Sent back for correction', to: 'Returned' },
]

function txRows(kind: string): Row[] {
  const amts = [120000, 48200, 65000, 31860, 112400, 22500, 86400, 19800]
  return amts.map((a, i) => {
    const s = i % 4 === 0 ? st('Approved', 'green') : i % 4 === 1 ? st('Awaiting approval', 'orange') : i % 4 === 2 ? st('Draft', 'gray') : st('Needs correction', 'red')
    return {
      id: kind + i,
      cells: [`${27 - i * 2} Nov`, PARTIES[i % PARTIES.length], `${kind.slice(0, 3).toUpperCase()}-${1060 - i}`, PEOPLE[i % 5].split(' ')[0], '₹' + a.toLocaleString('en-IN')],
      status: s,
      detail: `${kind} entry for ${PARTIES[i % PARTIES.length]} recorded by ${PEOPLE[i % 5]}. Bill attached, GST 18% applied.`,
      actions: s.label === 'Approved' ? [{ label: 'Download PDF', done: 'PDF downloaded' }] : approve,
    }
  })
}

function spec(section: string, leaf: string): Spec {
  const s = section.toLowerCase()
  if (s === 'workspace')
    return {
      intro: 'Your team, their roles and what each person is working on this month.',
      cols: ['Member', 'Role', 'Working on', 'Joined', 'Access'],
      primary: 'Invite member',
      rows: PEOPLE.map((p, i) => ({
        id: 'w' + i,
        cells: [p, i < 3 ? 'Accountant' : 'Accounts assistant', ['GSTR-1 · Nov', 'TDS payment · Nov', 'Purchase entries · Nov', 'Bank reco · ICICI', 'Expense entries · Nov'][i], `${3 + i} Apr`, i < 3 ? 'Can submit' : 'Can enter'],
        status: st('Active', 'green'),
        detail: `${p} can create entries and submit them for your review.`,
        actions: [
          { label: 'Change role', done: `Role updated for ${p}` },
          { label: 'Remove', done: `${p} removed from workspace`, to: 'Removed' },
        ],
      })),
    }
  if (s === 'review')
    return {
      intro: 'Entries your team submitted. Approve them or send them back with a note.',
      cols: ['Submitted', 'Entry', 'Ref', 'By', 'Amount'],
      rows: txRows(leaf === 'Approved' ? 'Approved' : 'Purchase').map((r) => (leaf === 'Approved' ? { ...r, status: st('Approved', 'green'), actions: [{ label: 'Reopen', done: 'Reopened', to: 'Awaiting approval' }] } : r)),
    }
  if (s.startsWith('tax'))
    return {
      intro: 'Returns for November are filed in December – January. Each moves through Prepare → Reconcile → Review → File & pay.',
      cols: ['Return', 'Period', 'Due', 'Owner', 'Step'],
      rows: [
        ['TDS payment', 'Nov', '7 Dec', 'Rahul', '1 of 4'],
        ['GSTR-1', 'Nov', '11 Dec', 'Alvi', '1 of 4'],
        ['GSTR-3B', 'Nov', '20 Dec', 'Anu', '1 of 4'],
        ['TDS return', 'Q3 (Oct – Dec)', '31 Jan', 'Rahul', '0 of 4'],
        ['GSTR-1', 'Oct', '11 Nov', 'Alvi', '4 of 4'],
      ].map((c, i) => ({
        id: 't' + i,
        cells: c,
        status: c[4] === '4 of 4' ? st('Filed', 'green') : c[4] === '0 of 4' ? st('Not started', 'gray') : st('In progress', 'orange'),
        detail: `${c[0]} for ${c[1]} is owned by ${c[3]}. Due ${c[2]}.`,
        actions: c[4] === '4 of 4' ? [{ label: 'Download ARN', done: 'Acknowledgement downloaded' }] : [{ label: 'Open checklist', done: 'Checklist opened' }, { label: 'Remind owner', done: `Reminder sent to ${c[3]}` }],
      })),
    }
  if (s === 'reports')
    return {
      intro: `${leaf} for FY 2026-27, April to November. Click a line to drill into the entries behind it.`,
      cols: ['Account', 'Group', 'This month', 'Last month', 'YTD'],
      primary: 'Export',
      rows: [
        ['Sales', 'Income', '9,20,000', '8,50,400', '58,40,000'],
        ['Purchases', 'Expense', '4,12,000', '3,96,000', '29,10,000'],
        ['Salaries', 'Expense', '3,72,000', '3,72,000', '29,76,000'],
        ['Office rent', 'Expense', '65,000', '65,000', '5,20,000'],
        ['GST payable', 'Liability', '1,24,600', '1,08,200', '—'],
        ['HDFC ••4521', 'Bank', '12,12,000', '11,40,000', '—'],
      ].map((c, i) => ({
        id: 'r' + i,
        cells: c.map((v, k) => (k >= 2 && v !== '—' ? '₹' + v : v)),
        status: st('Final', 'gray'),
        detail: `${c[0]} (${c[1]}). Figures come from approved entries only.`,
        actions: [{ label: 'View entries', done: `Showing entries for ${c[0]}` }],
      })),
    }
  if (s === 'banking')
    return {
      intro: 'Bank lines from HDFC ••4521 and ICICI ••8830. Match each line with an entry in your books.',
      cols: ['Date', 'Narration', 'Account', 'Suggested match', 'Amount'],
      rows: [
        ['27 Nov', 'NEFT MERIDIAN TRA', 'HDFC ••4521', 'INV-1044 · 98%', '₹1,20,000'],
        ['26 Nov', 'UPI ORIONTEX', 'ICICI ••8830', 'INV-1042 · duplicate?', '₹20,000'],
        ['24 Nov', 'CHQ 004512', 'HDFC ••4521', 'No entry yet', '₹36,750'],
        ['22 Nov', 'RENT NOV', 'HDFC ••4521', 'Office rent · 100%', '₹65,000'],
        ['20 Nov', 'SALARY NOV', 'ICICI ••8830', 'Payroll · 100%', '₹3,72,000'],
      ].map((c, i) => ({
        id: 'b' + i,
        cells: c,
        status: c[3].includes('100%') ? st('Matched', 'green') : c[3].startsWith('No') ? st('Missing entry', 'red') : st('Suggested', 'orange'),
        detail: `${c[1]} on ${c[0]} · ${c[2]}. ${c[3]}.`,
        actions: c[3].includes('100%') ? [{ label: 'Unmatch', done: 'Unmatched', to: 'Suggested' }] : [{ label: 'Match', done: 'Matched', to: 'Matched' }, { label: 'Create entry', done: 'Draft entry created', to: 'Matched' }],
      })),
    }
  if (s === 'settings' || s === 'support')
    return {
      intro: s === 'settings' ? 'Organization, financial year, GST and access settings.' : 'Get help from the FinDesk team. Most questions are answered within an hour.',
      cols: ['Item', 'Details', 'Updated', 'By', 'Value'],
      rows: (s === 'settings'
        ? [
            ['Organization', 'Arc Traders Pvt Ltd', '3 Apr', 'Priya', 'Private Ltd'],
            ['Financial year', 'April – March', '3 Apr', 'Priya', 'FY 2026-27'],
            ['GST', 'Registered · Regular', '3 Apr', 'Priya', '32AAACA0000A1Z5'],
            ['Approvals', 'Entries above ₹50,000', '10 Apr', 'Priya', 'Manager'],
          ]
        : [
            ['Getting started guide', 'Set up books in 10 minutes', '—', 'FinDesk', 'Article'],
            ['GST returns help', 'GSTR-1, 3B and 2B matching', '—', 'FinDesk', 'Article'],
            ['Chat with support', 'Mon – Sat, 9am – 7pm', '—', 'FinDesk', 'Live'],
          ]
      ).map((c, i) => ({ id: 's' + i, cells: c, status: st(s === 'settings' ? 'Saved' : 'Open', 'gray'), detail: `${c[0]}: ${c[1]}.`, actions: [{ label: s === 'settings' ? 'Edit' : 'Open', done: `${c[0]} opened` }] })),
    }
  return { intro: `${leaf} recorded this month. Click a row to see details and take action.`, cols: ['Date', 'Party', 'Ref', 'By', 'Amount'], rows: txRows(leaf), primary: `New ${leaf.replace(/s$/, '').toLowerCase()}` }
}

interface Props {
  section: string
  leaf: string
  onToast: (t: string) => void
  onBack: () => void
}

export default function ModulePage({ section, leaf, onToast, onBack }: Props) {
  const base = useMemo(() => spec(section, leaf), [section, leaf])
  const [rows, setRows] = useState(base.rows)
  const [tab, setTab] = useState('All')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const tabs = ['All', ...Array.from(new Set(rows.map((r) => r.status.label)))]
  const shown = rows.filter((r) => (tab === 'All' || r.status.label === tab) && (r.cells.join(' ') + r.status.label).toLowerCase().includes(q.toLowerCase()))
  const cur = rows.find((r) => r.id === open)

  return (
    <div className="mod">
      <header className="mod-head">
        <div>
          <nav className="mod-crumbs" aria-label="Breadcrumb">
            <button type="button" onClick={onBack}>
              Overview
            </button>
            <Ic.right />
            <span>{section}</span>
            {leaf !== section && (
              <>
                <Ic.right />
                <span>{leaf}</span>
              </>
            )}
          </nav>
          <h2>{leaf}</h2>
          <p>{base.intro}</p>
        </div>
        {base.primary && (
          <button type="button" className="mod-primary" onClick={() => onToast(`${base.primary} — form opened`)}>
            <Ic.plus /> {base.primary}
          </button>
        )}
      </header>
      <div className="mod-bar">
        <div className="mod-tabs" role="tablist">
          {tabs.map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
              {t}
              <em>{t === 'All' ? rows.length : rows.filter((r) => r.status.label === t).length}</em>
            </button>
          ))}
        </div>
        <label className="mod-search">
          <Ic.search />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${leaf.toLowerCase()}…`} />
        </label>
      </div>
      <div className="mod-table">
        <table>
          <thead>
            <tr>
              {base.cols.map((c, i) => (
                <th key={c} className={i === base.cols.length - 1 ? 'num' : ''}>
                  {c}
                </th>
              ))}
              <th>Status</th>
              <th aria-label="Open" />
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className={open === r.id ? 'sel' : ''} onClick={() => setOpen(r.id)}>
                {r.cells.map((c, i) => (
                  <td key={i} className={i === r.cells.length - 1 ? 'num' : i === 1 ? 'strong' : ''}>
                    {c}
                  </td>
                ))}
                <td>
                  <span className={`chip ${r.status.tone}`}>{r.status.label}</span>
                </td>
                <td className="chev">
                  <Ic.right />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="mod-empty">Nothing matches. Try another tab or search.</p>}
      </div>

      {cur && (
        <div className="drawer-wrap" onMouseDown={(e) => e.target === e.currentTarget && setOpen(null)}>
          <section className="drawer" role="dialog" aria-modal="true" aria-label={cur.cells[1]}>
            <header className="drawer-head">
              <div>
                <h2>{cur.cells[1]}</h2>
                <p>
                  {leaf} · {cur.cells[0]}
                </p>
              </div>
              <button type="button" className="icon-ghost" aria-label="Close" onClick={() => setOpen(null)}>
                <Ic.x />
              </button>
            </header>
            <div className="sheet">
              <span className={`chip ${cur.status.tone}`}>{cur.status.label}</span>
              <dl>
                {base.cols.map((c, i) => (
                  <div key={c}>
                    <dt>{c}</dt>
                    <dd>{cur.cells[i]}</dd>
                  </div>
                ))}
              </dl>
              <p className="sheet-note">{cur.detail}</p>
              <div className="sheet-acts">
                {cur.actions.map((a, i) => (
                  <button
                    key={a.label}
                    type="button"
                    className={i === 0 ? 'mod-primary' : 'mod-ghost'}
                    onClick={() => {
                      if (a.to) setRows((rs) => rs.map((r) => (r.id === cur.id ? { ...r, status: st(a.to!, a.to === 'Approved' || a.to === 'Matched' ? 'green' : a.to === 'Returned' || a.to === 'Removed' ? 'red' : 'orange'), actions: [{ label: 'Undo', done: 'Restored', to: cur.status.label }] } : r)))
                      onToast(`${a.done} · ${cur.cells[1]}`)
                      setOpen(null)
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
