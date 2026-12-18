import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { DNodeView, RenderProvider, rgba, type Hook } from './render'
import type { DNode, ScreenData } from './types'
import { grow, shiftX, spread } from './reflow'
import './design.css'

/* Loads one exported screen (lazily) and shows it scaled to the window.
   App screens: the 1440x1024 design scaled to fit the window; the sidebar and top bar stay fixed and
   only screens taller than 1024 scroll. Onboarding screens: the whole 1440x1024 frame fits the window. */

const loaders = import.meta.glob<ScreenData>('./data/screens/*.json', { import: 'default' })
const cache: Record<string, ScreenData> = {}

export function useScreen(slug: string): ScreenData | null {
  const [data, setData] = useState<ScreenData | null>(cache[slug] ?? null)
  useEffect(() => {
    if (cache[slug]) { setData(cache[slug]); return }
    let alive = true
    const load = loaders[`./data/screens/${slug}.json`]
    if (!load) return
    load().then((d) => { cache[slug] = d; if (alive) setData(d) })
    return () => { alive = false }
  }, [slug])
  return cache[slug] ?? data
}
export const preloadScreen = (slug: string) => {
  const load = loaders[`./data/screens/${slug}.json`]
  if (load && !cache[slug]) load().then((d) => { cache[slug] = d })
}

export function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return vp
}

const rootBg = (n: DNode) => {
  const f = n.f?.find((p) => p.t === 'S')
  return f ? rgba(f.c!, f.a) : '#f3eee4'
}

/** The sidebar fills the window height; items pinned to the bottom (Settings, Support) stay at the bottom.
    When the window is shorter than the open menu needs, the sidebar grows and scrolls instead of overlapping. */
function fitMenu(menu: DNode, h: number): DNode {
  const kids = menu.k ?? []
  const bottom = kids.filter((c) => c.y > menu.h / 2)
  const top = kids.filter((c) => c.y <= menu.h / 2)
  const topEnd = Math.max(0, ...top.map((c) => c.y + c.h))
  const bottomStart = Math.min(menu.h, ...bottom.map((c) => c.y))
  const need = topEnd + 32 + (menu.h - bottomStart)
  const H = Math.max(h, need)
  return { ...menu, h: H, k: kids.map((c) => (c.y > menu.h / 2 ? { ...c, y: H - (menu.h - c.y) } : c)) }
}

/* ---- Collapsible sidebar (the button beside the logo). Remembered on this device. ---- */
const RAIL = 72
let collapsed = (() => { try { return localStorage.getItem('fd-sidebar') === 'rail' } catch { return false } })()
const listeners = new Set<() => void>()
export const sidebar = {
  get collapsed() { return collapsed },
  toggle() {
    collapsed = !collapsed
    try { localStorage.setItem('fd-sidebar', collapsed ? 'rail' : 'open') } catch { /* private mode */ }
    listeners.forEach((l) => l())
  },
}
export const useSidebarCollapsed = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => collapsed)

const DARK = '#1e4634'
const isDark = (n: DNode) => n.f?.some((f) => f.t === 'S' && f.c?.toLowerCase() === DARK)
/** The sidebar as a narrow rail of icons: labels, arrows, badges and sub-items are hidden. */
function railMenu(menu: DNode): DNode {
  // A selected page inside a closed sub-menu marks its section with a light highlight (its icon stays dark).
  const item = (it: DNode, on: boolean): DNode => ({
    ...it, w: 40,
    f: on && !isDark(it) ? [{ t: 'S', a: 1, c: '#dcebe1' }] : it.f,
    k: it.k?.map((c) => ((c.svg || c.k?.some((g) => g.svg) || /Icon/.test(c.n)) && c.x < 20 ? c : { ...c, hid: 1 as const })),
  })
  const list = (frame: DNode): DNode => {
    let y = 0
    const kids = [...(frame.k ?? [])].sort((a, b) => a.y - b.y).map((c) => {
      if (c.n === 'Submenu') return { ...c, hid: 1 as const }
      const sub = frame.k?.find((s) => s.n === 'Submenu' && s.y > c.y && s.y - (c.y + c.h) < 8)
      const on = !!isDark(c) || !!sub?.k?.some(isDark)
      const out = { ...item(c, on), y }
      y += c.h + 4
      return out
    })
    return { ...frame, w: 40, h: Math.max(y, 0), k: kids }
  }
  return {
    ...menu, w: RAIL,
    k: menu.k?.map((c) => {
      if (c.n === 'Menu Items' || c.n === 'Settings Panel') return list(c)
      if (c.n === 'left_panel_open') return { ...c, x: (RAIL - c.w) / 2, y: 28 }
      if (/^Logo/.test(c.n)) return { ...c, hid: 1 as const }
      if (c.svg && c.h === 0) return { ...c, w: 40, svg: c.svg.rb ? { ...c.svg, rb: [c.svg.rb[0], c.svg.rb[1], 40, c.svg.rb[3]] } : c.svg, sx: 1 } as DNode
      return c
    }),
  }
}

