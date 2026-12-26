import type { MouseEvent as RME } from 'react'
import type { Behavior, UI } from '../design/Interactive'
import type { Override } from '../design/render'
import type { DNode } from '../design/types'
import { NoteSheet, Sheet } from '../design/sheets'
import { appPath } from '../design/routes'
import { swapText } from '../design/textswap'
import { setText } from './screens'

/* What the manager checks: the KPI cards open their reports, the reconciliation shows the bank statement
   the accountant uploaded, and the TDS screen lists payments entered without TDS. */

const textsOf = (n: DNode): string[] => (n.hid ? [] : n.tx ? [n.tx.c.trim()] : (n.k ?? []).flatMap(textsOf))
const clickProps = (fn: (e: RME<HTMLElement>) => void, label: string) => ({
  role: 'link', tabIndex: 0, 'aria-label': label,
  onClick: (e: RME<HTMLElement>) => { e.stopPropagation(); fn(e) },
  onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); fn(e as unknown as RME<HTMLElement>) } },
})

/* ---- Dashboard KPI cards ---- */

/** Receivables and Payables cards open the report with the party-wise list. */
export function kpiBehavior(): Behavior {
  const target = (n: DNode) => {
    if (n.n !== 'Payment Metric') return
    const label = textsOf(n)[0] ?? ''
    if (/^Receivables/i.test(label)) return { slug: 'reports-receivables', label: 'Open Receivables report' }
    if (/^Payables/i.test(label)) return { slug: 'reports-payables', label: 'Open Payables report' }
  }
  return {
    patch(n, ui): Override | undefined {
      const t = target(n)
      if (!t) return
      return { className: 'd-card d-click', props: { ...clickProps(() => ui.nav(appPath(t.slug)), t.label), title: t.label } }
    },
  }
}

/* ---- Bank statement uploaded for the reconciliation ---- */

interface Uploaded { name: string; url: string; type: string; at: Date }
let statement: Uploaded | null = null

const isStatementFile = (c: string) => /_Statement_.*\.pdf$/i.test(c)
const when = (d: Date) => d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

function keep(files: File[], ui: UI) {
  const f = files[0]
  if (statement) URL.revokeObjectURL(statement.url)
  statement = { name: f.name, url: URL.createObjectURL(f), type: f.type, at: new Date() }
  ui.toast(`“${f.name}” uploaded — the manager can open it from Reconciliation`)
  ui.setValue('__stmt', String(Date.now())) // redraw with the new file
  return true
}

function openFile(ui: UI) {
  if (!statement) return false
  const a = document.createElement('a')
  a.href = statement.url
  a.download = statement.name
  a.click()
  ui.toast(`Downloading ${statement.name}`)
  return true
}

/** Texts that name the statement file show the uploaded one. */
function statementText(n: DNode): Override | undefined {
  const c = n.tx?.c
  if (!c || !statement) return
  if (isStatementFile(c)) return setText(n, statement.name)
  if (/^1 – 16 Dec 2026 · (236 lines · )?uploaded by \w+, 16 Dec, 9:30 AM$/.test(c)) return setText(n, `Uploaded ${when(statement.at)} · ${statement.type.includes('pdf') ? 'PDF' : statement.type || 'file'}`)
}

const PICK = 'stmt-upload'
const pick = () => (document.getElementById(PICK) as HTMLInputElement | null)?.click()

export function reconciliationBehavior(): Behavior {
  return {
    patch(n, ui) {
      // "Not uploaded" on a bank card: the accountant uploads that month's statement from here.
      if (n.tx?.c.trim() === 'Not uploaded') {
        if (statement) return setText(n, 'Uploaded today')
        return { props: { ...clickProps(pick, 'Upload bank statement'), title: 'Upload bank statement' }, style: { cursor: 'pointer', textDecoration: 'underline' } }
      }
      void ui
      return statementText(n)
    },
    overlay: (ui) => <input id={PICK} type="file" accept="application/pdf,image/*,.csv,.xlsx" hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; if (f.length) keep(f, ui); e.target.value = '' }} />,
    onFiles: keep,
    onAction(a, ui) {
      const l = a.label.trim()
      if (/^download$/i.test(l) && textsOf(ui.ann.parent.get(a.node.i) ?? a.node).some((t) => /^View statement$/.test(t))) return openFile(ui)
      if (isStatementFile(l) || /^statement · dec$/i.test(l) || /^earlier statements$/i.test(l)) { ui.nav(appPath('banking-bank-statement')); return true }
    },
  }
}

