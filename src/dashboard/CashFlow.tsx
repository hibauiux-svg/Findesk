import { useEffect, useRef, useState } from 'react'

/* Line chart: Payments vs Receipts. One y-axis, even ₹2L steps, crosshair + tooltip on hover/focus. */
const PAY = '#2f55e4'
const REC = '#16955b'

interface Props {
  labels: string[]
  payments: number[] // in lakhs
  receipts: number[]
  periodLabel: (i: number) => string
}

const PAD = { l: 54, r: 16, t: 14, b: 40 }

const fmt = (v: number) => `₹${v.toFixed(1).replace(/\.0$/, '')} L`

export default function CashFlow({ labels, payments, receipts, periodLabel }: Props) {
  const [hover, setHover] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const [{ W, H }, setSize] = useState({ W: 760, H: 260 })
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      if (width > 0 && height > 0) setSize({ W: Math.round(width), H: Math.round(height) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const max = Math.max(...payments, ...receipts)
  const step = max > 8 ? 2 : 1
  const top = Math.ceil(max / step) * step || step
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step)
  const iw = W - PAD.l - PAD.r
  const ih = H - PAD.t - PAD.b
  const x = (i: number) => PAD.l + (labels.length === 1 ? iw / 2 : (i * iw) / (labels.length - 1))
  const y = (v: number) => PAD.t + ih - (v / top) * ih
  const line = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const area = `${line(payments)} L${x(payments.length - 1)},${y(0)} L${x(0)},${y(0)} Z`
  const hx = hover === null ? 0 : x(hover)
  const tipLeft = hover !== null && hover > labels.length / 2

  return (
    <div className="cf" ref={box} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="cf-svg" role="img" aria-label="Cash flow: payments and receipts over time">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="cf-grid" />
            <text x={PAD.l - 12} y={y(t) + 4} className="cf-ylab">
              ₹{t}{t ? ' L' : ''}
            </text>
          </g>
        ))}
        <path d={area} fill={PAY} opacity="0.07" />
        <path d={line(receipts)} fill="none" stroke={REC} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <path d={line(payments)} fill="none" stroke={PAY} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {labels.map((l, i) => (
          <text key={l + i} x={x(i)} y={H - 12} className={`cf-xlab${hover === i ? ' on' : ''}`}>
            {l}
          </text>
        ))}
        {hover !== null && (
          <g>
            <line x1={hx} x2={hx} y1={PAD.t} y2={y(0)} className="cf-cross" />
            <circle cx={hx} cy={y(receipts[hover])} r="6" fill="#fff" stroke={REC} strokeWidth="3" />
            <circle cx={hx} cy={y(payments[hover])} r="6" fill="#fff" stroke={PAY} strokeWidth="3" />
          </g>
        )}
        {labels.map((l, i) => (
          <rect
            key={'hit' + l + i}
            x={x(i) - iw / (labels.length - 1) / 2}
            y={PAD.t}
            width={iw / (labels.length - 1)}
            height={ih + 30}
            fill="transparent"
            tabIndex={0}
            aria-label={`${periodLabel(i)}: payments ${fmt(payments[i])}, receipts ${fmt(receipts[i])}`}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
          />
        ))}
      </svg>
      {hover !== null && (
        <div className="cf-tip" style={{ left: `${(hx / W) * 100}%`, top: `${(Math.min(y(payments[hover]), y(receipts[hover])) / H) * 100}%`, transform: `translate(${tipLeft ? 'calc(-100% - 14px)' : '14px'}, -50%)` }}>
          <strong>{periodLabel(hover)}</strong>
          <span>
            <i style={{ background: PAY }} /> Payments: {fmt(payments[hover])}
          </span>
          <span>
            <i style={{ background: REC }} /> Receipts: {fmt(receipts[hover])}
          </span>
          <span className={receipts[hover] >= payments[hover] ? 'net up' : 'net down'}>
            Net: {receipts[hover] >= payments[hover] ? '+' : '−'}
            {fmt(Math.abs(receipts[hover] - payments[hover]))}
          </span>
        </div>
      )}
    </div>
  )
}

export const SERIES_COLORS = { PAY, REC }
