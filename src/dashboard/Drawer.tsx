import { useEffect } from 'react'
import { Ic } from './icons'

export interface DrawerRow {
  id: string
  title: string
  sub: string
  right?: string
  tag?: { label: string; tone: string }
  actions: { label: string; done: string }[]
}

interface Props {
  title: string
  subtitle: string
  rows: DrawerRow[]
  onClose: () => void
  onResolve: (id: string, msg: string) => void
}

export default function Drawer({ title, subtitle, rows, onClose, onResolve }: Props) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="drawer-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <header className="drawer-head">
          <div>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          <button type="button" className="icon-ghost" aria-label="Close" onClick={onClose}>
            <Ic.x />
          </button>
        </header>
        {rows.length === 0 ? (
          <div className="drawer-empty">
            <span className="drawer-empty-ic">
              <Ic.check />
            </span>
            <strong>All done</strong>
            <p>Nothing left here. Good work.</p>
          </div>
        ) : (
          <ul className="drawer-list">
            {rows.map((r) => (
              <li key={r.id}>
                <div className="drawer-row-top">
                  <div>
                    <strong>{r.title}</strong>
                    <span>{r.sub}</span>
                  </div>
                  <div className="drawer-right">
                    {r.right && <b>{r.right}</b>}
                    {r.tag && <span className={`tag ${r.tag.tone}`}>{r.tag.label}</span>}
                  </div>
                </div>
                <div className="drawer-acts">
                  {r.actions.map((a, i) => (
                    <button key={a.label} type="button" className={i === 0 ? 'mini primary' : 'mini'} onClick={() => onResolve(r.id, a.done)}>
                      {a.label}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
