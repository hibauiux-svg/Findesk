import { useEffect, useLayoutEffect, useRef, type MouseEvent as RME, type ReactNode } from 'react'
import type { Behavior, UI } from '../design/Interactive'
import type { Override } from '../design/render'
import type { DNode } from '../design/types'
import { FormSheet, NoteSheet, formFor } from '../design/sheets'
import { appPath } from '../design/routes'
import { setText } from './screens'
import type { Member as Invited } from './team'

/* Dashboard: Team progress and TDS rows open their details right under the row, and the month picker
   in Team progress switches the whole card to that month. */

const MONTH_ID = '1123:9142'
const MONTH_FIELD = '1123:9140'
const TEAM_ROWS = ['1123:9152', '1123:9176', '1123:9200', '1123:9226', '1123:9254']
const TDS_ROWS = ['1123:8963', '1123:8987', '1123:9018', '1123:9043']
const TEAM_CARD = '1123:9125'
const TDS_CARD = '1123:8948'
const TEAM_ROW_H = 65
const TDS_ROW_H = 48
const TDS_ROW_MAX = 64
const HEAD_RING = '1123:9128'
const HEAD_SUB = '1123:9134'

// Financial-year order, as the month picker lists them. The design shows November (the current month).
const FY = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March']
const NOW = FY.indexOf('November')
const short = (m: string) => m.slice(0, 3)
const CAL = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const shiftDate = (d: string, by: number) => d.replace(/\b([A-Z][a-z]{2})\b/, (m) => {
  const i = CAL.indexOf(m)
  return i < 0 ? m : CAL[(((i + by) % 12) + 12) % 12]
})

interface Member { done: number; total: number; steps?: string[]; note?: string }
const TEAM: Record<string, Member> = {
  '1123:9152': { done: 1, total: 4, steps: ['Collect sales invoices', 'Match with books', 'Manager review', 'File on GST portal'], note: '186 sales invoices pulled from Tally. Matching with the books is next.' },
  '1123:9176': { done: 1, total: 4, steps: ['Work out TDS', 'Prepare challan', 'Approve payment', 'Post entries'], note: 'TDS worked out for 21 deductions. The challan is being prepared.' },
  '1123:9200': { done: 7, total: 10, note: '42 bills this month — 7 of 10 batches entered. 3 batches left (Kochi Steel, Malabar Packaging, Sri Ganesh Traders).' },
  '1123:9226': { done: 4, total: 9, note: 'ICICI ••8830 — 4 of 9 weeks matched. Waiting on the bank statement for the rest.' },
  '1123:9254': { done: 8, total: 8, note: 'All 8 expense batches entered and sent for review.' },
}

const rowOf = (id: string, ui: UI, rows: string[]) => {
  if (rows.includes(id)) return id
  for (let p = ui.ann.parent.get(id); p; p = ui.ann.parent.get(p.i)) if (rows.includes(p.i)) return p.i
}
/** New text for a fixed-width label: the label widens so the words don't wrap or clip. */
const fit = (n: DNode, c: string, color?: string): Override => {
  const o = setText(n, c)
  if (color && o.patch?.tx) o.patch.tx = { ...o.patch.tx, seg: o.patch.tx.seg.map((g) => ({ ...g, fl: [{ t: 'S', a: 1, c: color }] })) }
  return { patch: { ...o.patch, w: Math.max(n.w, Math.ceil(c.length * (n.tx!.seg[0]?.z ?? 12) * 0.72)) } }
}
const textsOf = (n: DNode): string[] => (n.hid ? [] : n.tx ? [n.tx.c.trim()] : (n.k ?? []).flatMap(textsOf))

