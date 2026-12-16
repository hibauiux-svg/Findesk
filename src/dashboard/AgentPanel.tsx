import { useEffect, useRef, useState } from 'react'
import { Ic } from './icons'

export interface AgentAction {
  label: string
  done: string
}

/** A detailed answer. Every part except `text` is optional. */
export interface Reply {
  text: string
  stats?: { label: string; value: string; tone?: 'up' | 'down' | 'neutral' }[]
  bars?: { title: string; items: { label: string; value: number; display: string; hl?: boolean; tone?: 'pos' | 'neg' }[] }
  rows?: { label: string; sub?: string; value: string; tone?: 'red' | 'amber' | 'green' }[]
  note?: string
  actions?: AgentAction[]
}

export interface Insight {
  id: string
  tone: 'red' | 'amber' | 'blue'
  title: string
  sub: string
  detail: string
  actions: AgentAction[]
  /** Extra analysis shown when the insight is opened in the chat. */
  analysis?: Omit<Reply, 'text' | 'actions'>
}

interface Props {
  greeting: string
  insights: Insight[]
  topics: Record<string, string[]>
  answer: (q: string) => string | Reply
  placeholder: string
  onToast: (t: string) => void
  /** Short description of what the agent can help with (shown while typing). */
  scope?: string
  /** Ask a question from outside the panel (e.g. a card click). `n` changes on every ask. */
  askSignal?: { q: string; n: number } | null
  /** Show today's alert list on the home view (the Manager design hides it). */
  showInsights?: boolean
  /** Show the + (attach) and mic buttons in the input. */
  tools?: boolean
}

interface Msg {
  id: number
  role: 'me' | 'bot'
  text: string
  reply?: Reply | null
  insightId?: string
  done?: string
}

const asReply = (r: string | Reply): Reply => (typeof r === 'string' ? { text: r } : r)

function Answer({ r, done, onAct }: { r: Reply; done?: string; onAct: (a: AgentAction) => void }) {
  const max = r.bars ? Math.max(...r.bars.items.map((i) => Math.abs(i.value)), 0.0001) : 1
  return (
    <div className="a-card">
      <p className="a-text">{r.text}</p>
      {r.stats && (
        <div className="a-stats">
          {r.stats.map((s) => (
            <div key={s.label} className="a-stat">
              <span>{s.label}</span>
              <strong className={s.tone ?? ''}>{s.value}</strong>
            </div>
          ))}
        </div>
      )}
      {r.bars && (
        <div className="a-bars">
          <p className="a-cap">{r.bars.title}</p>
          {r.bars.items.map((b, i) => (
            <div key={b.label} className={`a-bar${b.hl ? ' hl' : ''}`}>
              <span className="a-bar-l">{b.label}</span>
              <span className="a-track">
                <i className={b.tone ?? ''} style={{ width: `${Math.max(4, (Math.abs(b.value) / max) * 100)}%`, animationDelay: `${i * 30}ms` }} />
              </span>
              <span className="a-bar-v">{b.display}</span>
            </div>
          ))}
        </div>
      )}
      {r.rows && (
        <ul className="a-rows">
          {r.rows.map((row) => (
            <li key={row.label}>
              <span className={`a-row-dot ${row.tone ?? ''}`} />
              <span className="a-row-main">
                {row.label}
                {row.sub && <small>{row.sub}</small>}
              </span>
              <strong>{row.value}</strong>
            </li>
          ))}
        </ul>
      )}
      {r.note && <p className="a-note">{r.note}</p>}
      {r.actions &&
        (done ? (
          <p className="a-done">
            <Ic.check /> {done}
          </p>
        ) : (
          <div className="agent-actions">
            {r.actions.map((a, i) => (
              <button key={a.label} type="button" className={i === 0 ? 'agent-act primary' : 'agent-act'} onClick={() => onAct(a)}>
                {a.label}
              </button>
            ))}
          </div>
        ))}
    </div>
  )
}

