import { useEffect, useState, type ReactNode } from 'react'

/* Floating cards on the right-hand onboarding panel. Each step has its own scene,
   and the scenes react to what the person is doing on the left. */

const Tick = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12l5 5L20 7" />
  </svg>
)

function useTicker(ms: number, max: number) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => setN((v) => (v + 1) % max), ms)
    return () => window.clearInterval(t)
  }, [ms, max])
  return n
}

function Chip({ pos, tone, icon, title, sub, k }: { pos: 'a' | 'b'; tone: string; icon: ReactNode; title: string; sub: string; k?: string }) {
  return (
    <div className={`ov-chip ${pos}`} key={k}>
      <span className={`ov-badge ${tone}`}>{icon}</span>
      <span className="ov-who">
        <strong>{title}</strong>
        <span>{sub}</span>
      </span>
    </div>
  )
}

/* ---------- Role ---------- */
const ROLE_SCENES: Record<string, { rows: { icon: ReactNode; label: string; val: string; tone: string }[]; chip: [string, string] }> = {
  'Business Owner': {
    rows: [
      { icon: '₹', label: 'Cash position', val: '₹12.6L', tone: 'plain' },
      { icon: <Bars />, label: 'Sales this month', val: '+18%', tone: 'green' },
      { icon: <Clock />, label: 'GST due', val: '20th', tone: 'plain' },
    ],
    chip: ['Cash up 18%', 'Best month this year'],
  },
  'Finance Manager': {
    rows: [
      { icon: <Tick />, label: 'Approvals queue', val: '4', tone: 'red' },
      { icon: <Bars />, label: 'Cash flow report', val: '+12%', tone: 'green' },
      { icon: <Clock />, label: 'Team spend', val: '₹4.8L', tone: 'plain' },
    ],
    chip: ['4 approvals pending', 'Review before 6 PM today'],
  },
  'CAs and auditors': {
    rows: [
      { icon: <Tick />, label: 'Audit queue', val: '12', tone: 'red' },
      { icon: <Bars />, label: 'Ledger checks', val: '98%', tone: 'green' },
      { icon: <Clock />, label: 'Filings due', val: '3', tone: 'plain' },
    ],
    chip: ['3 filings due', 'GSTR-1 · GSTR-3B · TDS'],
  },
}

function Bars() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="3" y="13" width="4" height="8" rx="1" />
      <rect x="10" y="8" width="4" height="13" rx="1" />
      <rect x="17" y="3" width="4" height="18" rx="1" />
    </svg>
  )
}
function Clock() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

export function RoleVisual({ role }: { role: string | null }) {
  const r = role && ROLE_SCENES[role] ? role : 'Finance Manager'
  const s = ROLE_SCENES[r]
  return (
    <div className="ov" aria-hidden="true">
      <Chip pos="a" tone="green" icon={<Tick />} title={role ? 'Role saved' : 'Pick a role'} sub={`${r} · setup tailored`} k={`a${r}`} />
      <div className="ov-card">
        <div className="ov-head">
          <span className="ov-ico">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <rect x="4" y="4" width="16" height="16" rx="4" />
              <path d="M4 10h16" />
            </svg>
          </span>
          <span className="ov-who">
            <strong>Your workspace</strong>
            <span key={r} className="ov-swap">Shortcuts for {r}</span>
          </span>
        </div>
        {s.rows.map((row, i) => (
          <div className="ov-row" key={`${r}${i}`} style={{ animationDelay: `${i * 70}ms` }}>
            <span className="ov-row-ico">{row.icon}</span>
            <span className="ov-row-label">{row.label}</span>
            <span className={`ov-val ${row.tone}`}>{row.val}</span>
          </div>
        ))}
      </div>
      <Chip pos="b" tone="amber" icon={<span className="ov-dot" />} title={s.chip[0]} sub={s.chip[1]} k={`b${r}`} />
    </div>
  )
}

/* ---------- Organization ---------- */
export function OrgVisual({ name, gst }: { name?: string; gst?: boolean }) {
  const n = useTicker(3200, 3)
  const synced = ['updated just now', 'updated 1 min ago', 'syncing…'][n]
  const short = name?.trim() ? name.trim() : 'Business snapshot'
  return (
    <div className="ov" aria-hidden="true">
      <Chip
        pos="a"
        tone="blue"
        icon={
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
            <path d="M3 10l9-6 9 6M5 10v9M19 10v9M9 10v9M15 10v9M3 21h18" />
          </svg>
        }
        title="Bank synced"
        sub={`3 accounts · ${synced}`}
      />
      <div className="ov-card">
        <div className="ov-head between">
          <strong className="ov-title" title={short}>
            {short}
          </strong>
          <span className="ov-pill">This month</span>
        </div>
        <div className="ov-kpis">
          <div>
            <span>Receivables</span>
            <strong>₹6.4L</strong>
            <em className="up">▲ 14%</em>
          </div>
          <div>
            <span>Payables</span>
            <strong>₹2.1L</strong>
            <em className="down">▼ 6%</em>
          </div>
          <div>
            <span>GST payable</span>
            <strong>{gst === false ? '—' : '₹48K'}</strong>
            <em>{gst === false ? 'Not registered' : 'Due 20th'}</em>
          </div>
        </div>
        <span className="ov-cap">Cash flow</span>
        <svg className="ov-line" viewBox="0 0 240 70" preserveAspectRatio="none">
          <defs>
            <linearGradient id="ovfill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#3441b0" stopOpacity="0.18" />
              <stop offset="1" stopColor="#3441b0" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path className="ov-area" d="M0 62 L30 50 L60 58 L95 40 L125 48 L165 22 L200 28 L236 6 L236 70 L0 70Z" fill="url(#ovfill)" />
          <path className="ov-stroke" d="M0 62 L30 50 L60 58 L95 40 L125 48 L165 22 L200 28 L236 6" fill="none" stroke="#3441b0" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
          <circle className="ov-peak" cx="236" cy="6" r="4" fill="#22a559" />
        </svg>
      </div>
      {gst === false ? (
        <Chip pos="b" tone="blue" icon={<Tick />} title="GST off for now" sub="Turn it on any time in settings" k="nogst" />
      ) : (
        <Chip pos="b" tone="amber" icon="!" title="GSTR-1 due in 3 days" sub="We'll remind you on the 9th" k="gst" />
      )}
    </div>
  )
}

