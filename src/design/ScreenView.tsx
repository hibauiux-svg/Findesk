import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { DNodeView, RenderProvider, rgba, type Hook } from './render'
import type { DNode, ScreenData } from './types'
import { grow, shiftX, spread } from './reflow'
import { SCREENS } from './routes'
import './design.css'

/* Loads one exported screen (lazily) and shows it scaled to the window.
   App screens: the 1440px design at its own size (scaled down only in narrower windows); the sidebar and
   top bar stay fixed and the page scrolls. Onboarding screens: the frame at its own size, centred. */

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

/* ---- Pointing at a sidebar section opens its pages under it, as the design shows an open section ---- */
let hovered: string | null = null
const hoverListeners = new Set<() => void>()
export const menuHover = {
  get group() { return hovered },
  set(g: string | null) { if (g !== hovered) { hovered = g; hoverListeners.forEach((l) => l()) } },
}
const useMenuHover = () => useSyncExternalStore((l) => { hoverListeners.add(l); return () => hoverListeners.delete(l) }, () => hovered)
const sectionSlug = (group: string) => SCREENS.find((x) => x.group === group && x.sub)?.slug ?? ''
let preloaded = false
const preloadSections = () => {
  if (preloaded) return
  preloaded = true
  new Set(SCREENS.map((x) => x.group)).forEach((g) => { const slug = sectionSlug(g); if (slug) preloadScreen(slug) })
}

/** The sidebar with `group` opened, using that section's open sub-menu from the screen where it is open
    (its selected page shown as a normal one, since that page isn't the one on screen). */
function openSection(menu: DNode, group: string, from: DNode): DNode {
  const items = menu.k?.find((c) => c.n === 'Menu Items')
  const tItems = from.k?.find((c) => c.n === 'Menu Items')
  if (!items?.k || !tItems?.k) return menu
  const isItem = (c: DNode) => /Item$/.test(c.n) && c.k?.some((t) => t.tx && !t.hid && t.tx.c.trim() === group)
  const item = items.k.find(isItem)
  const tSorted = [...tItems.k].sort((a, b) => a.y - b.y)
  const tItem = tSorted.find(isItem)
  const sub = tItem && tSorted.find((c) => c.n === 'Submenu' && c.y > tItem.y && c.y - (tItem.y + tItem.h) < 8)
  if (!item || !tItem || !sub) return menu
  const already = items.k.some((c) => c.n === 'Submenu' && !c.hid && c.y > item.y && c.y - (item.y + item.h) < 8)
  if (already) return menu
  // the selected page takes the look of an unselected page at the same indent (not the section's heading)
  const filled = (c: DNode) => !!c.f?.some((f) => f.t === 'S' && f.a > 0)
  const textOf = (c?: DNode) => c?.k?.find((t) => t.tx)
  const selX = textOf(sub.k?.find(filled))?.x
  const plainText = textOf(sub.k?.find((c) => !filled(c) && textOf(c)?.x === selX)) ?? textOf(sub.k?.filter((c) => !filled(c)).pop())
  const subs = sub.k?.map((c) => {
    if (!filled(c) || !plainText) return c
    return { ...c, f: undefined, k: c.k?.map((t) => (t.tx ? { ...t, y: plainText.y, h: plainText.h, tx: { ...t.tx, seg: t.tx.seg.map((g) => ({ ...(plainText.tx!.seg[0] ?? g), s: g.s, e: g.e })) } } : t)) }
  })
  const D = sub.h + 4
  const arrows = tItem.k?.filter((c) => /keyboard_arrow/.test(c.n) && !c.hid) ?? []
  const k = items.k.flatMap((c) => {
    if (c === item) return [
      { ...c, k: [...(c.k ?? []).filter((x) => !/keyboard_arrow/.test(x.n)), ...arrows] },
      { ...sub, k: subs, y: c.y + c.h + 4, n: 'Submenu' },
    ]
    return [c.y > item.y ? { ...c, y: c.y + D } : c]
  })
  return { ...menu, k: menu.k?.map((c) => (c === items ? { ...items, h: items.h + D, k } : c)) }
}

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

const isOverlay = (c: DNode) => c.n === 'Scrim' || /^Drawer\b/.test(c.n)
/** Height the drawer's content needs (the design frame is as tall as the whole screen). */
const drawerH = (c: DNode) => Math.max(...(c.k ?? []).filter((k) => !k.hid).map((k) => k.y + k.h), 0) + (c.L?.p[2] ?? 24)