export function AppScreen({ data, hook, overlay, scrollKey }: { data: ScreenData; hook?: Hook; overlay?: ReactNode; scrollKey?: string }) {
  const vp = useViewport()
  const root = data.tree
  // One scale for every app screen: the design's 1024px height fits the window, so the dashboard never
  // scrolls, and the layout widens to fill the window's width. Taller screens scroll at the same scale.
  const s = Math.min(vp.w / 1440, vp.h / 1024)
  const W = Math.max(1440, vp.w / s)
  const stageH = vp.h / s
  const rail = useSidebarCollapsed()
  const menu = root.k?.find((c) => c.n === 'Menu Container')
  const top = root.k?.find((c) => c.n === 'Top Bar')
  const mw = menu?.w ?? 0
  const freed = rail && menu ? mw - RAIL : 0 // width handed to the page when the sidebar is a rail
  const dw = Math.round(W - 1440) + freed
  // Everything beside the sidebar is laid out again for the window's width (see reflow.ts).
  const content = useMemo(() => {
    const kids = root.k?.filter((c) => c !== menu && c !== top) ?? []
    return spread(kids.map((c) => shiftX(c, -mw)), 1440 - mw, dw).map((c) => shiftX(c, mw - freed))
  }, [root, menu, top, dw, mw, freed])
  const topFit = useMemo(() => (top ? shiftX(grow(top, dw), -freed) : null), [top, dw, freed])
  const menuFit = useMemo(() => (menu ? fitMenu(rail ? railMenu(menu) : menu, Math.max(stageH, 640)) : null), [menu, stageH, rail])
  return (
    <RenderProvider value={{ svgs: data.svgs, hook }}>
      <div className="stage-outer" style={{ background: rootBg(root) }}>
        <div className="stage" style={{ width: W, height: stageH, transform: `scale(${s})`, background: rootBg(root) }}>
          <div className="stage-scroll" key={scrollKey}>
            <div style={{ position: 'relative', width: W, height: root.h }}>
              {content.map((c) => <DNodeView key={c.i} node={c} />)}
            </div>
          </div>
          {menuFit && (
            <div className="stage-menu" style={{ width: menuFit.w, height: stageH }}>
              <div style={{ position: 'relative', width: menuFit.w, height: menuFit.h }}><DNodeView node={menuFit} /></div>
            </div>
          )}
          {topFit && <DNodeView node={topFit} />}
          {overlay}
        </div>
      </div>
    </RenderProvider>
  )
}

export function FitScreen({ data, hook, overlay }: { data: ScreenData; hook?: Hook; overlay?: ReactNode }) {
  const vp = useViewport()
  const root = data.tree
  const s = Math.min(vp.w / root.w, vp.h / root.h)
  return (
    <RenderProvider value={{ svgs: data.svgs, hook }}>
      <div className="stage-outer" style={{ background: rootBg(root) }}>
        <div
          className="stage"
          style={{ width: root.w, height: root.h, transform: `scale(${s})`, left: (vp.w - root.w * s) / 2, top: (vp.h - root.h * s) / 2 }}
        >
          <DNodeView node={root} root />
          {overlay}
        </div>
      </div>
    </RenderProvider>
  )
}
