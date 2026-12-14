import type { ReactNode } from 'react'
import { Check } from './Icons'

/* Dark right-hand panel used on sign-up, onboarding and the invite flow.
   A glass illustration for the current step, a "Your setup" progress card,
   and the encrypted-data badge tucked into the bottom-right corner. */

export type Scene = 'signup' | 'role' | 'org' | 'team' | 'join'

const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
const Svg = ({ children, size = 26 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...s} aria-hidden="true">
    {children}
  </svg>
)
const Ico = {
  user: <Svg><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6" /></Svg>,
  brief: <Svg size={22}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2M3 12h18" /></Svg>,
  wallet: <Svg size={22}><path d="M4 7h14a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2h11" /><path d="M16 13.5h2" /></Svg>,
  doc: <Svg size={22}><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5M9 13h6M9 16.5h4" /></Svg>,
  mail: <Svg size={56}><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M3 6.5l9 6.5 9-6.5" /></Svg>,
  shield: <Svg size={20}><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></Svg>,
}

const Spark = ({ cls }: { cls: string }) => (
  <svg className={`gl-spark ${cls}`} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z" fill="currentColor" />
  </svg>
)
const Extra = {
  chart: <Svg size={22}><path d="M6 18v-5M11 18V9M16 18V6" /></Svg>,
  check: <Svg size={20}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>,
  plus: <Svg size={14}><path d="M12 5v14M5 12h14" /></Svg>,
}
const ROLE_ICON: Record<string, ReactNode> = {
  'Business Owner': <Svg size={44}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2M3 12h18" /></Svg>,
  'Finance Manager': <Svg size={44}><path d="M4 7h14a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2h11" /><path d="M16 13.5h2" /></Svg>,
  'CAs and auditors': <Svg size={44}><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5M9 13h6M9 16.5h4" /></Svg>,
}

function Illustration({ scene, role, invited }: { scene: Scene; role?: string | null; invited?: number }) {
  if (scene === 'role') {
    return (
      <div className="gl-scene gl-role">
        <Spark cls="s1" />
        <Spark cls="s2" />
        <span className="gl-orbit o-a" />
        <span className="gl-orbit o-b" />
        <span className="gl-core big" key={role ?? 'none'}>
          {ROLE_ICON[role ?? 'Business Owner'] ?? ROLE_ICON['Business Owner']}
        </span>
        <span className="gl-orb o1">{Extra.chart}</span>
        <span className="gl-orb o2">{Ico.shield}</span>
        <span className="gl-orb o3 sm">{Extra.check}</span>
        <span className="gl-orb o4">{Ico.doc}</span>
      </div>
    )
  }
  if (scene === 'org') {
    return (
      <div className="gl-scene gl-org">
        <Spark cls="s1" />
        <Spark cls="s2" />
        <div className="gl-chart">
          {[26, 44, 62, 82].map((h, i) => (
            <span key={i} style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }}>
              <i />
            </span>
          ))}
        </div>
        <span className="gl-base" />
        <svg className="gl-trend" viewBox="0 0 300 220" fill="none" aria-hidden="true">
          <path d="M8 196 C60 180 90 150 130 140 S200 110 240 70 S280 30 292 22" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" pathLength={1} />
          <circle cx="292" cy="22" r="9" fill="#fff" stroke="rgba(255,255,255,.35)" strokeWidth="8" />
        </svg>
      </div>
    )
  }
  if (scene === 'team') {
    const n = Math.min(5, invited ?? 0)
    const nodes = [
      { cls: 'p1', x: 62, y: 50 },
      { cls: 'p2', x: 276, y: 44 },
      { cls: 'p3', x: 52, y: 196 },
      { cls: 'p4', x: 282, y: 192 },
      { cls: 'p5', x: 170, y: 250 },
    ]
    return (
      <div className="gl-scene gl-team">
        <Spark cls="s1" />
        <Spark cls="s2" />
        <svg className="gl-links" viewBox="0 0 340 300" aria-hidden="true">
          {nodes.map((p, i) => (
            <line key={p.cls} x1={170} y1={126} x2={p.x} y2={p.y} className={i < n ? 'on' : ''} />
          ))}
        </svg>
        <span className="gl-core round">
          <Svg size={42}><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6" /></Svg>
          <i className="gl-plus">{Extra.plus}</i>
        </span>
        {nodes.map((p, i) => (
          <span key={p.cls} className={`gl-node ${p.cls}${i < n ? ' on' : ''}`}>
            {i < n ? <Check size={16} /> : Ico.user}
          </span>
        ))}
      </div>
    )
  }
  if (scene === 'join') {
    return (
      <div className="gl-scene gl-join">
        <Spark cls="s1" />
        <Spark cls="s2" />
        <Spark cls="s3" />
        <span className="gl-letter">
          <i />
          <i />
          <i />
        </span>
        <span className="gl-env">
          <svg viewBox="0 0 240 150" fill="none" aria-hidden="true">
            <path d="M6 10l114 78L234 10M6 144l84-66M234 144l-84-66" stroke="rgba(255,255,255,.75)" strokeWidth="1.6" />
          </svg>
        </span>
        <span className="gl-badge">
          <Check size={30} />
        </span>
      </div>
    )
  }
  return (
    <div className="gl-scene gl-signup">
      <Spark cls="s1" />
      <Spark cls="s2" />
      <span className="gl-ring-c r1" />
      <span className="gl-ring-c r2" />
      <span className="gl-card back" />
      <span className="gl-card front">
        <i className="chip" />
        <i className="nfc">)))</i>
        <i className="num">•••• &nbsp;•••• &nbsp;•••• &nbsp;••••</i>
        <i className="name" />
        <i className="mc" />
      </span>
    </div>
  )
}

