import { useEffect, useState, type ReactNode } from 'react'

/* Desktop: renders the 1440x1024 design frame scaled to fill the window, so screens never scroll.
   Phones/tablets (< 900px wide) fall back to a normal scrolling layout. */
const DESIGN_H = 1024
const MIN_DESIGN_W = 1280
const DESIGN_W = 1440

/** `fixed`: always render the exact 1440x1024 frame (scaled to fit, centred) so wide screens
 *  don't stretch the layout. The free space on either side is filled by `.stage-outer.fixed`. */
export default function FitStage({ children, fixed = false, className = '' }: { children: ReactNode; fixed?: boolean; className?: string }) {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  if (vp.w < 900) return <div className="stage-mobile">{children}</div>

  if (fixed) {
    const s = Math.min(vp.h / DESIGN_H, vp.w / DESIGN_W)
    const left = (vp.w - DESIGN_W * s) / 2
    const top = (vp.h - DESIGN_H * s) / 2
    return (
      <div className={`stage-outer fixed ${className}`} style={{ ['--gutter' as string]: `${left}px` }}>
        <div className="stage" style={{ width: DESIGN_W, height: DESIGN_H, transform: `translate(${left}px, ${top}px) scale(${s})` }}>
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
