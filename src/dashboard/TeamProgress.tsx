import { useEffect, useState } from 'react'
import { Ic } from './icons'

export interface Member {
  id: string
  name: string
  role: string
  task: string
  taskSub: string
  done: number
  total: number
  /** What one unit of `total` is, e.g. "bills entered". `step` means the work moves in 4 steps. */
  unit: string
  step?: boolean
  stepName?: string
  due: string
  dueSub: string
  dueTone?: 'soon' | 'done'
  steps: string[]
}

export const TEAM: Member[] = [
  { id: 'alvi', name: 'Alvi Thomas', role: 'Accountant · GST', task: 'GSTR-1 · for November', taskSub: '186 sales invoices so far', done: 1, total: 4, unit: 'steps', step: true, stepName: 'Adding invoices', due: '11 Dec', dueSub: 'In 17 days', steps: ['Prepare data', 'Reconcile', 'Your review', 'File'] },
  { id: 'rahul', name: 'Rahul Kumar', role: 'Accountant · Bank & TDS', task: 'TDS payment · for November', taskSub: '14 deductions recorded', done: 1, total: 4, unit: 'steps', step: true, stepName: 'Adding deductions', due: '7 Dec', dueSub: 'In 13 days', steps: ['Record deductions', 'Prepare challan', 'Your review', 'Pay'] },
  { id: 'anu', name: 'Anu Joseph', role: 'Sales & purchase entries', task: 'Purchase entries · Nov', taskSub: '42 bills this month', done: 30, total: 42, unit: 'bills entered', due: '27 Nov', dueSub: 'In 3 days', steps: [] },
  { id: 'meera', name: 'Meera Suresh', role: 'Accounts assistant', task: 'Bank reco · ICICI', taskSub: 'Waiting on ICICI statement', done: 120, total: 180, unit: 'entries matched', due: '25 Nov', dueSub: 'Tomorrow', dueTone: 'soon', steps: [] },
  { id: 'joel', name: 'Joel Mathew', role: 'Accounts assistant', task: 'Expense entries · Nov', taskSub: 'All bills submitted', done: 64, total: 64, unit: 'expenses entered', due: '23 Nov', dueSub: 'Completed', dueTone: 'done', steps: [] },
]

export function Ring({ pct, size = 34, label, done }: { pct: number; size?: number; label?: string; done?: boolean }) {
  const r = size / 2 - 3
  const c = 2 * Math.PI * r
  return (
    <span className={`pring${done ? ' done' : ''}`} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="pring-bg" />
        <circle cx={size / 2} cy={size / 2} r={r} className="pring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <b>{label ?? `${Math.round(pct * 100)}%`}</b>
    </span>
  )
}

interface Props {
  onToast: (t: string) => void
  onAsk: (q: string) => void
}

/** Ask the shell to open a module page (handled in Shell). */
export const openModule = (section: string, leaf = section) => window.dispatchEvent(new CustomEvent('findesk:open', { detail: { section, leaf } }))
const openWorkspace = () => openModule('Workspace')

