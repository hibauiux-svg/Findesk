export const Logo = ({ light = true }: { light?: boolean }) => (
  <span className="logo" style={{ color: light ? '#fff' : 'var(--text)' }}>
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="fd-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF9A66" />
          <stop offset="0.5" stopColor="#F06A35" />
          <stop offset="1" stopColor="#D9461C" />
        </linearGradient>
      </defs>
      <path d="M9.5 3h18.5l-2.2 6H15.6l-1.1 3.4h9.3l-2.1 5.6h-9.2L9.4 29H2.6l6-17.6C9.6 8.4 9.5 3 9.5 3z" fill="url(#fd-logo)" />
    </svg>
    FinDesk
  </span>
)

export const Check = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

export const Shield = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
    <path d="M8.5 12l2.5 2.5 4.5-5" />
  </svg>
)

export const Chevron = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9l6 6 6-6" />
  </svg>
)

export const Lock = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="10" width="14" height="11" rx="2" />
    <path d="M8 10V7a4 4 0 018 0v3" />
    <circle cx="12" cy="15.5" r="1.2" fill="currentColor" />
  </svg>
)

export const CloseCircle = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M9 9l6 6M15 9l-6 6" />
  </svg>
)

export const Plus = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const PlusCircle = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v8M8 12h8" />
  </svg>
)

export const Upload = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M4 15v4h16v-4" />
  </svg>
)

export const SlackIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="10" y="2" width="4" height="9" rx="2" />
    <rect x="13" y="10" width="9" height="4" rx="2" />
    <rect x="10" y="13" width="4" height="9" rx="2" />
    <rect x="2" y="10" width="9" height="4" rx="2" />
  </svg>
)

export const LinkIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />
  </svg>
)

export const GoogleG = () => (
  <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
)

export const Briefcase = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M3 12h18" />
  </svg>
)

export const Wallet = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M12 9h8v6h-8a3 3 0 010-6z" />
    <circle cx="13" cy="12" r=".8" fill="currentColor" />
  </svg>
)

export const DocRupee = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
    <path d="M14 3v5h5M9.5 11.5h5M9.5 13.5h5M12.5 11.5c1.5 0 1.5 2 0 2H10l3.5 3.5" />
  </svg>
)

/* Traced from the Figma onboarding panel: bars, trend line and card. Animates once per visit. */
let illustrationPlayed = false

export const Illustration = () => {
  const animate = !illustrationPlayed
  illustrationPlayed = true
  const pts = [
    [255, 1061],
    [314, 1026],
    [374, 1050],
    [434, 990],
  ]
  return (
    <svg className={`illustration${animate ? ' animate' : ''}`} viewBox="172 928 400 256" aria-hidden="true">
      <rect className="ill-bar" style={{ animationDelay: '0.05s' }} x="295" y="1057" width="38" height="121" rx="4" fill="#5A67C8" />
      <rect className="ill-bar" style={{ animationDelay: '0.15s' }} x="355" y="1080" width="38" height="98" rx="4" fill="#5A67C8" />
      <rect className="ill-bar" style={{ animationDelay: '0.25s' }} x="415" y="1020" width="38" height="158" rx="4" fill="#6F7AD0" />
      <rect className="ill-bar" style={{ animationDelay: '0.35s' }} x="475" y="973" width="38" height="205" rx="4" fill="#DDE1FA" />
      <polyline className="ill-line" points="255,1061 314,1026 374,1050 434,990 494,942" fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      {pts.map(([x, y], i) => (
        <circle key={x} className="ill-dot" style={{ animationDelay: `${0.7 + i * 0.12}s` }} cx={x} cy={y} r="7" fill="#3441B0" stroke="#fff" strokeWidth="3" />
      ))}
      <circle className="ill-dot ill-peak" style={{ animationDelay: '1.2s' }} cx="494" cy="942" r="8" fill="#5BD3A0" stroke="#fff" strokeWidth="3" />
      <g className="ill-card">
        <rect x="188" y="1089" width="147" height="88" rx="12" fill="#4552BC" stroke="#fff" strokeWidth="3" />
        <circle cx="213" cy="1114" r="8" fill="#5BD3A0" />
        <rect x="206" y="1151" width="40" height="5" rx="2.5" fill="#fff" />
        <rect x="298" y="1146" width="22" height="13" rx="3" fill="#fff" />
      </g>
      <line x1="180" y1="1178" x2="567" y2="1178" stroke="#7F89D6" strokeWidth="2.5" />
    </svg>
  )
}
