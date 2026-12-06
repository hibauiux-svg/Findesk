import { useEffect, useRef, useState } from 'react'
import { Ic } from './icons'

export interface Insight {
  id: string
  tone: 'red' | 'amber' | 'blue'
  title: string
  sub: string
  detail: string
  actions: { label: string; done: string }[]
}

interface Props {
  greeting: string
  insights: Insight[]
  topics: Record<string, string[]>
  answer: (q: string) => string
  placeholder: string
  onToast: (t: string) => void
}

export default function AgentPanel({ greeting, insights, topics, answer, placeholder, onToast }: Props) {
  const [items, setItems] = useState(insights)
  const [openId, setOpenId] = useState<string | null>(null)
  const [topic, setTopic] = useState(Object.keys(topics)[0])
  const [q, setQ] = useState('')
  const [chat, setChat] = useState<{ q: string; a: string | null } | null>(null)
  const timer = useRef<number>()
  const chatRef = useRef<HTMLDivElement>(null)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function ask(question: string) {
    const text = question.trim()
    if (!text) return
    setChat({ q: text, a: null })
    setOpenId(null) // make room for the answer
    setQ('')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setChat({ q: text, a: answer(text) })
      requestAnimationFrame(() => chatRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
    }, 750)
  }

  function resolve(id: string, msg: string) {
    setItems((xs) => xs.filter((x) => x.id !== id))
    setOpenId(null)
    onToast(msg)
  }

  const n = items.length
  return (
    <aside className="agent" aria-label="FinDesk Agent">
      <div className="agent-head">
        <span className="agent-logo">
          <Ic.sparkle />
        </span>
        <h2>FinDesk Agent</h2>
      </div>
      <p className="agent-hello">{greeting}</p>
      <p className="agent-sub">{n ? `I found ${n} thing${n === 1 ? '' : 's'} to look at today.` : 'All clear for today. Nice work.'}</p>

      <ul className="agent-list">
        {items.map((it) => {
          const open = openId === it.id
          return (
            <li key={it.id} className={`agent-item${open ? ' open' : ''}`}>
              <button type="button" className="agent-item-btn" aria-expanded={open} onClick={() => setOpenId(open ? null : it.id)}>
                <span className={`agent-dot ${it.tone}`} />
                <span className="agent-item-text">
                  <strong>{it.title}</strong>
                  <span>{it.sub}</span>
                </span>
                <span className="agent-chev">
                  <Ic.right />
                </span>
              </button>
              <div className="agent-detail">
                <div>
                  <p>{it.detail}</p>
                  <div className="agent-actions">
                    {it.actions.map((a, i) => (
                      <button key={a.label} type="button" className={i === 0 ? 'agent-act primary' : 'agent-act'} onClick={() => resolve(it.id, a.done)}>
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="agent-chat" aria-live="polite" ref={chatRef}>
        {chat && (
          <>
            <p className="bubble me">{chat.q}</p>
            <p className="bubble bot">{chat.a ?? <span className="typing"><i /><i /><i /></span>}</p>
          </>
        )}
      </div>

      <h3 className="agent-ask">Ask the Agent</h3>
      <div className="agent-topics" role="tablist">
        {Object.keys(topics).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={t === topic} className={`agent-topic${t === topic ? ' on' : ''}`} onClick={() => setTopic(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="agent-qs">
        {topics[topic].map((s) => (
          <button key={s} type="button" className="agent-q" onClick={() => ask(s)}>
            <span>{s}</span>
            <Ic.arrow />
          </button>
        ))}
      </div>
      <form
        className="agent-input"
        onSubmit={(e) => {
          e.preventDefault()
          ask(q)
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label="Ask the agent" />
        <button type="submit" aria-label="Send" disabled={!q.trim()}>
          <Ic.up />
        </button>
      </form>
    </aside>
  )
}
