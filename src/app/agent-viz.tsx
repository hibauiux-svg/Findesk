import { useState } from 'react'

/* Visual parts of an Agent reply: figure tiles, bar charts, a split bar, progress bars, a cash flow chart,
   rows with status chips and a checklist. Everything is clickable where it leads somewhere — a bar or a
   row asks the follow-up question about it, or opens its screen. */

export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'muted'

export type Viz =
  | { kind: 'kpis'; items: { label: string; value: string; sub?: string; tone?: Tone }[] }
  | { kind: 'bars'; title: string; note?: string; items: { label: string; value: number; display: string; sub?: string; ask?: string; tone?: Tone }[] }
  | { kind: 'split'; title: string; items: { label: string; value: number; display: string; tone?: Tone; ask?: string }[] }
  | { kind: 'progress'; title?: string; items: { label: string; pct: number; display: string; sub?: string; tone?: Tone; ask?: string }[] }
  | { kind: 'flow'; title: string; items: { label: string; value: number; display: string }[] }
  | { kind: 'rows'; title?: string; items: { title: string; sub?: string; amount?: string; status?: string; tone?: Tone; ask?: string; slug?: string }[] }
  | { kind: 'checks'; title?: string; items: { label: string; done: boolean }[] }

/** "Paid" is good news, "Overdue" bad, "Waiting approval" needs a look. */
export function toneOf(status: string): Tone {
  const s = status.toLowerCase()
  if (/not (matched|filed|paid|linked|known)|overdue|late|stuck|missing|sent back|disputed|not filed|bad|risk|failed|rejected/.test(s)) return 'bad'
  if (/paid|matched|filed|approved|active|done|complete|deposited|fine|posted|reconciled|on track|^yes/.test(s)) return 'good'
  if (/due|wait|unpaid|draft|pending|scheduled|check|part|changed|review|invited|soon|open/.test(s)) return 'warn'
  return 'muted'
}

const SPLIT_TONES: Tone[] = ['info', 'good', 'warn', 'bad', 'muted']

interface Props { v: Viz; ask: (q: string) => void; open: (slug: string) => void }

export function Visual({ v, ask, open }: Props) {
  switch (v.kind) {
    case 'kpis':
      return (
        <div className={`av-kpis n${Math.min(v.items.length, 4)}`}>
          {v.items.map((k) => (
            <div key={k.label} className="av-kpi">
              <small>{k.label}</small>
              <b>{k.value}</b>
              {k.sub && <span className={`t-${k.tone ?? 'muted'}`}>{k.sub}</span>}
            </div>
          ))}
        </div>
      )
    case 'bars':
      return <Bars v={v} ask={ask} />
    case 'split': {
      const total = v.items.reduce((a, x) => a + x.value, 0) || 1
      return (
        <figure className="av-fig">
          <figcaption>{v.title}</figcaption>
          <div className="av-split" role="img" aria-label={v.items.map((x) => `${x.label} ${x.display}`).join(', ')}>
            {v.items.map((x, i) => <span key={x.label} className={`t-${x.tone ?? SPLIT_TONES[i % SPLIT_TONES.length]}`} style={{ flexGrow: x.value / total }} title={`${x.label} · ${x.display}`} />)}
          </div>
          <div className="av-legend">
            {v.items.map((x, i) => (
              <button key={x.label} disabled={!x.ask} onClick={() => x.ask && ask(x.ask)}>
                <i className={`t-${x.tone ?? SPLIT_TONES[i % SPLIT_TONES.length]}`} />{x.label} <b>{x.display}</b>
              </button>
            ))}
          </div>
        </figure>
      )
    }
    case 'progress':
      return (
        <figure className="av-fig">
          {v.title && <figcaption>{v.title}</figcaption>}
          <div className="av-prog">
            {v.items.map((x) => (
              <button key={x.label} className="av-prog-row" disabled={!x.ask} onClick={() => x.ask && ask(x.ask)}>
                <span className="av-prog-head"><span>{x.label}</span><b>{x.display}</b></span>
                <span className="av-track"><span className={`t-${x.tone ?? (x.pct >= 100 ? 'good' : x.pct < 50 ? 'warn' : 'info')}`} style={{ width: `${Math.max(2, Math.min(100, x.pct))}%` }} /></span>
                {x.sub && <small>{x.sub}</small>}
              </button>
            ))}
          </div>
        </figure>
      )
    case 'flow':
      return <Flow v={v} />
    case 'rows':
      return (
        <figure className="av-fig">
          {v.title && <figcaption>{v.title}</figcaption>}
          <div className="av-rows">
            {v.items.map((r, i) => {
              const go = r.ask ? () => ask(r.ask!) : r.slug ? () => open(r.slug!) : undefined
              return (
                <button key={i} className="av-row" disabled={!go} onClick={go}>
                  <span className="av-row-main"><b>{r.title}</b>{r.sub && <small>{r.sub}</small>}</span>
                  <span className="av-row-side">
                    {r.amount && <b>{r.amount}</b>}
                    {r.status && <em className={`av-chip t-${r.tone ?? toneOf(r.status)}`}>{r.status}</em>}
                  </span>
                </button>
              )
            })}
          </div>
        </figure>
      )
    case 'checks':
      return (
        <figure className="av-fig">
          {v.title && <figcaption>{v.title}</figcaption>}
          <ul className="av-checks">
            {v.items.map((c) => <li key={c.label} className={c.done ? 'done' : ''}><i>{c.done ? '✓' : ''}</i>{c.label}</li>)}
          </ul>
        </figure>
      )
  }
}

