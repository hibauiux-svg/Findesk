import { useState } from 'react'
import { Ic } from './icons'
import { openModule } from './TeamProgress'

const STEPS = ['Prepare data', 'Reconcile', 'Review', 'File & pay']

interface Ret {
  id: string
  name: string
  due: string
  status: string
  note: string
  step: number // steps finished (0–4); the current step is `step`
  owner?: string
}

const RETURNS: Ret[] = [
  { id: 'tds', name: 'TDS payment · Nov', due: '7 Dec', status: 'Recording deductions', note: 'Rahul · 14 deductions so far', step: 0, owner: 'Rahul' },
  { id: 'g1', name: 'GSTR-1 · Nov', due: '11 Dec', status: 'Adding sales invoices', note: 'Alvi · 186 invoices so far', step: 0, owner: 'Alvi' },
  { id: 'g3b', name: 'GSTR-3B · Nov', due: '20 Dec', status: 'Adding purchase bills', note: 'Anu · 42 bills entered', step: 0, owner: 'Anu' },
  { id: 'tdsq', name: 'TDS return · Q3', due: '31 Jan', status: 'Not started', note: 'Oct – Dec · starts in January', step: -1 },
]

export default function Returns({ onToast }: { onToast: (t: string) => void }) {
  const [rows, setRows] = useState(RETURNS)
  const [open, setOpen] = useState<string | null>(null)

  const advance = (r: Ret) => {
    const next = Math.min(4, r.step + 1)
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, step: next, status: next >= 4 ? 'Filed' : STEPS[next] } : x)))
    onToast(next >= 4 ? `${r.name} filed` : `${r.name} moved to “${STEPS[next]}”`)
  }

  return (
    <section className="card v-ret">
      <header className="v-ret-head">
        <h2>GST & TDS returns · for November</h2>
        <button type="button" className="v-link" onClick={() => openModule('Tax & Compliance', 'Filing Status')}>
          View all <Ic.arrow />
        </button>
      </header>
      <p className="v-ret-explain">
        Each return moves through 4 steps:
        {STEPS.map((s, i) => (
          <span key={s}>
            {i > 0 && <Ic.arrow />}
            {s}
          </span>
        ))}
      </p>
      <ul className="v-ret-list">
        {rows.map((r) => {
          const isOpen = open === r.id
          return (
            <li key={r.id} className={isOpen ? 'open' : ''}>
              <button type="button" className="v-ret-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)}>
                <strong>{r.name}</strong>
                <span className="v-ret-due">{r.due}</span>
                <span className={`v-ret-status${r.step < 0 ? ' muted' : ''}`}>{r.status}</span>
                <span className="v-seg" aria-label={r.step < 0 ? 'Not started' : `Step ${Math.min(r.step + 1, 4)} of 4`}>
                  {STEPS.map((s, i) => (
                    <i key={s} className={i < r.step ? 'done' : i === r.step ? 'now' : ''} />
                  ))}
                </span>
                <span className="v-ret-note">{r.note}</span>
              </button>
              {isOpen && (
                <div className="v-ret-detail">
                  <ol>
                    {STEPS.map((s, i) => (
                      <li key={s} className={i < r.step ? 'done' : i === r.step ? 'now' : ''}>
                        <i>{i < r.step ? <Ic.check /> : i + 1}</i>
                        {s}
                      </li>
                    ))}
                  </ol>
                  <div className="v-ret-acts">
                    {r.step < 0 ? (
                      <button type="button" className="v-btn" onClick={() => onToast(`Reminder set for 1 Jan: start ${r.name}`)}>
                        Remind me in January
                      </button>
                    ) : r.step >= 4 ? (
                      <span className="v-ret-filed">
                        <Ic.check /> Filed
                      </span>
                    ) : (
                      <>
                        {r.owner && (
                          <button type="button" className="v-btn" onClick={() => onToast(`Asked ${r.owner} for an update on ${r.name}`)}>
                            Ask {r.owner} for update
                          </button>
                        )}
                        <button type="button" className="v-btn dark" onClick={() => advance(r)}>
                          {r.step === 3 ? "File & pay" : "Mark step done"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