/** A progress ring drawn for any percentage (the design's ring is a fixed arc). */
function Ring({ size, pct }: { size: number; pct: number }) {
  const sw = size * 0.11
  const r = size / 2 - sw / 2
  const c = 2 * Math.PI * r
  const color = pct >= 100 ? '#1f8a52' : '#f4a93b'
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: 'absolute', left: 0, top: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f1ece1" strokeWidth={sw} />
      {pct > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={sw} strokeDasharray={`${(c * pct) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
    </svg>
  )
}

/** Fills the TDS card's spare space with the next deposit, taken from the card's own first row. */
function TdsReminder({ top, h, onOpen }: { top: number; h: number; onOpen: () => void }) {
  return (
    <div className={h < 60 ? 'dd-remind one' : 'dd-remind'} style={{ top, height: Math.min(h, 72) }} onClick={(e) => e.stopPropagation()}>
      <div><b>Next: December TDS · ₹48,600</b><span>18 deductions so far · deposit by 7 Jan to avoid 1.5% interest a month</span></div>
      <button onClick={onOpen}>Open TDS</button>
    </div>
  )
}

const OPEN = '__dash-open'
const OPEN_H = '__dash-open-h'

/** Where everything moves while a row is open: rows under it, the card that holds it and the cards below. */
function layoutFor(ui: UI): { row: string; h: number; shift: Map<string, number>; grow: Set<string> } | undefined {
  const row = ui.value(OPEN)
  const r = row ? ui.ann.byId.get(row) : undefined
  if (!r) return
  const h = Number(ui.value(OPEN_H)) || 220
  const shift = new Map<string, number>()
  const grow = new Set<string>()
  let cur: DNode = r
  for (let p = ui.ann.parent.get(cur.i); p; cur = p, p = ui.ann.parent.get(p.i)) {
    for (const sib of p.k ?? []) {
      const below = sib.y >= cur.y + cur.h - 2
      const overlaps = sib.x < cur.x + cur.w && sib.x + sib.w > cur.x
      if (sib !== cur && below && overlaps) shift.set(sib.i, h)
    }
    if (!ui.ann.parent.get(p.i)) break // the screen itself: the page scrolls instead
    grow.add(p.i)
  }
  return { row, h, shift, grow }
}

/** The details, drawn right under their row in the same tint, so it's clear which row they belong to. */
function Expand({ ui, children }: { ui: UI; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight
    if (h && Math.abs(h - (Number(ui.value(OPEN_H)) || 0)) > 1) ui.setValue(OPEN_H, String(h))
  })
  useEffect(() => {
    const t = window.setTimeout(() => ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 80)
    return () => window.clearTimeout(t)
  }, [])
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  return (
    <div ref={ref} className="dd-inline" onClick={stop} onMouseDown={stop} onKeyDown={stop} role="region" aria-label="Details">
      {children}
    </div>
  )
}

export function dashboardBehavior(team: Invited[] = []): Behavior {
  const shut = (ui: UI) => { ui.close(); ui.setValue(OPEN, '') }
  const month = (ui: UI) => {
    const m = ui.text(MONTH_ID).trim().split(' ')[0]
    return FY.includes(m) ? m : 'November'
  }
  // How a member's work looks in the chosen month: earlier months are finished, later ones not started.
  const stateFor = (id: string, ui: UI) => {
    const m = TEAM[id]
    const i = FY.indexOf(month(ui))
    if (i === NOW) return { ...m, when: 0 }
    return i < NOW ? { ...m, done: m.total, when: -1 } : { ...m, done: 0, when: 1 }
  }

  function TeamDetail({ id, ui }: { id: string; ui: UI }) {
    const n = ui.ann.byId.get(id)!
    const [name, role, work, workSub, , , , due, dueIn] = textsOf(n)
    const t = textsOf(n)
    const title = t.find((x) => / · /.test(x)) ?? work
    const sub = t[t.indexOf(title) + 1] ?? workSub
    const st = stateFor(id, ui)
    const first = name.split(' ')[0]
    const mon = month(ui)
    const by = FY.indexOf(mon) - NOW
    const steps = st.steps
    return (
      <div className="dd">
        <div className="dd-grid">
          <div><small>Working on</small><b>{title.replace(/\bNov\b/, short(mon))}</b><span>{sub}</span></div>
          <div><small>Due</small><b>{shiftDate(t.find((x) => /^\d+ [A-Z][a-z]{2}$/.test(x)) ?? due, by)}</b><span>{st.when < 0 ? 'Completed on time' : st.when > 0 ? 'Not started yet' : t.find((x) => /^In \d+|^Tomorrow$|^Completed$/.test(x)) ?? dueIn}</span></div>
          <div><small>Role</small><b>{role}</b><span>{st.done} of {st.total} {steps ? 'steps' : 'done'}</span></div>
        </div>
        {steps ? (
          <ol className="dd-steps">
            {steps.map((s, i) => <li key={s} className={i < st.done ? 'done' : i === st.done ? 'now' : ''}><i>{i < st.done ? '✓' : i + 1}</i>{s}</li>)}
          </ol>
        ) : (
          <div className="dd-bar"><span style={{ width: `${(st.done / st.total) * 100}%`, background: st.done >= st.total ? '#1f8a52' : '#f4a93b' }} /></div>
        )}
        <p className="dd-note">{st.when < 0 ? `Everything for ${mon} was finished and approved.` : st.when > 0 ? `${mon}’s work opens at the start of the month.` : st.note}</p>
        <div className="dd-actions">
          <button className="s-btn primary" onClick={() => { shut(ui); ui.toast(`Message sent to ${first}`) }}>Message {first}</button>
          <button className="s-btn" onClick={() => {
            shut(ui)
            const f = formFor('Assign task')
            ui.sheet(<FormSheet title={`Assign task to ${first}`} fields={f.fields.filter((x) => x.key !== 'who')} submit="Assign" onClose={() => ui.sheet(null)} onSubmit={() => { ui.sheet(null); ui.toast(f.done) }} />)
          }}>Assign task</button>
          <button className="s-btn" onClick={() => { shut(ui); ui.nav(appPath('review-work-status')) }}>Open in Work status</button>
        </div>
      </div>
    )
  }

  const TDS: Record<string, { lines?: [string, string, string][]; checks?: [string, boolean][]; note: string; actions: (ui: UI) => ReactNode }> = {
    '1123:8963': {
      lines: [['194C · Contractors', '8 deductions', '₹21,400'], ['194J · Professional fees', '6 deductions', '₹18,200'], ['192 · Salaries', '4 deductions', '₹9,000']],
      note: 'December deductions so far. Pay by 7 Jan to avoid interest.',
      actions: (ui) => <>
        <button className="s-btn primary" onClick={() => { shut(ui); const f = formFor('Create challan'); ui.sheet(<FormSheet title="Pay TDS · December" fields={f.fields} submit={f.submit} onClose={() => ui.sheet(null)} onSubmit={() => { ui.sheet(null); ui.toast(f.done) }} />) }}>Pay now</button>
        <button className="s-btn" onClick={() => { shut(ui); ui.toast('Reminder set for 5 Jan') }}>Remind me</button>
        <button className="s-btn" onClick={() => { shut(ui); ui.nav(appPath('tax-and-compliance-tds')) }}>Open TDS</button>
      </>,
    },
    '1123:8987': {
      lines: [['194C · Contractors', '9 deductions', '₹23,100'], ['194J · Professional fees', '7 deductions', '₹19,000'], ['192 · Salaries', '5 deductions', '₹10,000']],
      note: 'Paid on 5 Dec from HDFC ••4521, two days before the due date.',
      actions: (ui) => <>
        <button className="s-btn primary" onClick={() => { shut(ui); window.print() }}>Download challan</button>
        <button className="s-btn" onClick={() => { shut(ui); ui.nav(appPath('tax-and-compliance-tds')) }}>Open TDS</button>
      </>,
    },
    '1123:9018': {
      checks: [['October deposit paid', true], ['November deposit paid', true], ['December deposit (due 7 Jan)', false], ['Deductee PANs checked', true]],
      note: 'The return can be filed once the December deposit is paid.',
      actions: (ui) => <>
        <button className="s-btn primary" onClick={() => { shut(ui); const f = formFor('Review & file'); ui.sheet(<FormSheet title="Prepare TDS return · Q3" fields={f.fields} submit={f.submit} onClose={() => ui.sheet(null)} onSubmit={() => { ui.sheet(null); ui.toast(f.done) }} />) }}>Prepare return</button>
        <button className="s-btn" onClick={() => { shut(ui); ui.sheet(<NoteSheet title="Assign Q3 return" sub="Rahul gets a task with your note" submit="Assign" onClose={() => ui.sheet(null)} onSubmit={() => { ui.sheet(null); ui.toast('Assigned to Rahul') }} />) }}>Assign to Rahul</button>
        <button className="s-btn" onClick={() => { shut(ui); ui.nav(appPath('tax-and-compliance-due-dates')) }}>Due dates</button>
      </>,
    },
    '1123:9043': {
      checks: [['July deposit paid', true], ['August deposit paid', true], ['September deposit paid', true], ['Return filed on 28 Oct', true]],
      note: '₹1,46,300 reported for Jul – Sep. Filed three days early.',
      actions: (ui) => <>
        <button className="s-btn primary" onClick={() => { shut(ui); window.print() }}>Download acknowledgement</button>
        <button className="s-btn" onClick={() => { shut(ui); ui.nav(appPath('tax-and-compliance-filing-history')) }}>Filing history</button>
      </>,
    },
  }

  function TdsDetail({ id, ui }: { id: string; ui: UI }) {
    const d = TDS[id]
    return (
      <div className="dd">
        {d.lines && (
          <table className="dd-table"><tbody>
            {d.lines.map(([a, b, c]) => <tr key={a}><td>{a}</td><td>{b}</td><td>{c}</td></tr>)}
          </tbody></table>
        )}
        {d.checks && (
          <ul className="dd-checks">
            {d.checks.map(([l, ok]) => <li key={l} className={ok ? 'done' : ''}><i>{ok ? '✓' : ''}</i>{l}</li>)}
          </ul>
        )}
        <p className="dd-note">{d.note}</p>
        <div className="dd-actions">{d.actions(ui)}</div>
      </div>
    )
  }

  const open = (rowId: string, ui: UI) => {
    ui.close()
    ui.setValue(OPEN, ui.value(OPEN) === rowId ? '' : rowId)
  }

  const pickMonth = (el: HTMLElement, ui: UI) => {
    const cur = month(ui)
    ui.menu(el, ui.ann.byId.get(MONTH_FIELD)!, FY.map((m) => ({
      label: m, hint: m === 'November' ? 'This month' : undefined, selected: m === cur,
      onPick: () => { shut(ui); ui.setValue(MONTH_ID, m) },
    })), { width: 200 })
  }

  /* With fewer invited people than the demo's five, Team progress shrinks to its rows and the TDS card
     below moves up into the space: its rows get roomier, and a reminder fills any space still left, so
     the left column still ends level with the agent panel. */
  const cut = team.length && team.length < TEAM_ROWS.length ? (TEAM_ROWS.length - team.length) * TEAM_ROW_H : 0
  const tdsRowH = Math.min(TDS_ROW_MAX, TDS_ROW_H + cut / TDS_ROWS.length)
  const spare = cut - (tdsRowH - TDS_ROW_H) * TDS_ROWS.length
  return {
    patch(n, ui): Override | undefined {
      const lay = layoutFor(ui)
      const own = sized(n, base(n, ui), ui)
      if (!lay) return own
      const dy = lay.shift.get(n.i)
      const dh = lay.grow.has(n.i) ? lay.h : 0
      if (!dy && !dh) return own
      const y = own?.patch?.y ?? n.y
      const h = own?.patch?.h ?? n.h
      return { ...own, patch: { ...own?.patch, ...(dy ? { y: y + dy } : {}), ...(dh ? { h: h + dh } : {}) } }
    },
    onAction(a, ui) {
      // "View all" on the TDS card opens the TDS screen
      if (/^view all/i.test(a.label.trim()) && rowOf(a.node.i, ui, ['1123:8948'])) { ui.nav(appPath('tax-and-compliance-tds')); return true }
      if (a.node.i === MONTH_FIELD || rowOf(a.node.i, ui, [MONTH_FIELD])) { pickMonth(a.el, ui); return true }
      const team = rowOf(a.node.i, ui, TEAM_ROWS)
      const id = team ?? rowOf(a.node.i, ui, TDS_ROWS)
      if (!id) return
      open(id, ui)
      return true
    },
  }

  function sized(n: DNode, own: Override | undefined, ui: UI): Override | undefined {
    if (!cut) return own
    const add = (p: Partial<DNode>, extra?: Override['extra']): Override => ({ ...own, patch: { ...own?.patch, ...p }, ...(extra ? { extra: <>{own?.extra}{extra}</> } : {}) })
    if (n.i === TEAM_CARD) return add({ h: n.h - cut })
    if (n.i === TDS_CARD) return add({ y: n.y - cut, h: n.h + cut }, spare >= 56 && !TDS_ROWS.includes(ui.value(OPEN)) ? <TdsReminder top={n.h + cut - spare + 4} h={spare - 24} onOpen={() => ui.nav(appPath('tax-and-compliance-tds'))} /> : undefined)
    const at = TDS_ROWS.indexOf(n.i)
    if (at >= 0) {
      const pad = (tdsRowH - n.h) / 2
      return { ...own, patch: { ...own?.patch, y: n.y + at * (tdsRowH - n.h), h: tdsRowH, k: n.k?.map((c) => ({ ...c, y: c.y + pad })) } }
    }
    return own
  }
  function base(n: DNode, ui: UI): Override | undefined {
      // The invited team replaces the demo team: one row per person, with the position they were invited as.
      if (team.length) {
        const at = TEAM_ROWS.indexOf(n.i)
        if (at >= team.length) return { patch: { hid: 1 } }
        const row = rowOf(n.i, ui, TEAM_ROWS)
        // The name column clips; widen it so positions like "Accounts assistant" fit.
        if (row && n.n === 'Name' && n.cl && !n.tx) return { patch: { w: Math.max(n.w, 150) } }
        if (row && row !== n.i && n.tx) {
          const p = team[TEAM_ROWS.indexOf(row)]?.position
          const r = ui.ann.byId.get(row)!
          const second = (function first(x: DNode): DNode[] { return x.hid ? [] : x.tx ? [x] : (x.k ?? []).flatMap(first) })(r)[1]
          if (p && second?.i === n.i) return fit(n, p)
        }
      }
      if (TEAM_ROWS.includes(n.i) || TDS_ROWS.includes(n.i)) {
        if (ui.value(OPEN) === n.i) {
          const team = TEAM_ROWS.includes(n.i)
          return {
            className: 'd-row d-click d-row-on', props: { 'aria-expanded': true }, patch: { cl: undefined },
            extra: <div className="dd-slot" style={{ top: cut && TDS_ROWS.includes(n.i) ? tdsRowH : n.h }}><Expand ui={ui}>{team ? <TeamDetail id={n.i} ui={ui} /> : <TdsDetail id={n.i} ui={ui} />}</Expand></div>,
          }
        }
        return { props: { 'aria-expanded': false } }
      }
      if (n.n === 'keyboard_arrow_right' && rowOf(n.i, ui, [...TEAM_ROWS, ...TDS_ROWS])) return { className: 'd-row-arrow' }

      if (n.i === MONTH_FIELD) return { className: 'd-field d-click', props: { role: 'combobox', 'aria-label': 'Month', tabIndex: 0, onClick: (e: RME<HTMLElement>) => { e.stopPropagation(); pickMonth(e.currentTarget, ui) } } }
      const m = month(ui)
      if (n.i === MONTH_ID && ui.touched(MONTH_ID)) return setText(n, m)
      if (m === 'November') return undefined
      const i = FY.indexOf(m)
      const by = i - NOW
      const past = i < NOW
      // Card header: ring and "x of y tasks done"
      const total = past ? 48 + (i % 3) : 46
      if (n.i === HEAD_RING) return { patch: { k: n.k?.map((c) => (c.n === 'Fill' || c.n === 'Track' ? { ...c, hid: 1 as const } : c)) }, extra: <Ring size={n.w} pct={past ? 100 : 0} /> }
      if (n.i === '1123:9131') return setText(n, past ? '100%' : '0%')
      if (n.i === HEAD_SUB) return setText(n, past ? `${total} of ${total} tasks done . All done` : `0 of ${total} tasks done . ${total} left`)
      const row = rowOf(n.i, ui, TEAM_ROWS)
      if (!row) return undefined
      const st = TEAM[row]
      if (n.cl && (n.n === 'Done' || n.n === 'Due date' || n.n === 'Work')) return { patch: { cl: undefined } }
      if (n.n === 'Progress ring') return { patch: { k: n.k?.map((c) => (c.n === 'Fill' || c.n === 'Track' ? { ...c, hid: 1 as const } : c)) }, extra: <Ring size={n.w} pct={past ? 100 : 0} /> }
      const c = n.tx?.c.trim()
      if (!c) return undefined
      if (/^\d+\/\d+$/.test(c)) return fit(n, past ? `${st.total}/${st.total}` : `0/${st.total}`)
      if (/^\d+%$/.test(c)) return fit(n, past ? '100%' : '0%')
      if (/^Step \d+ of \d+$/.test(c)) return fit(n, past ? 'All done' : 'Not started')
      if (/^\d+ of \d+ done$/.test(c)) return fit(n, past ? `${st.total} of ${st.total} done` : `0 of ${st.total} done`)
      if (/left$/.test(c)) return fit(n, past ? 'Nothing left' : `${st.total} to do`)
      if (/^In \d+ days$|^Tomorrow$|^Completed$/.test(c)) return fit(n, past ? 'Completed' : 'Not started', past ? '#1f8a52' : '#6a7b72')
      if (/^\d+ [A-Z][a-z]{2}$/.test(c)) return fit(n, shiftDate(c, by))
      if (/ · Nov$/.test(c)) return fit(n, c.replace(/Nov$/, short(m)))
      if (/^Waiting on statement$/.test(c) && past) return fit(n, 'Fully matched')
      if (/^\d+ sales invoices$|^42 bills this month$/.test(c) && !past) return fit(n, 'Opens on the 1st')
      return undefined
    }
}
