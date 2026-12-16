import { useEffect, useState, type ReactNode } from 'react'

/* Desktop: renders the 1440x1024 design frame scaled to fill the window (never narrower than 1440), so screens never scroll.
   Phones (< 600px wide) fall back to a normal scrolling layout. */
const DESIGN_H = 1024
const MIN_DESIGN_W = 1440

/** `fixed`: fill the screen with the dashboard, no scrolling and no stretched sections.
    `minH`: the shortest canvas the page needs. Onboarding passes a smaller value, so on wide
    desktops it scales up (closer to the 1440 design) instead of becoming a very wide canvas. */
export default function FitStage({ children, fixed = false, className = '', minH = DESIGN_H }: { children: ReactNode; fixed?: boolean; className?: string; minH?: number }) {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  // The dashboard keeps its desktop layout on every screen (fixed sidebar, no page scroll).
  if (vp.w < 600 && !fixed) return <div className="stage-mobile">{children}</div>

  if (fixed) {
    // Dashboard: always the 1440px-wide design, scaled to the window width, so every section
    // keeps its designed size. If the window is shorter than the design, the content area
    // scrolls (the sidebar and top bar stay put).
    const s = vp.w / 1440
    return (
      <div className={`stage-outer ${className}`}>
        <div className="stage" style={{ width: vp.w / s, height: vp.h / s, transform: `scale(${s})` }}>
          {children}
        </div>
      </div>
    )
  }

  const s = Math.min(vp.h / minH, vp.w / MIN_DESIGN_W)
  return (
    <div className="stage-outer">
      <div className="stage" style={{ width: vp.w / s, height: vp.h / s, transform: `scale(${s})` }}>
        {children}
      </div>
    </div>
  )
}
