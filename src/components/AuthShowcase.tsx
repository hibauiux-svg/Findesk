import { useEffect, useState } from 'react'

/* Right-hand panel of the sign-up screen: the FinDesk Agent answering a question.
   Questions rotate on their own, pause while hovered, and can be picked by clicking the question. */

const QA = [
  { q: 'Which month earned the most?', cap: 'November was your best month', big: '+₹2,27,500', delta: '+20%', bars: [22, 34, 18, 30, 26, 100] },
  { q: 'What was last month’s profit?', cap: 'Profit in October', big: '₹1,84,300', delta: '+12%', bars: [40, 52, 36, 60, 100, 70] },
  { q: 'How much do customers owe us?', cap: 'Receivables · 14 invoices', big: '₹7,20,100', delta: '+8%', bars: [30, 44, 58, 50, 72, 100] },
]

const Sparkle = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2l1.8 5.6L19.5 9.5l-5.7 1.9L12 17l-1.8-5.6L4.5 9.5l5.7-1.9z" />
    <path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z" />
  </svg>
)

export default function AuthShowcase() {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused) return
    const t = window.setTimeout(() => setI((n) => (n + 1) % QA.length), 5000)
    return () => window.clearTimeout(t)
  }, [i, paused])

  const a = QA[i]
  return (
    <section
      className="showcase"
      aria-label="FinDesk Agent answers questions about your books"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="sc-grid" aria-hidden="true" />
      <div className="sc-glow" aria-hidden="true" />

      <div className="sc-visual">
        <div className="sc-card sc-float a ag-chip" aria-hidden="true">
          <span className="sc-badge green">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12l5 5L20 7" />
            </svg>
          </span>
          <span className="sc-who">
            <strong>GSTR-3B filed</strong>
            <span>Nov return · on time</span>
          </span>
        </div>

        <div className="sc-card ag-card">
          <div className="ag-head">
            <span className="ag-icon">
              <Sparkle />
            </span>
            <strong>FinDesk Agent</strong>
          </div>
          <button
            type="button"
            className="ag-q"
            key={`q${i}`}
            onClick={() => setI((n) => (n + 1) % QA.length)}
            title="Ask another question"
          >
            {a.q}
          </button>
          <div className="ag-a" key={`a${i}`} aria-live="polite">
            <div>
              <span className="ag-cap">{a.cap}</span>
              <strong className="ag-big">{a.big}</strong>
              <span className="ag-delta">▲ {a.delta}</span>
            </div>
            <div className="ag-bars" aria-hidden="true">
              {a.bars.map((h, k) => (
                <span key={k} className={h === 100 ? 'on' : ''} style={{ height: `${h}%`, animationDelay: `${200 + k * 50}ms` }} />
              ))}
            </div>
          </div>
        </div>

        <div className="sc-card sc-float b ag-chip" aria-hidden="true">
          <span className="sc-badge red">!</span>
          <span className="sc-who">
            <strong>Duplicate caught</strong>
            <span>₹20,000 · Orion Textiles</span>
          </span>
        </div>
      </div>

      <div className="sc-copy">
        <h2>Ask your books anything, get answers in seconds</h2>
        <p>FinDesk Agent tracks GST, receivables and cash flow, so you always know where you stand.</p>
      </div>
    </section>
  )
}
