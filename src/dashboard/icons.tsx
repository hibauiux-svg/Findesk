import type { ReactNode } from 'react'

const I = ({ children, size = 20, sw = 1.8 }: { children: ReactNode; size?: number; sw?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

export const Ic = {
  grid: () => <I><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="3.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></I>,
  work: () => <I><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 12l2.5 2.5L16 9" /></I>,
  sparkle: () => <I><path d="M10 3l1.6 4.4L16 9l-4.4 1.6L10 15l-1.6-4.4L4 9l4.4-1.6z" /><path d="M18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z" /></I>,
  ledger: () => <I><rect x="3.5" y="4" width="14" height="16" rx="2" /><path d="M7 8.5h7M7 12h4M14 20l6.5-6.5-2-2L12 18v2z" /></I>,
  bank: () => <I><path d="M3 9l9-5 9 5M5 9v9M10 9v9M14 9v9M19 9v9M3 20h18" /></I>,
  docs: () => <I><rect x="6" y="3.5" width="14" height="14" rx="2" /><path d="M4 7v12a1.5 1.5 0 001.5 1.5H16M9.5 8h7M9.5 11.5h7M9.5 15h4" /></I>,
  tax: () => <I><path d="M4 7h7M4 12h5M4 17h7M14 8l6 8M20 8l-6 8" /></I>,
  reports: () => <I><rect x="4" y="3.5" width="16" height="17" rx="2" /><path d="M8.5 16.5v-4M12 16.5V8M15.5 16.5v-6" /></I>,
  review: () => <I><rect x="4" y="3.5" width="16" height="17" rx="2" /><path d="M8 9h4M8 13h3M13 15l2 2 3.5-4" /></I>,
  clients: () => <I><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20c.6-3.5 3.3-5.5 6.5-5.5s5.9 2 6.5 5.5M16 5.2a3.5 3.5 0 010 6.6M18.5 14.8c1.7.8 2.8 2.6 3 5.2" /></I>,
  inbox: () => <I><path d="M4 13.5l2.4-8A2 2 0 018.3 4h7.4a2 2 0 011.9 1.5l2.4 8V18a2 2 0 01-2 2H6a2 2 0 01-2-2z" /><path d="M4 13.5h4.5l1.5 2.5h4l1.5-2.5H20" /></I>,
  settings: () => <I><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></I>,
  support: () => <I><path d="M4 14v-2a8 8 0 0116 0v2" /><rect x="3" y="13.5" width="4" height="6" rx="1.5" /><rect x="17" y="13.5" width="4" height="6" rx="1.5" /></I>,
  search: () => <I size={22}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></I>,
  calendar: () => <I><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2" /></I>,
  bell: () => <I size={22}><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 20.5a2 2 0 004 0" /></I>,
  right: () => <I size={18} sw={2.2}><path d="M9 6l6 6-6 6" /></I>,
  down: () => <I size={18} sw={2.2}><path d="M6 9l6 6 6-6" /></I>,
  arrow: () => <I size={18} sw={2}><path d="M5 12h14M13 6l6 6-6 6" /></I>,
  up: () => <I size={18} sw={2.2}><path d="M12 19V5M6 11l6-6 6 6" /></I>,
  mic: () => <I size={20} sw={2}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21" /></I>,
  plus: () => <I sw={2.2}><path d="M12 5v14M5 12h14" /></I>,
  out: () => <I size={18} sw={2.2}><path d="M7 17L17 7M9 7h8v8" /></I>,
  in: () => <I size={18} sw={2.2}><path d="M17 7L7 17M15 17H7V9" /></I>,
  clock: () => <I size={18} sw={2.2}><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.5 2" /></I>,
  swap: () => <I size={18} sw={2.2}><path d="M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3" /></I>,
  send: () => <I size={18} sw={2}><path d="M4 12l16-8-6 16-2.5-6.5z" /></I>,
  undo: () => <I size={18} sw={2}><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 010 12h-3" /></I>,
  panel: () => <I sw={1.8}><rect x="3.5" y="4" width="17" height="16" rx="2" /><path d="M9 4v16M5.5 9h1.5M5.5 12h1.5" /></I>,
  check: () => <I size={14} sw={3}><path d="M5 12.5l4.5 4.5L19 7.5" /></I>,
  x: () => <I size={18} sw={2}><path d="M6 6l12 12M18 6L6 18" /></I>,
  file: () => <I size={18}><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5" /></I>,
}
