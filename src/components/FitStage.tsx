import { useEffect, useState, type ReactNode } from 'react'

/* Desktop: renders the 1440x1024 design frame scaled to fill the window, so screens never scroll.
   Phones/tablets (< 900px wide) fall back to a normal scrolling layout. */
const DESIGN_H = 1024
const MIN_DESIGN_W = 1280

/** `fixed`: fill the screen at the designed 1440px width (content scrolls vertically). */
export default function FitStage({ children, fixed = false, className = '' }: { children: ReactNode; fixed?: boolean; className?: string }) {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  if (vp.w < 900) return <div className="stage-mobile">{children}</div>

  if (fixed) {
    // Always lay the page out at the designed 1440px width and fill the screen;
    // the height follows the screen and the content area scrolls when it is taller.
    const s = Math.min(Math.max(vp.w / 1440, 0.85), vp.h / 640)
    return (
      <div className={`stage-outer ${className}`}>
        <div className="stage" style={{ width: vp.w / s, height: vp.h / s, transform: `scale(${s})` }}>
          {children}
        </div>
      </div>
    )
  }

  const s = Math.min(vp.h / DESIGN_H, vp.w / MIN_DESIGN_W)
  return (
    <div className="stage-outer">
      <div className="stage" style={{ width: vp.w / s, height: vp.h / s, transform: `scale(${s})` }}>
        {children}
      </div>
    </div>
  )
}
