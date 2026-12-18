import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { DNodeView, RenderProvider, rgba, type Hook } from './render'
import type { DNode, ScreenData } from './types'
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

export function AppScreen({ data, hook, overlay, scrollKey }: { data: ScreenData; hook?: Hook; overlay?: ReactNode; scrollKey?: string }) {
  const vp = useViewport()
  const root = data.tree
  // One scale for every app screen: the 1440x1024 design fits the window in both directions, so the
  // dashboard never scrolls. Spare width goes to the backgrounds: the sidebar stays on the left, the top bar
  // spans the window and the page content (with the top bar's controls) is centred in the space beside the sidebar.
  // Screens taller than 1024 scroll vertically at the same scale.
  const s = Math.min(vp.w / 1440, vp.h / 1024)
  const W = Math.max(1440, vp.w / s)
  const stageH = vp.h / s
  const dx = Math.round((W - 1440) / 2)
  const chromeNames = ['Menu Container', 'Top Bar']
  const content = root.k?.filter((c) => !chromeNames.includes(c.n)) ?? []
  const menu = root.k?.find((c) => c.n === 'Menu Container')
  const top = root.k?.find((c) => c.n === 'Top Bar')
  const menuFit = useMemo(() => (menu ? fitMenu(menu, Math.max(stageH, 640)) : null), [menu, stageH])
  const topFit = useMemo(
    () => (top ? { ...top, w: top.w + (W - 1440), k: top.k?.map((c) => ({ ...c, x: c.x + dx })) } : null),
    [top, W, dx],
  )
  return (
    <RenderProvider value={{ svgs: data.svgs, hook }}>
      <div className="stage-outer" style={{ background: rootBg(root) }}>
        <div className="stage" style={{ width: W, height: stageH, transform: `scale(${s})`, background: rootBg(root) }}>
          <div className="stage-scroll" key={scrollKey}>
            <div style={{ position: 'relative', width: W, height: root.h }}>
              <div style={{ position: 'absolute', left: dx, top: 0, width: 1440, height: root.h }}>
                {content.map((c) => <DNodeView key={c.i} node={c} />)}
              </div>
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