export interface SetupStep {
  title: string
  subtitle: string
  onClick?: () => void
}

interface Props {
  scene: Scene
  steps?: SetupStep[]
  /** 0-based index of the current step; steps.length means all done. */
  current?: number
  role?: string | null
  invited?: number
  /** Signup only: the name and email being typed, shown live on the quote card. */
  person?: { name?: string; email?: string }
}

export default function OnbPanel({ scene, steps, current = 0, role, invited, person }: Props) {
  const total = steps?.length ?? 0
  const shown = Math.min(current + 1, total)
  return (
    <div className="op-wrap">
    <aside className="op" aria-label="Setup progress">
      <div className="op-glow" aria-hidden="true" />
      <div className="op-stage" aria-hidden="true">
        <Illustration scene={scene} role={role} invited={invited} />
      </div>

      {scene === 'signup' ? (
        <figure className="op-quote op-glass">
          <blockquote>
            “Introducing FinDesk, bringing your company’s finance work, people and decisions together in one trusted, professional space.”
          </blockquote>
          {/* Empty until the user types; space is kept so the card doesn't jump. */}
          <figcaption aria-live="polite">
            <strong>{person?.name?.trim() || '\u00a0'}</strong>
            <span>{person?.email?.trim() || '\u00a0'}</span>
          </figcaption>
        </figure>
      ) : (
        steps && (
          <div className="op-setup op-glass">
            <div className="op-setup-head">
              <strong>Your setup</strong>
              <span>{current >= total ? 'All done' : `Step ${shown} of ${total}`}</span>
            </div>
            <div className="op-track">
              <i style={{ width: `${(Math.min(current, total) / total) * 100 || 6}%` }} />
            </div>
            <ol className="op-steps">
              {steps.map((st, i) => {
                const state = i < current ? 'done' : i === current ? 'now' : 'todo'
                const body = (
                  <>
                    <span className="op-dot">{state === 'done' ? <Check size={13} /> : i + 1}</span>
                    <span className="op-text">
                      <strong>{st.title}</strong>
                      <span>{st.subtitle}</span>
                    </span>
                  </>
                )
                return (
                  <li key={st.title} className={`op-step ${state}`} aria-current={state === 'now' ? 'step' : undefined}>
                    {state === 'done' && st.onClick ? (
                      <button type="button" onClick={st.onClick} title={`Edit ${st.title}`}>
                        {body}
                      </button>
                    ) : (
                      <div>{body}</div>
                    )}
                  </li>
                )
              })}
            </ol>
          </div>
        )
      )}
    </aside>
      <div className="op-secure">
        <span className="op-secure-ic">{Ico.shield}</span>
        <span>
          <strong>Your data is encrypted</strong>
          <span>Bank-grade security, always on</span>
        </span>
      </div>
    </div>
  )
}