/* ---------- Team ---------- */
// Oldest first; the feed starts showing Riya, Alvi, Dev and new items slide in on top.
const ACTIVITY = [
  { who: 'Dev', c: 'c3', text: 'Dev uploaded 6 bills', sub: 'Auto-categorised' },
  { who: 'Alvi', c: 'c2', text: 'Alvi reconciled 48 entries', sub: 'HDFC Current · Nov' },
  { who: 'Riya', c: 'c1', text: 'Riya approved invoice #1042', sub: '₹1,18,000 · Sharma Steel' },
  { who: 'Sara', c: 'c1', text: 'Sara filed GSTR-1', sub: 'Nov return · on time' },
  { who: 'Arun', c: 'c2', text: 'Arun paid 3 vendors', sub: '₹2,40,500 · via NEFT' },
]

export function TeamVisual({ invited = 0 }: { invited?: number }) {
  const n = useTicker(2600, ACTIVITY.length)
  const rows = [0, 1, 2].map((k) => ACTIVITY[(n + 2 + ACTIVITY.length - k) % ACTIVITY.length])
  const ago = ['2m', '9m', '21m']
  const online = 3 + invited
  return (
    <div className="ov" aria-hidden="true">
      <div className="ov-chip a">
        <span className="ov-avs">
          <i className="c1" />
          <i className="c3" />
          <i className="c2" />
        </span>
        <span className="ov-who">
          <strong key={online} className="ov-swap">
            {online} teammates {invited ? 'invited' : 'online'}
          </strong>
          <span>Working together now</span>
        </span>
      </div>
      <div className="ov-card">
        <div className="ov-head between">
          <strong className="ov-title">Team activity</strong>
          <span className="ov-pill green">
            <i className="ov-live" /> Live
          </span>
        </div>
        {rows.map((r, i) => (
          <div className={`ov-row tall${i === 0 && n > 0 ? ' fresh' : ''}`} key={r.text}>
            <span className={`ov-av ${r.c}`}>{r.who[0]}</span>
            <span className="ov-who grow">
              <strong>{r.text}</strong>
              <span>{r.sub}</span>
            </span>
            <span className="ov-ago">{ago[i]}</span>
          </div>
        ))}
      </div>
      <Chip pos="b" tone="red" icon="!" title="Duplicate caught" sub="Bill #8841 · saved ₹12,400" />
    </div>
  )
}

/* ---------- Joining a team ---------- */
const SETUP = [
  { t: 'Books imported', s: '1,240 transactions' },
  { t: 'Bank connected', s: 'Auto-sync every hour' },
  { t: 'GST linked', s: 'Returns tracked automatically' },
]

export function JoinVisual() {
  const [done, setDone] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDone(SETUP.length)
      return
    }
    // Fill the checklist one by one, then stay complete.
    if (done >= SETUP.length) return
    const t = window.setTimeout(() => setDone((d) => d + 1), done === 0 ? 700 : 1000)
    return () => window.clearTimeout(t)
  }, [done])
  const shown = Math.min(done, SETUP.length)
  const pct = Math.round((shown / SETUP.length) * 100)
  return (
    <div className="ov" aria-hidden="true">
      <Chip pos="a" tone="green" icon={<Tick />} title="Invite accepted" sub="Welcome to the team" />
      <div className="ov-card">
        <div className="ov-head between">
          <strong className="ov-title">Getting you set up</strong>
          <span className="ov-pct">{pct}%</span>
        </div>
        <div className="ov-track">
          <i style={{ width: `${pct}%` }} />
        </div>
        {SETUP.map((s, i) => (
          <div className={`ov-row tall step${i < shown ? ' ok' : ''}`} key={s.t}>
            <span className="ov-tick">
              <Tick size={12} />
            </span>
            <span className="ov-who grow">
              <strong>{s.t}</strong>
              <span>{s.s}</span>
            </span>
          </div>
        ))}
      </div>
      <Chip
        pos="b"
        tone="blue"
        icon={
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z" />
          </svg>
        }
        title="Access granted"
        sub="Books · Banking · Reports"
      />
    </div>
  )
}