function Bars({ v, ask }: { v: Extract<Viz, { kind: 'bars' }>; ask: (q: string) => void }) {
  const [hot, setHot] = useState<number | null>(null)
  const max = Math.max(...v.items.map((x) => Math.abs(x.value)), 1)
  const tip = hot !== null ? v.items[hot] : undefined
  return (
    <figure className="av-fig">
      <figcaption>{v.title}{v.note && <small>{v.note}</small>}</figcaption>
      <div className="av-bars" onMouseLeave={() => setHot(null)}>
        {v.items.map((x, i) => (
          <button key={x.label + i} className={`av-bar${hot === i ? ' hot' : ''}`} disabled={!x.ask} onMouseEnter={() => setHot(i)} onFocus={() => setHot(i)} onClick={() => x.ask && ask(x.ask)} aria-label={`${x.label}: ${x.display}`}>
            <span className="av-bar-label">{x.label}</span>
            <span className="av-bar-track"><span className={`t-${x.tone ?? 'info'}`} style={{ width: `${Math.max(3, (Math.abs(x.value) / max) * 100)}%`, animationDelay: `${i * 50}ms` }} /></span>
            <span className="av-bar-val">{x.display}</span>
          </button>
        ))}
      </div>
      <div className="av-tip" aria-live="polite">{tip ? <><b>{tip.label}</b> · {tip.display}{tip.sub ? ` · ${tip.sub}` : ''}{tip.ask ? ' — click for more' : ''}</> : <span>Point at a bar for details</span>}</div>
    </figure>
  )
}

/** Opening balance, what comes in and goes out, and where it ends: a waterfall. */
function Flow({ v }: { v: Extract<Viz, { kind: 'flow' }> }) {
  const [hot, setHot] = useState<number | null>(null)
  const W = 440, H = 170, pad = 10, top = 18, base = H - 28
  let run = 0
  const bars = v.items.map((x, i) => {
    const end = i === 0 || i === v.items.length - 1
    const from = end ? 0 : run
    const to = end ? x.value : run + x.value
    run = end ? x.value : to
    return { ...x, from, to, end }
  })
  const hi = Math.max(...bars.map((b) => Math.max(b.from, b.to)), 1)
  const y = (val: number) => base - (val / hi) * (base - top)
  const bw = (W - pad * 2) / bars.length
  return (
    <figure className="av-fig">
      <figcaption>{v.title}</figcaption>
      <svg className="av-flow" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={v.items.map((x) => `${x.label} ${x.display}`).join(', ')} onMouseLeave={() => setHot(null)}>
        <line x1={pad} x2={W - pad} y1={base} y2={base} className="av-axis" />
        {bars.map((b, i) => {
          const x = pad + i * bw + bw * 0.18
          const y1 = y(Math.max(b.from, b.to)), y2 = y(Math.min(b.from, b.to))
          const cls = b.end ? 'info' : b.value >= 0 ? 'good' : 'bad'
          return (
            <g key={b.label} onMouseEnter={() => setHot(i)} className={hot === i ? 'hot' : ''}>
              <rect x={x} y={y1} width={bw * 0.64} height={Math.max(2, y2 - y1)} rx={4} className={`f-${cls}`} />
              <text x={x + bw * 0.32} y={y1 - 4} textAnchor="middle" className="av-flow-val">{b.display}</text>
              <text x={x + bw * 0.32} y={H - 14} textAnchor="middle" className="av-flow-lab">{b.label}</text>
            </g>
          )
        })}
      </svg>
    </figure>
  )
}

/** Follow-up questions under a reply. */
export function Chips({ items, ask }: { items: string[]; ask: (q: string) => void }) {
  return <div className="av-chips">{items.map((q) => <button key={q} onClick={() => ask(q)}>{q}</button>)}</div>
}