export function AppScreen({ data, hook, overlay, scrollKey }: { data: ScreenData; hook?: Hook; overlay?: ReactNode; scrollKey?: string }) {
  const vp = useViewport()
  const root = data.tree
  // Screens show at the design's own size (1:1), so text is as readable as in Figma. Only a window narrower
  // than the 1440px design scales down; wider windows widen the layout. Anything taller than the window scrolls.
  const s = Math.min(1, vp.w / 1440)
  const W = Math.max(1440, vp.w / s)
  const stageH = vp.h / s
  const rail = useSidebarCollapsed()
  const hover = useMenuHover()
  const tpl = useScreen(hover && !rail ? sectionSlug(hover) : '')
  const tplMenu = tpl?.tree.k?.find((c) => c.n === 'Menu Container')
  const menu = root.k?.find((c) => c.n === 'Menu Container')
  const top = root.k?.find((c) => c.n === 'Top Bar')
  const mw = menu?.w ?? 0
  const freed = rail && menu ? mw - RAIL : 0 // width handed to the page when the sidebar is a rail
  const dw = Math.round(W - 1440) + freed
  // Everything beside the sidebar is laid out again for the window's width (see reflow.ts).
  const content = useMemo(() => {
    const kids = root.k?.filter((c) => c !== menu && c !== top && !isOverlay(c)) ?? []
    return spread(kids.map((c) => shiftX(c, -mw)), 1440 - mw, dw).map((c) => shiftX(c, mw - freed))
  }, [root, menu, top, dw, mw, freed])
  // A drawer drawn in the design (a Scrim and a "Drawer …" frame) sits over everything, pinned to the window.
  const overlays = useMemo(() => root.k?.filter(isOverlay) ?? [], [root])
  const topFit = useMemo(() => (top ? shiftX(grow(top, dw), -freed) : null), [top, dw, freed])
  const menuFit = useMemo(() => {
    if (!menu) return null
    const m = rail ? railMenu(menu) : hover && tplMenu ? openSection(menu, hover, tplMenu) : menu
    return fitMenu(m, Math.max(stageH, 640))
  }, [menu, stageH, rail, hover, tplMenu])
  return (
    <RenderProvider value={{ svgs: hover && tpl ? { ...tpl.svgs, ...data.svgs } : data.svgs, hook }}>
      <div className="stage-outer" style={{ background: rootBg(root) }}>
        <div className="stage" style={{ width: W, height: stageH, transform: `scale(${s})`, background: rootBg(root) }}>
          <div className="stage-scroll" key={scrollKey}>
            <div style={{ position: 'relative', width: W, height: root.h }}>
              {content.map((c) => <DNodeView key={c.i} node={c} />)}
            </div>
          </div>
          {menuFit && (
            <div className="stage-menu" style={{ width: menuFit.w, height: stageH }} onMouseEnter={preloadSections}>
              <div style={{ position: 'relative', width: menuFit.w, height: menuFit.h }}><DNodeView node={menuFit} /></div>
            </div>
          )}
          {topFit && <DNodeView node={topFit} />}
          {overlays.map((c) => c.n === 'Scrim'
            ? <DNodeView key={c.i} node={{ ...c, x: 0, y: 0, w: W, h: stageH }} />
            : (
              <div key={c.i} className="stage-drawer" style={{ position: 'absolute', top: 0, left: W - c.w, width: c.w, height: stageH, overflowY: 'auto' }}>
                <div style={{ position: 'relative', width: c.w, height: Math.max(drawerH(c), stageH) }}><DNodeView node={{ ...c, x: 0, y: 0, h: Math.max(drawerH(c), stageH) }} /></div>
              </div>
            ))}
          {overlay}
        </div>
      </div>
    </RenderProvider>
  )
}

export function FitScreen({ data, hook, overlay }: { data: ScreenData; hook?: Hook; overlay?: ReactNode }) {
  const vp = useViewport()
  const root = data.tree
  // Design size (1:1) like the app screens; narrower windows scale down, shorter ones scroll.
  const s = Math.min(1, vp.w / root.w)
  const h = root.h * s
  return (
    <RenderProvider value={{ svgs: data.svgs, hook }}>
      <div className="stage-outer" style={{ background: rootBg(root), overflowY: h > vp.h ? 'auto' : 'hidden' }}>
        <div style={{ height: Math.max(h, vp.h) }} />
        <div
          className="stage"
          style={{ width: root.w, height: root.h, transform: `scale(${s})`, left: (vp.w - root.w * s) / 2, top: Math.max(0, (vp.h - h) / 2) }}
        >
          <DNodeView node={root} root />
          {overlay}
        </div>
      </div>
    </RenderProvider>
  )
}
