import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Annotation } from './annotate'
import type { DNode } from './types'
import { swapText } from './textswap'

/* Panels opened from the screens: a detail panel for any row, and a form for New / Add / Record / Edit
   buttons. Everything is filled from what the screen itself shows, so nothing here is made up. */

export function Sheet({ side, title, sub, onClose, children, foot }: {
  side?: boolean; title: string; sub?: string; onClose: () => void; children: ReactNode; foot?: ReactNode
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return createPortal(
    <div className="s-scrim" onMouseDown={onClose}>
      <div className={side ? 's-panel side' : 's-panel'} role="dialog" aria-modal="true" aria-label={swapText(title)} onMouseDown={(e) => e.stopPropagation()}>
        <div className="s-head">
          <div><h2>{swapText(title)}</h2>{sub && <p>{swapText(sub)}</p>}</div>
          <button className="s-x" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 20 20" width="18" height="18"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </div>
        <div className="s-body">{children}</div>
        {foot && <div className="s-foot">{foot}</div>}
      </div>
    </div>,
    document.body,
  )
}

/* ---- Row details ---- */

const textsOf = (n: DNode): DNode[] => (n.hid ? [] : n.tx ? [n] : (n.k ?? []).flatMap(textsOf))
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

function absX(n: DNode, anc: DNode, ann: Annotation) {
  let x = n.x
  for (let p = ann.parent.get(n.i); p && p !== anc; p = ann.parent.get(p.i)) if (p.t !== 'GROUP' && p.t !== 'BOOLEAN_OPERATION') x += p.x
  return x
}

/** Label → value pairs for a table row, using the table's header row when there is one. */
export function rowPairs(row: DNode, ann: Annotation): { title: string; sub?: string; pairs: [string, string][] } {
  row = ann.byId.get(row.i) ?? row // the layout as designed (screens are stretched to fit the window when shown)
  const cells = (row.k ?? []).filter((c) => !c.hid && textsOf(c).length)
  const texts = textsOf(row).map((t) => clean(t.tx!.c)).filter(Boolean)
  // header: the nearest earlier sibling (of the row or of its parent) that isn't a row and has 2+ texts
  let header: DNode | undefined
  let anc: DNode | undefined
  for (let r: DNode | undefined = row, depth = 0; r && depth < 2 && !header; r = ann.parent.get(r.i), depth++) {
    const p = ann.parent.get(r.i)
    if (!p) break
    const sibs = (p.k ?? []).filter((c) => !c.hid && c.y < r!.y && ann.roles.get(c.i)?.kind !== 'row')
    header = sibs.reverse().find((c) => textsOf(c).length >= 2 && textsOf(c).every((t) => t.tx!.c.length < 30))
    anc = p
  }
  const pairs: [string, string][] = []
  if (header && anc && cells.length >= 2) {
    const heads = textsOf(header).map((t) => ({ x: absX(t, anc!, ann), c: clean(t.tx!.c) }))
    for (const c of cells) {
      const cx = absX(c, anc, ann)
      const h = heads.filter((t) => t.x >= cx - 12 && t.x < cx + c.w).map((t) => t.c)[0]
      const v = textsOf(c).map((t) => clean(t.tx!.c)).filter(Boolean).join(' · ')
      if (v) pairs.push([h ?? '', v])
    }
  } else {
    for (const c of cells.length >= 2 ? cells : textsOf(row)) {
      const v = textsOf(c).map((t) => clean(t.tx!.c)).filter(Boolean).join(' · ')
      if (v) pairs.push(['', v])
    }
  }
  // Title: the name in the row (Entry, Vendor, Customer…), not a date or an amount
  const isPlain = (t: string) => /[a-z]{3}/i.test(t) && !/^(\d{1,2} [A-Z][a-z]{2}|today|yesterday|₹)/i.test(t)
  const named = pairs.find(([k]) => /entry|vendor|customer|name|member|party|item|account|ledger|document|employee|person|task|notice|return/i.test(k))
  const title = named?.[1].split(' · ')[0] ?? texts.find(isPlain) ?? texts[0] ?? 'Details'
  const rest = named ? named[1].split(' · ').slice(1).join(' · ') : texts[texts.indexOf(title) + 1]
  const sub = rest && rest !== title ? rest : undefined
  // the first pair usually repeats the title; keep it only when it adds something
  if (pairs[0] && pairs[0][1].startsWith(title) && pairs[0][1].length - title.length < 4) pairs.shift()
  return { title, sub, pairs }
}

export function DetailSheet({ title, sub, pairs, actions, onClose }: {
  title: string; sub?: string; pairs: [string, string][]; onClose: () => void
  actions: { label: string; primary?: boolean; danger?: boolean; onClick: () => void }[]
}) {
  return (
    <Sheet side title={title} sub={sub} onClose={onClose}
      foot={actions.map((a) => <button key={a.label} className={a.primary ? 's-btn primary' : a.danger ? 's-btn danger' : 's-btn'} onClick={a.onClick}>{swapText(a.label)}</button>)}>
      <dl className="s-dl">
        {pairs.map(([k, v], i) => (
          <div key={i} className={k ? '' : 'nolabel'}>{k && <dt>{k}</dt>}<dd>{swapText(v)}</dd></div>
        ))}
      </dl>
    </Sheet>
  )
}

/* ---- Forms ---- */

export interface Field { key: string; label: string; type?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'email' | 'time'; options?: string[]; required?: boolean; hint?: string }

const TEAM = ['Priya Nair', 'Alvi Thomas', 'Rahul Kumar', 'Anu Joseph', 'Meera Suresh', 'Joel Mathew']
const GST = ['0%', '5%', '12%', '18%', '28%']
const BANKS = ['HDFC ••4521', 'ICICI ••8830', 'SBI OD ••6617', 'Cash']
const today = () => new Date().toISOString().slice(0, 10)

/** Which fields a button's form asks for, from the button's own words. */
export function formFor(label: string): { title: string; fields: Field[]; submit: string; done: string } {
  const l = label.toLowerCase()
  const f = (title: string, fields: Field[], submit = 'Save', done = `${title.replace(/^(New|Add|Record|Create) /i, '')} saved`) => ({ title, fields, submit, done: done.charAt(0).toUpperCase() + done.slice(1) })
  if (/invoice/.test(l)) return f('New sales invoice', [
    { key: 'party', label: 'Customer', required: true }, { key: 'no', label: 'Invoice number', hint: 'INV-2026-1184' },
    { key: 'date', label: 'Invoice date', type: 'date' }, { key: 'amt', label: 'Amount before tax (₹)', type: 'number', required: true },
    { key: 'gst', label: 'GST rate', type: 'select', options: GST }, { key: 'note', label: 'Notes', type: 'textarea' }], 'Save invoice', 'Invoice saved and sent for approval')
  if (/bill/.test(l)) return f('New purchase bill', [
    { key: 'party', label: 'Vendor', required: true }, { key: 'no', label: 'Bill number' }, { key: 'date', label: 'Bill date', type: 'date' },
    { key: 'amt', label: 'Amount before tax (₹)', type: 'number', required: true }, { key: 'gst', label: 'GST rate', type: 'select', options: GST },
    { key: 'note', label: 'Notes', type: 'textarea' }], 'Save bill', 'Bill saved and sent for approval')
  if (/expense/.test(l)) return f('Record expense', [
    { key: 'cat', label: 'Category', type: 'select', options: ['Rent', 'Utilities', 'Travel', 'Professional fees', 'Office supplies', 'Other'], required: true },
    { key: 'amt', label: 'Amount (₹)', type: 'number', required: true }, { key: 'date', label: 'Date', type: 'date' },
    { key: 'from', label: 'Paid from', type: 'select', options: BANKS }, { key: 'note', label: 'What was it for?', type: 'textarea' }], 'Save expense', 'Expense saved and sent for approval')
  if (/payment/.test(l)) return f('Record payment', [
    { key: 'party', label: 'Paid to', required: true }, { key: 'amt', label: 'Amount (₹)', type: 'number', required: true },
    { key: 'date', label: 'Date', type: 'date' }, { key: 'from', label: 'Paid from', type: 'select', options: BANKS },
    { key: 'mode', label: 'Mode', type: 'select', options: ['NEFT', 'RTGS', 'UPI', 'Cheque', 'Cash'] }], 'Save payment', 'Payment saved and sent for approval')
  if (/receipt/.test(l)) return f('Record receipt', [
    { key: 'party', label: 'Received from', required: true }, { key: 'amt', label: 'Amount (₹)', type: 'number', required: true },
    { key: 'date', label: 'Date', type: 'date' }, { key: 'to', label: 'Deposited to', type: 'select', options: BANKS },
    { key: 'mode', label: 'Mode', type: 'select', options: ['NEFT', 'UPI', 'Cheque', 'Cash'] }], 'Save receipt', 'Receipt saved')
  if (/journal/.test(l)) return f('New journal entry', [
    { key: 'dr', label: 'Debit ledger', required: true }, { key: 'cr', label: 'Credit ledger', required: true },
    { key: 'amt', label: 'Amount (₹)', type: 'number', required: true }, { key: 'date', label: 'Date', type: 'date' },
    { key: 'note', label: 'Narration', type: 'textarea' }], 'Save journal', 'Journal saved and sent for approval')
  if (/ledger|account$|new account/.test(l) && !/bank|add account/.test(l)) return f(/ledger/.test(l) ? 'New ledger' : 'New account', [
    { key: 'name', label: 'Name', required: true },
    { key: 'grp', label: 'Group', type: 'select', options: ['Sundry debtors', 'Sundry creditors', 'Bank accounts', 'Direct expenses', 'Indirect expenses', 'Sales', 'Purchases', 'Duties & taxes'] },
    { key: 'open', label: 'Opening balance (₹)', type: 'number' }])
  if (/add account|bank/.test(l)) return f('Add bank account', [
    { key: 'bank', label: 'Bank', required: true }, { key: 'no', label: 'Account number', required: true }, { key: 'ifsc', label: 'IFSC' },
    { key: 'type', label: 'Type', type: 'select', options: ['Current', 'Savings', 'Overdraft', 'Credit card'] }], 'Add account', 'Bank account added')
  if (/role/.test(l)) return f(/duplicate/.test(l) ? 'Duplicate role' : 'New role', [
    { key: 'name', label: 'Role name', required: true },
    { key: 'areas', label: 'Can work on', type: 'select', options: ['All areas', 'Sales & receipts', 'Purchases & payments', 'Banking', 'GST & TDS', 'Expenses'] },
    { key: 'appr', label: 'Approval', type: 'select', options: ['Prepares only', 'First review', 'Final approval'] }], 'Save role', 'Role saved')
  if (/folder/.test(l)) return f('New folder', [{ key: 'name', label: 'Folder name', required: true }], 'Create folder', 'Folder created')
  if (/notice/.test(l)) return f('Add notice', [
    { key: 'type', label: 'Notice type', type: 'select', options: ['ASMT-10', 'DRC-01', 'REG-03', 'Income tax 143(1)', 'Other'], required: true },
    { key: 'ref', label: 'Reference number' }, { key: 'date', label: 'Reply due by', type: 'date' }, { key: 'note', label: 'What does it ask for?', type: 'textarea' }], 'Save notice', 'Notice added')
  if (/reminder/.test(l)) return f('Add reminder', [
    { key: 'what', label: 'Remind me about', required: true }, { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'who', label: 'Also remind', type: 'select', options: ['Only me', ...TEAM.slice(1)] }], 'Add reminder', 'Reminder added')
  if (/task|assign/.test(l)) return f('Assign task', [
    { key: 'task', label: 'Task', required: true }, { key: 'who', label: 'Assign to', type: 'select', options: TEAM.slice(1), required: true },
    { key: 'date', label: 'Due date', type: 'date' }, { key: 'note', label: 'Notes', type: 'textarea' }], 'Assign', 'Task assigned')
  if (/challan|tds/.test(l)) return f(/challan/.test(l) ? 'Create challan 281' : 'Record TDS', [
    { key: 'sec', label: 'Section', type: 'select', options: ['192 · Salaries', '194C · Contractors', '194I · Rent', '194J · Professional', '194Q · Goods'], required: true },
    { key: 'amt', label: 'Amount (₹)', type: 'number', required: true }, { key: 'per', label: 'For the month', type: 'select', options: ['December 2026', 'November 2026', 'October 2026'] }],
  /challan/.test(l) ? 'Create challan' : 'Save', /challan/.test(l) ? 'Challan 281 created — ready to pay' : 'TDS saved')
  if (/request/.test(l)) return f('New request', [
    { key: 'sub', label: 'Subject', required: true }, { key: 'note', label: 'Tell us more', type: 'textarea', required: true }], 'Send request', 'Request sent — we’ll reply within a day')
  if (/call|book/.test(l)) return f('Book a 30 min call', [
    { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'time', label: 'Time', type: 'select', options: ['10:00 AM', '11:30 AM', '2:00 PM', '3:30 PM', '5:00 PM'], required: true },
    { key: 'note', label: 'What would you like to talk about?', type: 'textarea' }], 'Book call', 'Call booked — we’ll email you a link')
  if (/profile/.test(l)) return f('Edit organisation profile', [
    { key: 'name', label: 'Organisation name', required: true }, { key: 'gstin', label: 'GSTIN' }, { key: 'addr', label: 'Address', type: 'textarea' }], 'Save changes', 'Profile updated')
  if (/plan/.test(l)) return f('Manage plan', [
    { key: 'plan', label: 'Plan', type: 'select', options: ['Starter · up to 3 people', 'Team · up to 10 people', 'Firm · unlimited people'], required: true },
    { key: 'bill', label: 'Billing', type: 'select', options: ['Yearly', 'Monthly'] }], 'Update plan', 'Plan updated')
  if (/file|review & file/.test(l)) return f('Review & file', [
    { key: 'ret', label: 'Return', type: 'select', options: ['GSTR-1', 'GSTR-3B', 'GSTR-9'], required: true },
    { key: 'ok', label: 'I have checked the figures', type: 'select', options: ['Yes, file it', 'Not yet'], required: true }], 'Send for filing', 'Sent to Alvi for filing')
  const name = label.replace(/^(new|add|record|create)\s+/i, '')
  return f(label, [{ key: 'name', label: name.charAt(0).toUpperCase() + name.slice(1) || 'Name', required: true }, { key: 'note', label: 'Notes', type: 'textarea' }])
}

export function FormSheet({ title, fields, submit, onSubmit, onClose }: {
  title: string; fields: Field[]; submit: string; onSubmit: (v: Record<string, string>) => void; onClose: () => void
}) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.filter((f) => f.type === 'date').map((f) => [f.key, today()])))
  const ready = fields.every((f) => !f.required || (v[f.key] ?? '').trim())
  const set = (k: string, val: string) => setV((s) => ({ ...s, [k]: val }))
  return (
    <Sheet title={title} onClose={onClose}
      foot={<>
        <button className="s-btn" onClick={onClose}>Cancel</button>
        <button className="s-btn primary" disabled={!ready} onClick={() => onSubmit(v)}>{submit}</button>
      </>}>
      <form className="s-form" onSubmit={(e) => { e.preventDefault(); if (ready) onSubmit(v) }}>
        {fields.map((f, i) => (
          <label key={f.key}>
            <span>{f.label}{f.required && <em> *</em>}</span>
            {f.type === 'select' ? (
              <select value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} autoFocus={i === 0}>
                <option value="" disabled>Select</option>
                {f.options!.map((o) => <option key={o}>{o}</option>)}
              </select>
            ) : f.type === 'textarea' ? (
              <textarea rows={3} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} autoFocus={i === 0} />
            ) : (
              <input type={f.type ?? 'text'} inputMode={f.type === 'number' ? 'decimal' : undefined} min={f.type === 'number' ? 0 : undefined}
                placeholder={f.hint ?? ''} value={v[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} autoFocus={i === 0} />
            )}
          </label>
        ))}
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}

/** A note is required before something is sent back. */
export function NoteSheet({ title, sub, submit, onSubmit, onClose }: { title: string; sub?: string; submit: string; onSubmit: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState('')
  const reasons = ['Wrong GST rate', 'Bill or document missing', 'Amount doesn’t match', 'Wrong ledger', 'Possible duplicate']
  return (
    <Sheet title={title} sub={sub} onClose={onClose}
      foot={<><button className="s-btn" onClick={onClose}>Cancel</button><button className="s-btn primary" disabled={!note.trim()} onClick={() => onSubmit(note)}>{submit}</button></>}>
      <div className="s-form">
        <div className="s-chips">{reasons.map((r) => <button key={r} className={note === r ? 'on' : ''} onClick={() => setNote(r)}>{r}</button>)}</div>
        <label><span>Note for the preparer <em>*</em></span><textarea rows={4} autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="Say what needs fixing" /></label>
      </div>
    </Sheet>
  )
}