/** The statement drawer: closes back to Reconciliation; shows the uploaded file when there is one. */
export function statementBehavior(): Behavior {
  const back = (ui: UI) => ui.nav(appPath('banking-reconciliation'))
  return {
    patch(n, ui): Override | undefined {
      if (n.n === 'Scrim') return { props: { onClick: (e: RME<HTMLElement>) => { e.stopPropagation(); back(ui) }, 'aria-label': 'Close statement' }, style: { cursor: 'pointer' } }
      if (n.tx?.c.trim() === '✕') {
        return { props: clickProps(() => back(ui), 'Close statement'), style: { cursor: 'pointer' } }
      }
      // The table of statement lines becomes the uploaded file itself.
      if (statement && n.k?.[0]?.k?.some((c) => c.tx?.c === 'Narration') && n.w > 600) {
        const s = statement
        return {
          replace: (box) => (
            <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: 8 }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', font: '500 13px Inter, sans-serif', color: '#505d56' }}>
                <span>Uploaded statement · {s.name}</span>
                <a href={s.url} target="_blank" rel="noopener" style={{ color: '#1e4634', fontWeight: 600 }}>Open in new tab</a>
              </div>
              {s.type.startsWith('image/')
                ? <img src={s.url} alt={s.name} style={{ flex: 1, minHeight: 0, objectFit: 'contain', border: '1px solid #e8e1d3', borderRadius: 10, background: '#fff' }} />
                : s.type.includes('pdf')
                  ? <iframe src={s.url} title={s.name} style={{ flex: 1, border: '1px solid #e8e1d3', borderRadius: 10, background: '#fff' }} />
                  : <div style={{ flex: 1, display: 'grid', placeItems: 'center', border: '1px dashed #dcd3c1', borderRadius: 10, font: '400 14px Inter, sans-serif', color: '#6a7b72' }}>This file type can’t be previewed here. Use Open in new tab.</div>}
            </div>
          ),
        }
      }
      return statementText(n)
    },
    onFiles: keep,
    onAction(a, ui) {
      const l = a.label.trim()
      if (l === '✕') { back(ui); return true }
      if (/^download pdf$/i.test(l)) return openFile(ui) || undefined
    },
  }
}

/* ---- TDS: payments entered without TDS ---- */

interface Missed { party: string; section: string; nature: string; paid: string; date: string; by: string; tds: string; rate: string; limit: string; why: string }
const MISSED: Missed[] = [
  { party: 'Metro Movers', section: '194C', nature: 'Contractor (transport)', paid: '₹45,000', date: '16 Dec', by: 'Rahul', tds: '₹900', rate: '2% (firm)', limit: '₹30,000 in one payment, or ₹1,00,000 in the year', why: 'One payment of ₹45,000 is above ₹30,000' },
  { party: 'Bright Print House', section: '194C', nature: 'Contractor (printing)', paid: '₹22,000', date: '12 Dec', by: 'Anu', tds: '₹2,160', rate: '2% on the year’s ₹1,08,000', limit: '₹30,000 in one payment, or ₹1,00,000 in the year', why: 'Payments this year total ₹1,08,000, above ₹1,00,000' },
  { party: 'Lakeview Properties', section: '194-I', nature: 'Office rent', paid: '₹60,000', date: '5 Dec', by: 'Joel', tds: '₹6,000', rate: '10%', limit: '₹50,000 rent in a month', why: 'Rent of ₹60,000 a month is above ₹50,000' },
]