export default function TeamProgress({ onToast, onAsk }: Props) {
  const [team, setTeam] = useState(TEAM)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [open])

  // Overall: 50 tracked tasks across the team this month.
  const doneTasks = 33 + team.filter((m) => m.done === m.total).length - 1
  const pct = doneTasks / 50
  const shown = team.filter((m) => (m.name + m.task + m.role).toLowerCase().includes(q.toLowerCase()))
  const cur = team.find((m) => m.id === open)

  const label = (m: Member) => (m.step ? `${m.done}/${m.total}` : undefined)
  const main = (m: Member) => (m.step ? `Step ${m.done} of ${m.total}` : `${m.done} of ${m.total}`)
  const sub = (m: Member) => (m.step ? m.stepName : m.unit)

  return (
    <section className="card v-team">
      <header className="v-team-head">
        <Ring pct={pct} size={44} />
        <div>
          <h2>Team progress · November</h2>
          <p>
            {doneTasks} of 50 tasks done · {50 - doneTasks} left
          </p>
        </div>
        <label className="v-search">
          <Ic.search />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search member or task" aria-label="Search member or task" />
        </label>
        <button type="button" className="v-btn" onClick={openWorkspace}>
          View all
        </button>
      </header>
      <div className="v-thead">
        <span>Team member</span>
        <span>Working on</span>
        <span>Progress</span>
        <span>Due</span>
      </div>
      <ul className="v-rows">
        {shown.map((m) => (
          <li key={m.id}>
            <button type="button" className="v-row" onClick={() => setOpen(m.id)}>
              <span className="v-who">
                <img src={`/team/${m.id}.jpg`} alt="" />
                <span>
                  <strong>{m.name}</strong>
                  <small>{m.role}</small>
                </span>
              </span>
              <span className="v-two">
                <strong>{m.task}</strong>
                <small>{m.taskSub}</small>
              </span>
              <span className="v-prog">
                <Ring pct={m.done / m.total} label={label(m)} done={m.done === m.total} />
                <span className="v-two">
                  <strong>{main(m)}</strong>
                  <small>{sub(m)}</small>
                </span>
              </span>
              <span className="v-two">
                <strong>{m.due}</strong>
                <small className={m.dueTone ?? ''}>{m.dueSub}</small>
              </span>
              <span className="v-chev">
                <Ic.right />
              </span>
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="v-empty">No one matches “{q}”.</li>}
      </ul>
      <footer className="v-team-foot">
        <span>
          Showing {shown.length} of {team.length} team members
        </span>
        <button type="button" onClick={openWorkspace}>
          Open workspace <Ic.arrow />
        </button>
      </footer>

      {cur && (
        <div className="drawer-wrap" onMouseDown={(e) => e.target === e.currentTarget && setOpen(null)}>
          <section className="drawer person" role="dialog" aria-modal="true" aria-label={cur.name}>
            <header className="drawer-head">
              <div className="person-id">
                <img src={`/team/${cur.id}.jpg`} alt="" />
                <div>
                  <h2>{cur.name}</h2>
                  <p>{cur.role}</p>
                </div>
              </div>
              <button type="button" className="icon-ghost" aria-label="Close" onClick={() => setOpen(null)}>
                <Ic.x />
              </button>
            </header>
            <div className="sheet">
              <div className="person-task">
                <Ring pct={cur.done / cur.total} size={64} label={label(cur)} done={cur.done === cur.total} />
                <div>
                  <strong>{cur.task}</strong>
                  <span>{cur.taskSub}</span>
                  <span>
                    Due {cur.due} · <em className={cur.dueTone ?? ''}>{cur.dueSub}</em>
                  </span>
                </div>
              </div>
              {cur.step ? (
                <ol className="person-steps">
                  {cur.steps.map((s, i) => (
                    <li key={s} className={i < cur.done ? 'done' : i === cur.done ? 'now' : ''}>
                      <i>{i < cur.done ? <Ic.check /> : i + 1}</i>
                      {s}
                      {i === cur.done - 1 && <small>{cur.stepName}</small>}
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="person-count">
                  <span className="v-owe-bar">
                    <i style={{ width: `${(cur.done / cur.total) * 100}%` }} />
                  </span>
                  <p>
                    <b>{cur.done}</b> of {cur.total} {cur.unit} · {cur.total - cur.done === 0 ? 'nothing left' : `${cur.total - cur.done} left`}
                  </p>
                </div>
              )}
              <label className="person-note">
                Message {cur.name.split(' ')[0]}
                <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note or ask for an update…" rows={3} />
              </label>
              <div className="sheet-acts">
                <button
                  type="button"
                  className="mod-primary"
                  disabled={!note.trim()}
                  onClick={() => {
                    onToast(`Message sent to ${cur.name}`)
                    setNote('')
                  }}
                >
                  Send message
                </button>
                {cur.done < cur.total ? (
                  <button
                    type="button"
                    className="mod-ghost"
                    onClick={() => {
                      setTeam((t) => t.map((m) => (m.id === cur.id ? { ...m, done: m.total, dueSub: 'Completed', dueTone: 'done', taskSub: 'Marked complete by you' } : m)))
                      onToast(`${cur.task} marked complete`)
                    }}
                  >
                    Mark complete
                  </button>
                ) : (
                  <button type="button" className="mod-ghost" onClick={() => onToast(`Opening ${cur.name.split(' ')[0]}’s entries for review`)}>
                    Review entries
                  </button>
                )}
                <button
                  type="button"
                  className="mod-ghost"
                  onClick={() => {
                    setOpen(null)
                    onAsk(`What is ${cur.name.split(' ')[0]} working on?`)
                  }}
                >
                  Ask Agent
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
