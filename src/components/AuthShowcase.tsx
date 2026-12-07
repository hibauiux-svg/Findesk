import { useEffect, useState } from 'react'

/* Right-hand panel of the sign-up screen: three slides that rotate on their own,
   pause while hovered, and can be picked with the dots. */

const SLIDES = [
  {
    title: 'Close your books in days, not weeks',
    text: 'FinDesk matches bank lines, flags duplicates and keeps every entry ready for review.',
  },
  {
    title: 'Never miss a GST or TDS deadline',
    text: 'Returns are prepared from your books, checked against GSTR-2B and flagged before they’re due.',
  },
  {
    title: 'One workspace for your whole team',
    text: 'Invite accountants, set approval rules and see who’s working on what, in real time.',
  },
]

const Tick = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12l5 5L20 7" />
  </svg>
)

function Visual({ i }: { i: number }) {
  if (i === 0)
    return (
      <>
        <div className="sc-card sc-main">
          <div className="sc-head">
            <div>
              <span className="sc-cap">Net cash flow · Nov</span>
              <strong className="sc-big">+ ₹2,27,500</strong>
            </div>
            <span className="sc-pill green">▲ 18%</span>
          </div>
          <div className="sc-bars">
            {[46, 60, 38, 72, 56, 84, 68, 100].map((h, k) => (
              <span key={k} className={k === 7 ? 'on' : ''} style={{ height: `${h}%`, animationDelay: `${120 + k * 45}ms` }} />
            ))}
          </div>
          <div className="sc-months">
            {['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'].map((m) => (
              <span key={m}>{m}</span>
            ))}
          </div>
        </div>
        <div className="sc-card sc-float a">
          <div className="sc-row">
            <span className="sc-badge green">
              <Tick />
            </span>
            <strong>Bank reconciled</strong>
          </div>
          <span className="sc-sub">HDFC ••4521 · 98% auto-matched</span>
        </div>
        <div className="sc-card sc-float b">
          <span className="sc-stars">★★★★★</span>
          <p className="sc-quote">“Our month-end close went from 9 days to 3.”</p>
          <div className="sc-row">
            <span className="sc-av">MK</span>
            <span className="sc-who">
              <strong>Meera K.</strong>
              <span>CFO, Arc Traders</span>
            </span>
          </div>
        </div>
      </>
    )
  if (i === 1)
    return (
      <>
        <div className="sc-card sc-main">
          <div className="sc-head">
            <div>
              <span className="sc-cap">GSTR-3B · November</span>
              <strong className="sc-big">Due 20 Dec</strong>
            </div>
            <span className="sc-pill amber">14 days left</span>
          </div>
          {[
            ['Sales matched', 'Done', 100, 'green'],
            ['Purchases vs 2B', '124 / 128', 92, 'blue'],
            ['Tax payable', '₹92,300', 60, 'soft'],
          ].map(([l, v, p, c], k) => (
            <div key={l as string} className="sc-progress">
              <div className="sc-row between">
                <span>{l}</span>
                <span className="sc-sub strong">{v}</span>
              </div>
              <span className="sc-track">
                <i className={c as string} style={{ width: `${p}%`, animationDelay: `${150 + k * 120}ms` }} />
              </span>
            </div>
          ))}
        </div>
        <div className="sc-card sc-float a">
          <div className="sc-row">
            <span className="sc-badge red">!</span>
            <strong>ITC at risk</strong>
          </div>
          <span className="sc-sub">₹14,400 · 4 bills not in 2B</span>
        </div>
        <div className="sc-card sc-float b">
          <div className="sc-row">
            <span className="sc-badge green">
              <Tick />
            </span>
            <strong>GSTR-1 filed</strong>
          </div>
          <span className="sc-sub">ARN AA321126004512 · 11 Dec</span>
        </div>
      </>
    )
  return (
    <>
      <div className="sc-card sc-main">
        <div className="sc-head">
          <div>
            <span className="sc-cap">Waiting for your approval</span>
            <strong className="sc-big">6 entries</strong>
          </div>
          <span className="sc-pill blue">₹3.8 L</span>
        </div>
        {[
          ['AJ', 'Sales invoice INV-1053', 'Anu · Meridian Traders', '₹1,42,000'],
          ['RM', 'Payment · Techline', 'Rahul · needs TDS', '₹1,18,000'],
          ['AT', 'Purchase · Kochi Spice', 'Alvi · Blue Lotus', '₹46,200'],
        ].map(([a, t, s, v], k) => (
          <div key={t} className="sc-row sc-entry" style={{ animationDelay: `${150 + k * 90}ms` }}>
            <span className="sc-av">{a}</span>
            <span className="sc-who grow">
              <strong>{t}</strong>
              <span>{s}</span>
            </span>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="sc-card sc-float a">
        <div className="sc-avs">
          {['PM', 'AJ', 'RM', 'AT'].map((a, k) => (
            <span key={a} className={`sc-av c${k}`}>
              {a}
            </span>
          ))}
        </div>
        <strong className="sc-small">4 people · 8 clients</strong>
      </div>
      <div className="sc-card sc-float b">
        <div className="sc-row">
          <span className="sc-badge blue">✦</span>
          <strong>FinDesk Agent</strong>
        </div>
        <span className="sc-sub">Possible duplicate on INV-1042. Merge?</span>
      </div>
    </>
  )
}

export default function AuthShowcase() {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused) return
    const t = window.setTimeout(() => setI((n) => (n + 1) % SLIDES.length), 4500)
    return () => window.clearTimeout(t)
  }, [i, paused])

  return (
    <section
      className="showcase"
      aria-roledescription="carousel"
      aria-label="What you can do with FinDesk"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="sc-grid" aria-hidden="true" />
      <div className="sc-glow" aria-hidden="true" />
      <div className="sc-visual" key={`v${i}`} aria-hidden="true">
        <Visual i={i} />
      </div>
      <div className="sc-copy" key={`c${i}`} aria-live="polite">
        <h2>{SLIDES[i].title}</h2>
        <p>{SLIDES[i].text}</p>
      </div>
      <div className="sc-dots" role="tablist" aria-label="Choose a slide">
        {SLIDES.map((s, k) => (
          <button
            key={s.title}
            type="button"
            role="tab"
            aria-selected={k === i}
            aria-label={`Slide ${k + 1}: ${s.title}`}
            className={k === i ? 'on' : ''}
            onClick={() => setI(k)}
          >
            {k === i && !paused && <i key={i} />}
          </button>
        ))}
      </div>
    </section>
  )
}