function MissedPanel({ ui, focus, onDone }: { ui: UI; focus?: string; onDone: (party: string, msg: string) => void }) {
  const close = () => ui.sheet(null)
  const named = MISSED.map((m) => ({ ...m, by: swapText(m.by) }))
  const list = focus ? [...named.filter((m) => m.party === focus), ...named.filter((m) => m.party !== focus)] : named
  return (
    <Sheet side title="TDS not deducted" sub="These payments crossed the TDS limit for their section but were entered without TDS. Add the TDS or send the entry back to the person who made it." onClose={close}>
      <div className="tds-sum"><span>TDS to recover</span><b>₹9,060</b><small>3 payments · deposit with December’s TDS by 7 Jan</small></div>
      {list.map((m) => (
        <div key={m.party} className={`tds-item${m.party === focus ? ' on' : ''}`}>
          <div className="tds-top"><b>{m.party}</b><span className="tds-amt">TDS {m.tds}</span></div>
          <dl className="s-dl">
            <div><dt>Section</dt><dd>{m.section} · {m.nature}</dd></div>
            <div><dt>Paid</dt><dd>{m.paid} on {m.date} · entered by {m.by}</dd></div>
            <div><dt>TDS limit</dt><dd>{m.limit}</dd></div>
            <div><dt>Why TDS applies</dt><dd>{m.why}</dd></div>
            <div><dt>TDS to deduct</dt><dd>{m.tds} at {m.rate}</dd></div>
          </dl>
          <div className="tds-act">
            <button className="s-btn primary" onClick={() => { close(); onDone(m.party, `TDS ${m.tds} added to the ${m.party} payment`) }}>Add TDS</button>
            <button className="s-btn" onClick={() => ui.sheet(<NoteSheet title={`Send back to ${m.by}`} sub={`${m.party} · ${m.section} · TDS ${m.tds} was not deducted`} submit="Send back" onClose={() => ui.sheet(<MissedPanel ui={ui} focus={m.party} onDone={onDone} />)} onSubmit={() => { close(); onDone(m.party, `Sent back to ${m.by} to add TDS`) }} />)}>Send back to {m.by}</button>
          </div>
        </div>
      ))}
      <p className="tds-note">FinDesk checks each payment against the TDS limit for its section, so missed TDS shows up here while you review.</p>
    </Sheet>
  )
}

export function tdsBehavior(): Behavior {
  // The item frames in the "TDS not deducted" card: the smallest frame holding a party name and its buttons.
  const itemOf = (id: string, ui: UI): { node: DNode; party: string } | undefined => {
    for (let p: DNode | undefined = ui.ann.byId.get(id); p; p = ui.ann.parent.get(p.i)) {
      const t = textsOf(p)
      const party = MISSED.find((m) => t[0] === m.party)?.party
      if (party && t.some((x) => x === 'Add TDS')) return { node: p, party }
      if (t.includes('TDS not deducted') && t.length > 6) return
    }
  }
  const done = (ui: UI) => (party: string, msg: string) => {
    const t = ui.findText(party)
    const item = t && itemOf(t.i, ui)
    if (item) ui.hide(item.node.i)
    ui.toast(msg)
  }
  const panel = (ui: UI, focus?: string) => ui.sheet(<MissedPanel ui={ui} focus={focus} onDone={done(ui)} />)
  return {
    patch(n, ui): Override | undefined {
      if (n.n === 'Card · TDS not deducted' || (n.k && textsOf(n)[1] === 'TDS not deducted' && textsOf(n)[0] === '⚠')) return { className: 'd-card' }
      const item = MISSED.find((m) => textsOf(n)[0] === m.party && n.t === 'FRAME' && textsOf(n).includes('Add TDS') && textsOf(n).length <= 8)
      if (item) return { className: 'd-click', props: { ...clickProps(() => panel(ui, item.party), `${item.party}: TDS not deducted`) }, style: { cursor: 'pointer' } }
    },
    onAction(a, ui) {
      const l = a.label.trim()
      const item = itemOf(a.node.i, ui)
      if (/^add tds$/i.test(l) && item) { const m = MISSED.find((x) => x.party === item.party)!; done(ui)(m.party, `TDS ${m.tds} added to the ${m.party} payment`); return true }
      if (/^send back to /i.test(l) && item) {
        const m0 = MISSED.find((x) => x.party === item.party)!
        const m = { ...m0, by: swapText(m0.by) }
        ui.sheet(<NoteSheet title={`Send back to ${m.by}`} sub={`${m.party} · ${m.section} · TDS ${m.tds} was not deducted`} submit="Send back" onClose={() => ui.sheet(null)} onSubmit={() => { ui.sheet(null); done(ui)(m.party, `Sent back to ${m.by} to add TDS`) }} />)
        return true
      }
      if (/^not deducted/i.test(l) || /^tds not deducted$/i.test(l) || /^3 payments crossed/i.test(l)) { panel(ui); return true }
      if (item) { panel(ui, item.party); return true }
    },
  }
}