export default function AgentPanel({ greeting, insights, topics, answer, placeholder, onToast, scope, askSignal, showInsights = true, tools = false }: Props) {
  const [listening, setListening] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [items, setItems] = useState(insights)
  const [topic, setTopic] = useState(Object.keys(topics)[0])
  const [q, setQ] = useState('')
  const [msgs, setMsgs] = useState<Msg[]>([])
  const timers = useRef<number[]>([])
  const threadRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const nextId = useRef(1)

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])
  useEffect(() => {
    const el = threadRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [msgs])

  const mode: 'home' | 'typing' | 'chat' = msgs.length ? 'chat' : q.trim() ? 'typing' : 'home'
  const busy = msgs.some((m) => m.role === 'bot' && m.reply === null)

  function send(text: string, build: () => Reply, insightId?: string) {
    const me = nextId.current++
    const bot = nextId.current++
    setMsgs((ms) => [...ms, { id: me, role: 'me', text }, { id: bot, role: 'bot', text: '', reply: null, insightId }])
    setQ('')
    const t = window.setTimeout(() => setMsgs((ms) => ms.map((m) => (m.id === bot ? { ...m, reply: build() } : m))), 650 + Math.random() * 350)
    timers.current.push(t)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const ask = (question: string) => {
    const text = question.trim()
    if (!text || busy) return
    send(text, () => asReply(answer(text)))
  }

  const openInsight = (it: Insight) =>
    send(it.title, () => ({ text: it.detail, ...it.analysis, actions: it.actions }), it.id)

  function act(m: Msg, a: AgentAction) {
    setMsgs((ms) => ms.map((x) => (x.id === m.id ? { ...x, done: a.done } : x)))
    if (m.insightId) setItems((xs) => xs.filter((x) => x.id !== m.insightId))
    onToast(a.done)
  }

  const newChat = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    setMsgs([])
    setQ('')
  }

  useEffect(() => {
    if (askSignal) send(askSignal.q, () => asReply(answer(askSignal.q)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askSignal?.n])

  const n = items.length
  return (
    <aside className={`agent mode-${mode}`} aria-label="FinDesk Agent">
      <div className="agent-head">
        <span className="agent-logo">
          <img src="/agent-icon.svg" alt="" />
        </span>
        <h2>FinDesk Agent</h2>
        {mode === 'chat' && (
          <button type="button" className="agent-new" onClick={newChat} title="New chat · back to today’s summary" aria-label="New chat">
            <Ic.plus />
          </button>
        )}
      </div>

      {mode === 'home' && (
        <div className="agent-home" key="home">
          <p className="agent-hello">{greeting}</p>
          {showInsights && <p className="agent-sub">{n ? `I found ${n} thing${n === 1 ? '' : 's'} to look at today.` : 'All clear for today. Nice work.'}</p>}
          {showInsights && <ul className="agent-list">
            {items.map((it) => (
              <li key={it.id} className="agent-item">
                <button type="button" className="agent-item-btn" onClick={() => openInsight(it)}>
                  <span className={`agent-dot ${it.tone}`} />
                  <span className="agent-item-text">
                    <strong>{it.title}</strong>
                    <span>{it.sub}</span>
                  </span>
                  <span className="agent-chev">
                    <Ic.right />
                  </span>
                </button>
              </li>
            ))}
          </ul>}
          {showInsights && <div className="agent-spacer" />}
          <h3 className="agent-ask">Ask the Agent</h3>
          <div className="agent-topics" role="tablist">
            {Object.keys(topics).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={t === topic} className={`agent-topic${t === topic ? ' on' : ''}`} onClick={() => setTopic(t)}>
                {t}
              </button>
            ))}
          </div>
          <div className="agent-qs" key={topic}>
            {topics[topic].map((s) => (
              <button key={s} type="button" className="agent-q" onClick={() => ask(s)}>
                <span>{s}</span>
                <Ic.arrow />
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'typing' && (
        <div className="agent-typing-state" key="typing">
          <span className="agent-orb">
            <Ic.sparkle />
          </span>
          <p>{scope ?? 'Ask me anything about your books.'}</p>
          <small>Press Enter to send · Esc to clear</small>
        </div>
      )}

      {mode === 'chat' && (
        <div className="agent-thread" ref={threadRef} aria-live="polite" key="chat">
          {msgs.map((m) =>
            m.role === 'me' ? (
              <p key={m.id} className="bubble me">
                {m.text}
              </p>
            ) : (
              <div key={m.id} className="bubble bot">
                {m.reply ? (
                  <Answer r={m.reply} done={m.done} onAct={(a) => act(m, a)} />
                ) : (
                  <span className="thinking">
                    <span className="typing">
                      <i />
                      <i />
                      <i />
                    </span>
                    Analysing your books…
                  </span>
                )}
              </div>
            ),
          )}
        </div>
      )}

      <form
        className="agent-input"
        onSubmit={(e) => {
          e.preventDefault()
          ask(q)
        }}
      >
        {tools && (
          <>
            <button type="button" className="agent-tool" aria-label="Attach a file" title="Attach a bill or statement" onClick={() => fileRef.current?.click()}>
              <Ic.plus />
            </button>
            <input
              ref={fileRef}
              type="file"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) {
                  onToast(`${f.name} attached`)
                  ask(`Summarise ${f.name}`)
                }
              }}
            />
          </>
        )}
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setQ('')}
          placeholder={listening ? 'Listening…' : mode === 'chat' ? 'Ask a follow-up…' : placeholder}
          aria-label="Ask the agent"
        />
        {tools && (
          <button
            type="button"
            className={`agent-tool mic${listening ? ' on' : ''}`}
            aria-label={listening ? 'Listening' : 'Ask by voice'}
            title="Ask by voice"
            onClick={() => {
              if (listening) return
              setListening(true)
              const t = window.setTimeout(() => {
                setListening(false)
                setQ('What was the last month’s profit?')
                inputRef.current?.focus()
              }, 1600)
              timers.current.push(t)
            }}
          >
            <Ic.mic />
          </button>
        )}
        <button type="submit" className="agent-send" aria-label="Send" disabled={!q.trim() || busy}>
          <Ic.up />
        </button>
      </form>
    </aside>
  )
}
