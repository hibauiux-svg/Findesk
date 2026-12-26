import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { annotate, reskin, type Annotation, type Role } from './annotate'
import { textStyleOf, type Hook, type Override } from './render'
import { AppScreen, FitScreen, menuHover, sidebar } from './ScreenView'
import { optionsFor } from './options'
import { COUNT, CUSTOM_RANGES, isPeriodTabs, mapSegments, notFuture, scaleText, selectPeriod, switchPeriod, tabPeriod, type Period } from './period'
import { DetailSheet, FormSheet, NoteSheet, formFor, rowPairs } from './sheets'
import { swapText } from './textswap'
import { SCREENS, appPath, routeForLabel, searchScreens, slugForNav } from './routes'
import type { DNode, ScreenData } from './types'

/* Makes an exported design screen interactive. Generic controls (inputs, selects, toggles, checkboxes,
   tabs, buttons, sidebar) work everywhere; a screen can add its own behaviour on top. */

export interface Action { role: Role; node: DNode; label: string; el: HTMLElement }
export interface PopItem { label: string; hint?: string; selected?: boolean; danger?: boolean; onPick: () => void }

export interface UI {
  ann: Annotation
  value: (id: string) => string
  setValue: (id: string, v: string) => void
  text: (id: string) => string
  /** True once the person has typed in this field or picked a value for it. */
  touched: (id: string) => boolean
  isOn: (id: string) => boolean
  tab: (groupId: string) => number
  toast: (msg: string) => void
  nav: (path: string) => void
  menu: (el: HTMLElement, node: DNode, items: PopItem[], opts?: { width?: number; align?: 'left' | 'right' }) => void
  popover: (el: HTMLElement, node: DNode, content: ReactNode, opts?: { width?: number; align?: 'left' | 'right'; owner?: string }) => void
  /** The layer whose popover is open (e.g. an expanded row). */
  popOwner: () => string | undefined
  close: () => void
  focus: (textId: string) => void
  findText: (match: string | RegExp) => DNode | undefined
  /** Opens a panel (detail, form) over the screen; null closes it. */
  sheet: (content: ReactNode | null) => void
  /** Removes a layer (e.g. a row) from the screen. */
  hide: (id: string) => void
}

export interface Behavior {
  patch?: (n: DNode, ui: UI) => Override | undefined
  onAction?: (a: Action, ui: UI) => boolean | void
  onEnter?: (textId: string, value: string, ui: UI) => boolean | void
  onInput?: (textId: string, value: string, el: HTMLInputElement | HTMLTextAreaElement, ui: UI) => void
  overlay?: (ui: UI) => ReactNode
  /** Treat this input's sample text as a hint rather than a filled-in value. */
  placeholder?: (n: DNode) => boolean
  /** Files picked with an Upload button; return true when handled. */
  onFiles?: (files: File[], ui: UI) => boolean | void
}

const solidFill = (c: string): DNode['f'] => [{ t: 'S', a: 1, c }]

interface Pop { x: number; y: number; s: number; width: number; items?: PopItem[]; content?: ReactNode; owner?: string }
interface Fly { x: number; y: number; s: number; group: string; items: { slug: string; title: string }[] }

/** Big rounded panels with a fill (the cards on every screen) get a hover lift. */
function findCards(root: DNode, ann: Annotation): Set<string> {
  const out = new Set<string>()
  const visit = (n: DNode, inCard: boolean) => {
    if (n.hid || n.n === 'Menu Container' || n.n === 'Top Bar') return
    const rd = Array.isArray(n.rd) ? Math.max(...n.rd) : n.rd ?? 0
    const card = !inCard && n.t === 'FRAME' && rd >= 12 && !!n.f?.some((f) => f.t === 'S' && f.a > 0)
      && n.w >= 200 && n.w <= 1000 && n.h >= 96 && n.h <= 760 && !ann.roles.get(n.i)
    if (card) out.add(n.i)
    for (const c of n.k ?? []) visit(c, inCard || card)
  }
  visit(root, false)
  return out
}

export function InteractiveScreen({ data, kind, behavior, title, scrollKey }: {
  data: ScreenData; kind: 'app' | 'fit'; behavior?: Behavior; title?: string; scrollKey?: string
}) {
  const navigate = useNavigate()
  const ann = useMemo(() => annotate(data.tree), [data])
  const [vals, setVals] = useState<Record<string, string>>({})
  const [flags, setFlags] = useState<Record<string, boolean>>({})
  const [tabs, setTabs] = useState<Record<string, number>>({})
  const [pop, setPop] = useState<Pop | null>(null)
  const [sheet, setSheet] = useState<ReactNode | null>(null)
  const [fly, setFly] = useState<Fly | null>(null)
  useEffect(() => { menuHover.set(null) }, [data])
  const flyTimer = useRef<number>()
  const cards = useMemo(() => findCards(data.tree, ann), [data, ann])
  const [toastMsg, setToastMsg] = useState<{ msg: string; key: number } | null>(null)
  const toastTimer = useRef<number>()
  const inputs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({})
  const fileInput = useRef<HTMLInputElement>(null)

  const role = (id: string) => ann.roles.get(id)
  const ui: UI = {
    ann,
    value: (id) => {
      if (id in vals) return vals[id]
      const r = role(id)
      const n = ann.byId.get(id)
      if (r?.kind === 'input' && (r.placeholder || behavior?.placeholder?.(n!))) return ''
      return n?.tx?.c ?? ''
    },
    setValue: (id, v) => setVals((s) => ({ ...s, [id]: v })),
    text: (id) => vals[id] ?? ann.byId.get(id)?.tx?.c ?? '',
    touched: (id) => id in vals,
    isOn: (id) => {
      if (id in flags) return flags[id]
      const r = role(id)
      return r?.kind === 'toggle' || r?.kind === 'check' ? r.on : false
    },
    tab: (g) => tabs[g] ?? (role(g) as Extract<Role, { kind: 'tabs' }> | undefined)?.selected ?? 0,
    toast: (msg) => {
      window.clearTimeout(toastTimer.current)
      setToastMsg({ msg: swapText(msg), key: Date.now() })
      toastTimer.current = window.setTimeout(() => setToastMsg(null), 2600)
    },
    nav: (p) => navigate(p),
    menu: (el, node, items, opts) => setPop(place(el, node, opts, { items })),
    popover: (el, node, content, opts) => setPop({ ...place(el, node, opts, { content }), owner: opts?.owner }),
    popOwner: () => pop?.owner,
    close: () => setPop(null),
    focus: (id) => inputs.current[id]?.focus(),
    sheet: (c) => setSheet(c),
    hide: (id) => setFlags((f) => ({ ...f, [`rm:${id}`]: true })),
    findText: (m) => {
      const hit = (n: DNode) => !!n.tx && (typeof m === 'string' ? n.tx.c.trim() === m : m.test(n.tx.c))
      let any: DNode | undefined
      for (const n of ann.byId.values()) {
        if (!hit(n)) continue
        const k = ann.roles.get(n.i)?.kind
        if (k === 'input' || k === 'select') return n // controls win over labels with the same text
        any ??= n
      }
      return any
    },
  }
  const uiRef = useRef(ui)
  uiRef.current = ui

  const act = useCallback((a: Action) => {
    const u = uiRef.current
    u.close()
    if (behavior?.onAction?.(a, u)) return
    defaultAction(a, u, { title, pickFile: () => fileInput.current?.click(), ann })
  }, [behavior, title, ann])

  // Rows taken off the screen: removed ones, and those a filter tab (All / Draft / Paid …) leaves out.
  const [gone, lists, swaps, tabText] = useMemo(() => {
    const out = new Set<string>(Object.keys(flags).filter((k) => k.startsWith('rm:') && flags[k]).map((k) => k.slice(3)))
    const list = new Set<string>()
    const sw: [string, string][] = []
    const inTabs = new Set<string>()
    for (const [g, sel] of Object.entries(tabs)) {
      const f = filteredOut(g, sel, ann, cards); f.out.forEach((id) => out.add(id)); f.list.forEach((id) => list.add(id))
      // Headings that name the tab the design had chosen (e.g. "Bank balance · HDFC ••4521") name the new one.
      const r = ann.roles.get(g)
      if (r?.kind !== 'tabs' || !f.list.length) continue
      const labels = tabLabels(r, ann).map((l) => l.replace(COUNT, '').trim())
      const was = labels[r.selected]; const now = labels[sel]
      if (sel !== r.selected && !/^all\b/i.test(was) && !/^all\b/i.test(now)) sw.push([was, now])
      const mark = (n: DNode) => { inTabs.add(n.i); n.k?.forEach(mark) }
      mark(ann.byId.get(g)!)
    }
    // Filter dropdowns (Everyone → Rahul, All types → Sales, All banks → HDFC …) narrow the list under them.
    for (const [id, v] of Object.entries(vals)) {
      const f = selectFilteredOut(id, v, ann, cards)
      f.out.forEach((x) => out.add(x)); f.list.forEach((x) => list.add(x))
    }
    orphanHeadings(list, out, ann).forEach((x) => out.add(x))
    return [out, list, sw, inTabs] as const
  }, [flags, tabs, vals, ann, cards])

  // Period controls (This week / This month / Custom, month, FY, quarter, date range): rescale and re-date the content.
  const [period, ranges] = useMemo(() => {
    const ps: Period[] = []
    const rng = new Map<string, string>()
    for (const [g, r] of ann.roles) {
      if (r.kind !== 'tabs') continue
      const labels = tabLabels(r, ann)
      const sel = tabs[g] ?? r.selected
      if (sel === r.selected) continue
      if (!isPeriodTabs(labels)) {
        // a row of account cards (HDFC ••4521, ICICI ••8830 …): what is shown under it follows the chosen one
        const items = r.items.map((i) => ann.byId.get(i)!)
        if (isSwitcher(r, ann)) {
          const t = (c: DNode) => textsOf(c).map((x) => x.tx!.c.trim())
          ps.push(switchPeriod(t(items[r.selected]), t(items[sel])))
        }
        continue
      }
      const p = tabPeriod(labels, r.selected, sel, vals[`custom:${g}`])
      ps.push(p)
      // the date range printed beside the tabs
      const sibs = ann.parent.get(g)?.k ?? []
      if (p.range) sibs.forEach((c) => { if (c.tx && DATE_RANGE.test(c.tx.c.trim())) rng.set(c.i, p.range!) })
    }
    for (const [id, v] of Object.entries(vals)) {
      if (ann.roles.get(id)?.kind !== 'select') continue
      const p = selectPeriod(ann.byId.get(id)!.tx!.c.trim(), v)
      if (p) ps.push(p)
    }
    if (!ps.length) return [undefined, rng] as const
    const factor = ps.reduce((a, p) => a * p.factor, 1)
    const swaps = ps.flatMap((p) => p.swaps)
    return [{ factor, swaps }, rng] as const
  }, [tabs, vals, ann])
  const frozen = useMemo(() => {
    // Texts a period change leaves alone: the top bar, the sidebar and the controls themselves.
    const out = new Set<string>()
    const mark = (n: DNode) => { out.add(n.i); n.k?.forEach(mark) }
    for (const n of ann.byId.values()) {
      const k = ann.roles.get(n.i)?.kind
      const r = ann.roles.get(n.i)
      const control = r?.kind === 'tabs' && (isPeriodTabs(tabLabels(r, ann)) || isSwitcher(r, ann))
      if (n.n === 'Top Bar' || n.n === 'Menu Container' || control || k === 'selectFrame' || k === 'input' || k === 'select') mark(n)
    }
    return out
  }, [ann])
  const retext = (n: DNode): DNode['tx'] | undefined => {
    if (!n.tx || frozen.has(n.i)) return undefined
    const r = ranges.get(n.i)
    if (r) return { ...n.tx, c: r, seg: n.tx.seg.slice(0, 1).map((s) => ({ ...s, s: 0, e: r.length })) }
    if (!period) return undefined
    const f = period.factor
    // a bare count beside its label ("Approved  126")
    if (/^\d{1,5}$/.test(n.tx.c.trim()) && f !== 1) {
      const p = ann.parent.get(n.i)
      const tx = p?.k?.filter((c) => c.tx && !c.hid) ?? []
      if (p && p.w >= 150 && tx.length === 2 && tx[1] === n && tx[0].tx!.c.trim().length > 3) {
        const v = Math.max(+n.tx.c > 0 ? 1 : 0, Math.round(+n.tx.c * f))
        return mapSegments(n.tx, () => String(v))
      }
    }
    return mapSegments(n.tx, (s) => scaleText(period.swaps.reduce((a, fn) => fn(a), s), f))
  }

  const hook: Hook = (n) => {
    if (gone.has(n.i)) return { patch: { hid: 1 } }
    const restack = fillGrid(n, gone, lists) ?? (n.k?.some((c) => gone.has(c.i)) ? closeGaps(n, gone, lists) : undefined)
    let o = hookFor(n)
    const sw = n.tx && n.tx.seg.length === 1 && !tabText.has(n.i) ? swaps.find(([was]) => n.tx!.c.includes(was)) : undefined
    if (sw) { const c = n.tx!.c.split(sw[0]).join(sw[1]); o = { ...o, patch: { ...o?.patch, tx: { ...n.tx!, c, seg: [{ ...n.tx!.seg[0], s: 0, e: c.length }] } } } }
    else if (n.tx && !o?.patch?.tx) { const tx = retext(n); if (tx) o = { ...o, patch: { ...o?.patch, tx } } }
    if (!restack) {
      const k = n.L?.m === 'H' && (period || ranges.size) ? makeRoom(n) : undefined
      return k ? { ...o, patch: { ...o?.patch, k } } : o
    }
    return { ...o, patch: { ...o?.patch, k: restack.k }, extra: <>{o?.extra}{restack.empty}</> }
  }
  /** In a row, a number that got longer pushes what follows it along (or grows leftwards at the row's end). */
  const makeRoom = (n: DNode): DNode[] | undefined => {
    const kids = [...(n.k ?? [])].sort((a, b) => a.x - b.x)
    let shift = 0; let changed = false
    const out = new Map<string, DNode>()
    const padR = n.L?.p?.[1] ?? 0
    for (const c of kids) {
      let d = c
      if (shift) d = c.w > 120 && !c.tx && c === kids[kids.length - 1] ? { ...c, x: c.x + shift, w: Math.max(20, c.w - shift) } : { ...c, x: c.x + shift }
      if (c.tx && c.tx.ar === 'WIDTH_AND_HEIGHT' && !c.hid) {
        const t = retext(c)
        const grow = t ? (t.c.length - c.tx.c.length) * (c.tx.seg[0]?.z ?? 13) * 0.6 : 0
        if (grow) {
          if (c.x + c.w >= n.w - padR - 2) d = { ...d, x: d.x - grow, w: c.w + grow }
          else { d = { ...d, w: c.w + grow }; shift += grow }
        }
      }
      if (d !== c) { out.set(c.i, d); changed = true }
    }
    return changed ? (n.k ?? []).map((c) => out.get(c.i) ?? c) : undefined
  }
  const hookFor = (n: DNode): Override | undefined => {
    // Pages of a section opened by pointing come from another screen's layers: they work like the sidebar's own.
    const r = role(n.i) ?? (n.n.startsWith('Sub · ') ? { kind: 'nav' as const, label: textsIn(n), sub: true } : undefined)
    const base = r ? generic(n, r) : cards.has(n.i) ? { className: 'd-card' } : undefined
    const extra = behavior?.patch?.(n, uiRef.current)
    if (!extra) return base
    if (!base) return extra
    return { ...base, ...extra, patch: { ...base.patch, ...extra.patch }, props: { ...base.props, ...extra.props }, style: { ...base.style, ...extra.style } }
  }

  function generic(n: DNode, r: Role): Override | undefined {
    const click = (label: string) => ({
      onClick: (e: React.MouseEvent<HTMLElement>) => { e.stopPropagation(); act({ role: r, node: n, label, el: e.currentTarget }) },
    })
    switch (r.kind) {
      case 'nav': {
        const subs = r.sub ? [] : SCREENS.filter((x) => x.group === r.label && x.sub && !x.hidden)
        const here = SCREENS.find((x) => window.location.pathname === appPath(x.slug))
        // Pointing at a section opens its pages under it (in the icon rail, beside it), unless it is already open.
        const flyout = subs.length > 0 && sidebar.collapsed
        const inline = subs.length > 0 && !sidebar.collapsed && here?.group !== r.label
        // Sections in the full sidebar open only when clicked, not when pointed at.
        const hover = flyout ? {
          onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
            const el = e.currentTarget
            window.clearTimeout(flyTimer.current)
            flyTimer.current = window.setTimeout(() => setFly(placeFly(el, r.label, subs)), 60)
          },
          onMouseLeave: () => { window.clearTimeout(flyTimer.current); flyTimer.current = window.setTimeout(() => setFly(null), 180) },
        } : {}
        // A section only opens its pages; the screen changes when a page is chosen.
        const open = subs.length > 0 ? {
          onClick: (e: React.MouseEvent<HTMLElement>) => {
            e.stopPropagation()
            window.clearTimeout(flyTimer.current)
            if (flyout) setFly(placeFly(e.currentTarget, r.label, subs))
            else if (inline) menuHover.set(menuHover.group === r.label ? null : r.label)
          },
          onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click() } },
        } : click(r.label)
        // Sidebar labels are visible, so a tooltip only covers the list; the icon rail keeps one for pages.
        const tip = sidebar.collapsed && !subs.length ? r.label : undefined
        return { className: 'd-nav', props: { ...open, ...hover, title: tip, 'aria-label': r.label, 'aria-haspopup': subs.length ? 'true' : undefined, 'aria-expanded': subs.length ? (here?.group === r.label || menuHover.group === r.label) : undefined, role: subs.length ? 'button' : 'link', tabIndex: 0 } }
      }
      case 'button':
        return { className: r.dark ? 'd-btn d-dark' : 'd-btn', props: { ...click(r.label), role: 'button', tabIndex: 0 } }
      case 'link':
        return { className: 'd-link', props: click(r.label) }
      case 'icon':
        return { className: 'd-icon', props: click(r.name) }
      case 'row':
        return { className: 'd-row d-click', props: { ...click(r.label), role: 'button', tabIndex: 0 } }
      case 'tab': {
        const label = textsIn(n)
        const group = role(r.group)
        const periodCustom = /^custom$/i.test(label) && group?.kind === 'tabs' && isPeriodTabs(tabLabels(group, ann))
        return { className: 'd-tab', props: { onClick: (e: React.MouseEvent<HTMLElement>) => {
          e.stopPropagation()
          if (periodCustom) {
            const cur = vals[`custom:${r.group}`]
            return ui.menu(e.currentTarget, n, CUSTOM_RANGES.map((c) => ({
              label: c.label, hint: c.range, selected: ui.tab(r.group) === r.index && (cur ?? CUSTOM_RANGES[2].label) === c.label,
              onPick: () => { setVals((s) => ({ ...s, [`custom:${r.group}`]: c.label })); setTabs((s) => ({ ...s, [r.group]: r.index })); ui.close() },
            })), { width: 260 })
          }
          setTabs((s) => ({ ...s, [r.group]: r.index })); act({ role: r, node: n, label, el: e.currentTarget })
        } } }
      }
      case 'tabs': {
        const sel = ui.tab(n.i)
        if (sel === r.selected) return undefined
        const kids = n.k!.map((c) => {
          const i = r.items.indexOf(c.i)
          if (i < 0) return c
          const onTpl = ann.byId.get(r.items[r.selected])!
          const offTpl = ann.byId.get(r.items[r.selected === 0 ? 1 : 0])!
          if (i === sel) return reskin(c, onTpl)
          if (i === r.selected) return reskin(c, offTpl)
          return c
        })
        return { patch: { k: kids } }
      }
      case 'toggle': {
        const on = ui.isOn(n.i)
        const k = n.k!.map((c) => (c.i === r.knob ? { ...c, x: on ? r.onX : r.offX } : c))
        const orig = n.f?.[0]?.c ?? '#1e4634'
        const onC = r.on ? orig : '#1e4634'
        const offC = r.on ? '#f1ece1' : orig
        return {
          className: 'd-toggle',
          patch: { k, f: solidFill(on ? onC : offC) },
          props: { role: 'switch', 'aria-checked': on, onClick: (e: React.MouseEvent<HTMLElement>) => { e.stopPropagation(); setFlags((s) => ({ ...s, [n.i]: !on })); act({ role: { ...r, on: !on }, node: n, label: '', el: e.currentTarget }) } },
        }
      }
      case 'check': {
        const on = ui.isOn(n.i)
        const props = { role: 'checkbox', 'aria-checked': on, onClick: (e: React.MouseEvent<HTMLElement>) => { e.stopPropagation(); setFlags((s) => ({ ...s, [n.i]: !on })); act({ role: { ...r, on: !on }, node: n, label: '', el: e.currentTarget }) } }
        if (on === r.on) return { className: 'd-check', props }
        if (on) return {
          className: 'd-check', props,
          patch: { f: solidFill('#1e4634'), s: undefined, sw: undefined },
          extra: <svg viewBox="0 0 16 16" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}><path d="M4 8.2l2.6 2.6L12 5.4" fill="none" stroke="#fffdf8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>,
        }
        return { className: 'd-check', props, patch: { f: solidFill('#fffdf8'), s: [{ t: 'S', a: 1, c: '#c4ccc8' }], sw: 1, k: [] } }
      }
      case 'selectFrame':
        return {
          className: 'd-field d-click',
          props: {
            role: 'combobox', tabIndex: 0,
            onClick: (e: React.MouseEvent<HTMLElement>) => {
              e.stopPropagation()
              const el = e.currentTarget
              const cur = ui.text(r.textId)
              const a: Action = { role: r, node: n, label: cur, el }
              if (behavior?.onAction?.(a, uiRef.current)) return
              const opts = optionsFor(cur, fieldLabel(ann, n)).filter((o) => o === cur || notFuture(o))
              ui.menu(el, n, opts.map((o) => ({ label: o, selected: o === cur, onPick: () => { ui.setValue(r.textId, o); ui.close() } })), { width: Math.max(n.w, 200) })
            },
          },
        }
      case 'select': {
        const cur = vals[n.i]
        if (cur == null) return undefined
        const changedFromPlaceholder = /^select /i.test(n.tx!.c)
        return {
          patch: {
            w: r.width,
            tx: { ...n.tx!, c: cur, ar: 'HEIGHT', tr: 1, ml: 1, seg: n.tx!.seg.slice(0, 1).map((s) => ({ ...s, s: 0, e: cur.length, fl: changedFromPlaceholder ? [{ t: 'S', a: 1, c: '#1d2b24' }] : s.fl })) },
          },
        }
      }
      case 'input':
        return {
          replace: (box, pn) => <LiveInput key={n.i} n={pn} r={behavior?.placeholder?.(n) ? { ...r, placeholder: true } : r} box={box} ui={uiRef.current} vals={vals} setVals={setVals} reg={(el) => { inputs.current[n.i] = el }}
            onEnter={(v) => { const u = uiRef.current; if (behavior?.onEnter?.(n.i, v, u)) return; defaultEnter(n, v, u) }}
            onInput={(v, el) => behavior?.onInput?.(n.i, v, el, uiRef.current)}
            password={r.password && !flags[`show:${n.i}`]} />,
        }
      case 'passwordShow': {
        const shown = !!flags[`show:${r.input}`]
        return {
          className: 'd-link',
          patch: shown ? { tx: { ...n.tx!, c: 'Hide', seg: n.tx!.seg.map((s) => ({ ...s, e: 4 })) } } : undefined,
          props: { onClick: (e: React.MouseEvent<HTMLElement>) => { e.stopPropagation(); setFlags((s) => ({ ...s, [`show:${r.input}`]: !shown })); setTimeout(() => uiRef.current.focus(r.input)) } },
        }
      }
    }
  }

  const overlay = (
    <>
      <input ref={fileInput} type="file" hidden multiple onChange={(e) => {
        const files = [...(e.target.files ?? [])]
        if (files.length && !behavior?.onFiles?.(files, ui)) ui.toast(files.length === 1 ? `“${files[0].name}” uploaded` : `${files.length} files uploaded`)
        e.target.value = ''
      }} />
      {behavior?.overlay?.(ui)}
    </>
  )

  const screen = kind === 'app'
    ? <AppScreen data={data} hook={hook} overlay={null} scrollKey={scrollKey} />
    : <FitScreen data={data} hook={hook} overlay={null} />

  return (
    <>
      {screen}
      {overlay}
      {pop && createPortal(
        <>
          <div className="d-pop-scrim" onMouseDown={() => setPop(null)} onWheel={() => setPop(null)} />
          <div className="d-pop" style={{ left: pop.x, top: pop.y, width: pop.width, transform: `scale(${pop.s})` }} onMouseDown={(e) => e.stopPropagation()}>
            {pop.items ? pop.items.map((it, i) => (
              <button key={i} className={`d-pop-item${it.selected ? ' sel' : ''}${it.danger ? ' danger' : ''}`} onClick={it.onPick}>
                <span>{it.label}{it.hint && <small>{it.hint}</small>}</span>
                {it.selected && <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.2l3 3L12.5 5" fill="none" stroke="#1e4634" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
              </button>
            )) : pop.content}
          </div>
        </>,
        document.body,
      )}
      {fly && createPortal(
        <div className="d-fly" role="menu" aria-label={fly.group} style={{ left: fly.x, top: fly.y, transform: `scale(${fly.s})` }}
          onMouseEnter={() => window.clearTimeout(flyTimer.current)}
          onMouseLeave={() => { flyTimer.current = window.setTimeout(() => setFly(null), 180) }}>
          <div className="d-fly-head">{fly.group}</div>
          {fly.items.map((it) => {
            const on = window.location.pathname === appPath(it.slug)
            return (
              <button key={it.slug} role="menuitem" className={`d-pop-item${on ? ' sel' : ''}`} onClick={() => { setFly(null); navigate(appPath(it.slug)) }}>
                <span>{it.title}</span>
                {on && <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.2l3 3L12.5 5" fill="none" stroke="#1e4634" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
              </button>
            )
          })}
        </div>,
        document.body,
      )}
      {sheet}
      {toastMsg && createPortal(<div key={toastMsg.key} className="d-toast" role="status">{toastMsg.msg}</div>, document.body)}
    </>
  )
}

/* ---- Filter tabs ---- */
const DATE_RANGE = /^\d{1,2}( \w{3})? [–-] \d{1,2} \w{3} \d{4}$/
const tabLabels = (r: Extract<Role, { kind: 'tabs' }>, ann: Annotation) => r.items.map((i) => textsIn(ann.byId.get(i)!))
/** A row of account cards (HDFC ••4521, ICICI ••8830 …) that picks what the screen shows. */
function isSwitcher(r: Extract<Role, { kind: 'tabs' }>, ann: Annotation) {
  const labels = tabLabels(r, ann)
  const items = r.items.map((i) => ann.byId.get(i)!)
  return !isFilter(labels) && items.every((c) => c.w >= 150 && textsOf(c).length >= 3) && labels.every((l) => /••/.test(l))
}
/** A tab group filters the rows under it when it has an "All" tab or shows a count on its tabs. */
const isFilter = (labels: string[]) => !isPeriodTabs(labels) && labels.every((l) => l.length <= 36) && (labels.some((l) => /^all\b/i.test(l)) || labels.filter((l) => COUNT.test(l)).length >= 2)

const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const single = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)

function absPos(n: DNode, ann: Annotation): { x: number; y: number } {
  let p = ann.parent.get(n.i)
  while (p && p.t === 'GROUP') p = ann.parent.get(p.i)
  if (!p) return { x: n.x, y: n.y }
  const o = absPos(p, ann)
  return { x: o.x + n.x, y: o.y + n.y }
}

/** Items (rows, or cards in a card list) the chosen tab leaves out: those in the column under the tabs that
    don't mention the tab's word. Also returns every item of that list. */
function filteredOut(groupId: string, sel: number, ann: Annotation, cards: Set<string>): { out: string[]; list: string[] } {
  const none = { out: [], list: [] }
  const r = ann.roles.get(groupId)
  if (r?.kind !== 'tabs') return none
  const labels = tabLabels(r, ann)
  if (!isFilter(labels)) return none
  const label = labels[sel] ?? ''
  if (/^all\b/i.test(label) || /^this year$/i.test(label)) return none
  const rows = listUnder(groupId, ann, cards)
  if (!rows.length) return none
  const kw = label.replace(COUNT, '').trim()
  const words = kw.toLowerCase().split(/\s+/).map((w) => esc(single(w)))
  const not = '(?<!not |un|part )\\b'
  const text = (id: string) => textsIn(ann.byId.get(id)!)
  let keep = rows.filter((id) => new RegExp(not + words.join('[\\s\\S]{0,24}'), 'i').test(text(id)))
  if (!keep.length) keep = rows.filter((id) => new RegExp(not + words[0], 'i').test(text(id)))
  if (!keep.length) {
    // The design doesn't spell this out on the rows: keep a share of rows that matches the tab's count.
    const counts = labels.map((l) => Number(l.match(COUNT)?.[0] ?? 0))
    const all = Number(labels.find((l) => /^all\b/i.test(l))?.match(COUNT)?.[0] ?? 0) || counts.reduce((a, b) => a + b, 0) || rows.length
    const n = Number(label.match(COUNT)?.[0] ?? 0)
    const want = Math.max(1, Math.round((rows.length * n) / all))
    const picks = new Set(Array.from({ length: want }, (_, j) => Math.floor((j * rows.length) / want))) // spread evenly
    keep = n ? rows.filter((_, i) => picks.has(i)) : []
  }
  return { out: rows.filter((id) => !keep.includes(id)), list: rows }
}

const isInside = (ann: Annotation, id: string, outer: string) => { for (let p = ann.parent.get(id); p; p = ann.parent.get(p.i)) if (p.i === outer) return true; return false }

/** The list (rows, or cards in a card list) under a control. `left` is where the control's bar starts. */
function listUnder(groupId: string, ann: Annotation, cards: Set<string>, left?: number): string[] {
  const g0 = absPos(ann.byId.get(groupId)!, ann)
  const g = { x: left ?? g0.x, y: g0.y }
  const inside = (id: string, outer: string) => isInside(ann, id, outer)
  // The list: rows (or cards) below the tabs in the nearest frame around the tabs that has any. When some
  // start at the tabs' left edge, only those (side panels are left alone).
  const all = [...ann.byId.keys()].filter((id) => (ann.roles.get(id)?.kind === 'row' || cards.has(id)) && !inside(groupId, id) && absPos(ann.byId.get(id)!, ann).y > g.y)
  // A list right under the tabs in the same frame (entries with a title and a detail line) comes first.
  const tabsNode = ann.byId.get(groupId)!
  let items: string[] = (ann.parent.get(groupId)?.k ?? [])
    .filter((c) => c !== tabsNode && !c.hid && c.k && c.y > tabsNode.y && textsOf(c).length >= 2 && c.w >= tabsNode.w * 0.8)
    .map((c) => c.i)
  if (items.length < 2) items = []
  for (let p = ann.parent.get(groupId); p && !items.length; p = ann.parent.get(p.i)) items = all.filter((id) => inside(id, p!.i))
  items = items.filter((id) => !items.some((o) => o !== id && inside(o, id))) // not the frame holding the list
  const aligned = items.filter((id) => { const x = absPos(ann.byId.get(id)!, ann).x; return x >= g.x - 12 && x <= g.x + 64 })
  if (aligned.length) {
    // everything in the frame that holds those (a whole grid of cards, not just its first column)
    const chain = (id: string) => { const out: string[] = []; for (let p = ann.parent.get(id); p; p = ann.parent.get(p.i)) out.push(p.i); return out }
    const common = aligned.slice(1).reduce((c, id) => { const ch = chain(id); return c.filter((x) => ch.includes(x)) }, chain(aligned[0]))[0]
    if (common) items = items.filter((id) => inside(id, common))
  }
  const rowsOnly = items.filter((id) => ann.roles.get(id)?.kind === 'row')
  return rowsOnly.length >= 2 ? rowsOnly : items
}

const FILTER_ALL = /^(all\b|everyone$|anyone$|prepared by: anyone$|show: all\b)/i
const PERSON = /^(priya|alvi|rahul|anu|meera|joel)\b/i

/** Items a filter dropdown leaves out once something other than "All / Everyone" is picked in it. */
function selectFilteredOut(textId: string, value: string, ann: Annotation, cards: Set<string>): { out: string[]; list: string[] } {
  const none = { out: [], list: [] }
  const r = ann.roles.get(textId)
  const n = ann.byId.get(textId)
  if (r?.kind !== 'select' || !n?.tx || !FILTER_ALL.test(n.tx.c.trim()) || FILTER_ALL.test(value.trim()) || value === n.tx.c) return none
  const bar = ann.parent.get(r.frame)
  const rows = listUnder(r.frame, ann, cards, bar && bar.w > 600 ? absPos(bar, ann).x : undefined)
  if (!rows.length) return none
  const text = (id: string) => textsIn(ann.byId.get(id)!)
  const v = value.replace(/^(prepared by|show):\s*/i, '').trim()
  let keep: string[]
  const lakh = /above ₹\s?([\d.]+) lakh/i.exec(v)
  if (lakh) {
    const most = (s: string) => Math.max(0, ...[...s.matchAll(/₹\s?([\d,]+)/g)].map((m) => +m[1].replace(/,/g, '')))
    keep = rows.filter((id) => most(text(id)) >= +lakh[1] * 1e5)
  } else if (PERSON.test(v)) {
    const re = new RegExp(`\\b${v.split(/[\s·]/)[0]}\\b`, 'i')
    // a card or row that is about this person names them first
    const head = rows.filter((id) => textsOf(ann.byId.get(id)!).slice(0, 2).some((t) => re.test(t.tx!.c)))
    keep = head.length ? head : rows.filter((id) => re.test(text(id)))
  } else {
    const kw = v.split(/\s*(?:·|••)\s*/)[0].replace(/ only$/i, '')
    const words = kw.toLowerCase().split(/\s+/).map((w) => esc(single(w)))
    keep = rows.filter((id) => new RegExp('(?<!not |un)\\b' + words.join('[\\s\\S]{0,24}'), 'i').test(text(id)))
    if (!keep.length && words.length > 1) keep = rows.filter((id) => new RegExp('(?<!not |un)\\b' + words[0], 'i').test(text(id)))
  }
  return { out: rows.filter((id) => !keep.includes(id)), list: rows }
}

/** Small headings in a list ("TODAY · 16 DEC") whose entries have all been filtered out. */
function orphanHeadings(list: Set<string>, gone: Set<string>, ann: Annotation): string[] {
  const out: string[] = []
  const parents = new Set([...list].map((id) => ann.parent.get(id)).filter(Boolean) as DNode[])
  for (const p of parents) {
    const kids = [...(p.k ?? [])].filter((c) => !c.hid).sort((a, b) => a.y - b.y)
    let head: DNode | undefined; let seen = 0; let left = 0
    const close = () => { if (head && seen && !left) out.push(head.i) }
    for (const c of kids) {
      if (!list.has(c.i) && c.h <= 36 && textsOf(c).length === 1 && !ann.roles.get(c.i)) { close(); head = c; seen = 0; left = 0; continue }
      if (!list.has(c.i)) { close(); head = undefined; continue }
      seen++; if (!gone.has(c.i)) left++
    }
    close()
  }
  return out
}

/** A grid of cards made of rows (a column of rows of cards): the cards left are laid into the slots in order. */
function fillGrid(n: DNode, gone: Set<string>, list: Set<string>): { k: DNode[]; empty?: ReactNode } | undefined {
  const kids = [...(n.k ?? [])].sort((a, b) => a.y - b.y)
  const isRow = (r: DNode) => r.L?.m === 'H' && !!r.k?.length && r.k.every((c) => list.has(c.i))
  const rows = kids.filter(isRow)
  if (n.L?.m !== 'V' || rows.length < 2) return undefined
  if (!rows.some((r) => r.k!.some((c) => gone.has(c.i)))) return undefined
  const cards = rows.flatMap((r) => [...r.k!].sort((a, b) => a.x - b.x)).filter((c) => !gone.has(c.i))
  const step = rows[1].y - rows[0].y
  const k: DNode[] = []
  let at = 0; let j = 0; let shift = 0
  for (const r of kids) {
    if (!isRow(r)) { k.push(shift ? { ...r, y: r.y - shift } : r); continue }
    const slots = [...r.k!].sort((a, b) => a.x - b.x)
    const take = cards.slice(at, at + slots.length)
    at += take.length
    if (take.length) { k.push({ ...r, y: rows[0].y + j * step, k: take.map((c, i) => ({ ...c, x: slots[i].x, y: slots[i].y })) }); j++ } else shift += step
  }
  const empty = cards.length ? undefined : <div className="d-empty" style={{ position: 'absolute', left: rows[0].x, top: rows[0].y, width: rows[0].w }}>Nothing here right now</div>
  return { k, empty }
}

/** Takes hidden layers out of a frame and moves what was below them up, so no gaps are left. */
function closeGaps(n: DNode, gone: Set<string>, list: Set<string>): { k: DNode[]; empty?: ReactNode } {
  const kids = [...(n.k ?? [])].sort((a, b) => a.y - b.y)
  let shift = 0
  const k: DNode[] = []
  kids.forEach((c, i) => {
    if (gone.has(c.i)) { const next = kids[i + 1]; shift += next ? Math.max(0, next.y - c.y) : c.h; return }
    k.push(shift && c.y > 0 ? { ...c, y: c.y - shift } : c)
  })
  const first = kids.find((c) => gone.has(c.i))!
  // "Nothing here" only when a filter emptied this list
  const empty = !list.has(first.i) || kids.some((c) => list.has(c.i) && !gone.has(c.i)) ? undefined : (
    <div className="d-empty" style={{ position: 'absolute', left: first.x, top: first.y, width: first.w }}>Nothing here right now</div>
  )
  return { k, empty }
}

function placeFly(el: HTMLElement, group: string, subs: { slug: string; title: string }[]): Fly {
  const rect = el.getBoundingClientRect()
  const stage = el.closest('.stage') as HTMLElement | null
  const s = stage ? stage.getBoundingClientRect().width / stage.offsetWidth || 1 : 1
  const menu = (el.closest('.stage-menu') as HTMLElement | null)?.getBoundingClientRect()
  const x = (menu?.right ?? rect.right) + 6 * s
  const h = (subs.length * 38 + 48) * s
  const y = Math.max(8, Math.min(rect.top - 6 * s, window.innerHeight - h - 8))
  return { x, y, s, group, items: subs.map((x) => ({ slug: x.slug, title: x.title })) }
}

function place(el: HTMLElement, node: DNode, opts: { width?: number; align?: 'left' | 'right' } | undefined, body: Pick<Pop, 'items' | 'content'>): Pop {
  const rect = el.getBoundingClientRect()
  // the screen's own scale (the design is scaled to fit the window); menus keep the app's normal text size
  const stage = el.closest('.stage') as HTMLElement | null
  const s = stage ? stage.getBoundingClientRect().width / stage.offsetWidth || 1 : rect.width / node.w || 1
  const ownW = rect.width / s
  const width = opts?.width === node.w ? Math.min(ownW, 1200) : Math.min(opts?.width ?? Math.max(ownW, 200), 560)
  let x = opts?.align === 'right' ? rect.right - width * s : rect.left
  x = Math.max(8, Math.min(x, window.innerWidth - width * s - 8))
  const estH = (body.items ? body.items.length * 38 + 12 : 320) * s
  let y = rect.bottom + 6 * s
  if (y + estH > window.innerHeight - 8 && rect.top - estH - 6 * s > 8) y = rect.top - estH - 6 * s
  return { x, y, s, width, ...body }
}

const textsOf = (n: DNode): DNode[] => (n.hid ? [] : n.tx ? [n] : (n.k ?? []).flatMap(textsOf))
const textsIn = (n: DNode): string => (n.tx ? n.tx.c : (n.k ?? []).map(textsIn).filter(Boolean).join(' ')).trim()

function fieldLabel(ann: Annotation, frame: DNode): string {
  const p = ann.parent.get(frame.i)
  const lab = p?.k?.find((c) => c.tx && c !== frame && c.y < frame.y)
  return lab?.tx?.c ?? ''
}

function isLight(c?: string) {
  const m = /^#?([0-9a-f]{6})/i.exec(c ?? '') ?? /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c ?? '')
  if (!m) return false
  const [r, g, b] = m.length === 2 ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : [+m[1], +m[2], +m[3]]
  return 0.299 * r + 0.587 * g + 0.114 * b > 170
}

/** True when the nearest filled layer behind this one is dark. */
function onDark(n: DNode, ann: Annotation) {
  for (let p = ann.parent.get(n.i); p; p = ann.parent.get(p.i)) {
    const f = p.f?.find((x) => x.t === 'S' && (x.a ?? 1) > 0.5)
    if (f?.c) return !isLight(f.c)
  }
  return false
}

function LiveInput({ n, r, box, ui, vals, setVals, reg, onEnter, onInput, password }: {
  n: DNode; r: Extract<Role, { kind: 'input' }>; box: CSSProperties; ui: UI; vals: Record<string, string>
  setVals: (f: (s: Record<string, string>) => Record<string, string>) => void
  reg: (el: HTMLInputElement | HTMLTextAreaElement | null) => void
  onEnter: (v: string) => void; onInput: (v: string, el: HTMLInputElement | HTMLTextAreaElement) => void; password: boolean
}) {
  const [armed, setArmed] = useState(false)
  const ts = textStyleOf(n)
  const value = n.i in vals ? vals[n.i] : r.placeholder ? '' : n.tx!.c
  // Typed text uses the dark ink, or cream when the hint is light (fields on a dark card).
  const typed = r.placeholder ? (onDark(n, ui.ann) ? '#fffdf8' : '#1d2b24') : ts.color
  // the field may have been widened to fit a wider window
  const extraW = Math.max(0, n.w - (ui.ann.byId.get(n.i)?.w ?? n.w))
  const style: CSSProperties = {
    ...box, ...ts, width: r.width + extraW, color: typed, caretColor: typed,
    ['--ph' as string]: (ts.color as string) ?? '#6a7b72',
  }
  const common = {
    className: 'd-input',
    value,
    placeholder: r.placeholder ? n.tx!.c : '',
    'aria-label': r.placeholder ? n.tx!.c : n.n,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { const v = e.target.value; setVals((s) => ({ ...s, [n.i]: v })); onInput(v, e.target) },
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
  }
  if (r.multiline) {
    const frame = ui.ann.byId.get(r.frame)!
    return <textarea ref={reg} {...common} style={{ ...style, height: frame.h - n.y * 2 + 4, resize: 'none', whiteSpace: 'pre-wrap' }} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) onEnter(value) }} />
  }
  const type = r.password ? (password ? 'password' : 'text') : /email/i.test(n.tx!.c + n.n) ? 'email' : 'text'
  // Login fields open empty, exactly as designed: the browser may not pre-fill saved logins when the page loads.
  // Until the person clicks into a field it is read-only (browsers skip those when auto-filling); after that,
  // their saved details are still offered as suggestions. A new account's password asks for a new password.
  const newPw = r.password && /^Use 8\+/.test(n.tx!.c)
  const guard = r.password || /^(full name|email address|your name|work email)/i.test(n.tx!.c)
  const auto = r.password ? (newPw ? 'new-password' : 'current-password') : /email/i.test(n.tx!.c) ? 'email' : /full name/i.test(n.tx!.c) ? 'name' : 'off'
  return (
    <input
      ref={(el) => { reg(el); if (el && guard && !armed && el.value !== value) el.value = value }}
      {...common} type={type} autoComplete={auto} readOnly={guard && !armed}
      onFocus={() => setArmed(true)} onPointerDown={() => setArmed(true)}
      style={style} onKeyDown={(e) => { if (e.key === 'Enter') onEnter(value) }}
    />
  )
}

/* ---- Defaults for buttons and links that no screen handles itself ---- */

const DONE: [RegExp, string | ((l: string) => string)][] = [
  [/^approve as it is/i, 'Approved as it is'],
  [/^approve/i, 'Approved — the entries move to Approved'],
  [/send back/i, 'Sent back with your note'],
  [/^update and send/i, 'Updated and sent back for review'],
  [/^(resend|send again)/i, 'Sent again'],
  [/^remind/i, 'Reminder sent'],
  [/^send invites?/i, 'Invites sent'],
  [/^send for approval/i, 'Sent for approval'],
  [/^send/i, 'Sent'],
  [/^save/i, 'Saved'],
  [/^sync/i, 'Synced just now'],
  [/^match/i, 'Matched'],
  [/^pay( now)?$/i, 'Payment scheduled for today'],
  [/^remove/i, 'Removed'],
  [/^sign off/i, 'Signed off for this month'],
  [/^generate/i, 'Report updated'],
  [/^(assign|reassign)/i, 'Task assigned'],
  [/^add another/i, 'Added — fill in the new line'],
  [/^(create|add|new|record) (.+)/i, (l) => { const [, v, x] = /^(\w+) (.+)/.exec(l)!; return `${x.charAt(0).toUpperCase()}${x.slice(1)} ${/^create/i.test(v) ? 'created' : 'added'}` }],
  [/^(connect|import from)/i, (l) => `${l.replace(/^Import from /, 'Connecting ')}…`],
  [/^cancel/i, 'Cancelled'],
  [/^do it/i, 'Done — added to your tasks'],
  [/^(message|chat with support|ask )/i, 'Message sent'],
  [/^(book|call)/i, 'Request sent — we’ll confirm the time by email'],
  [/^(show full number)/i, 'Code sent to your phone to reveal the number'],
  [/^(change|edit)/i, 'Editing'],
  [/^(load|show all|see all|view all)/i, 'Showing everything'],
  [/^duplicate/i, 'Duplicated'],
  [/^(filter|oldest first)/i, 'Sorted'],
  [/^(reset link)/i, 'A new link was created'],
  [/^(log out other)/i, 'Other devices were logged out'],
]

function defaultAction(a: Action, ui: UI, ctx: { title?: string; pickFile: () => void; ann: Annotation }) {
  const { role: r, label } = a
  if (r.kind === 'nav') {
    const slug = slugForNav(label)
    if (slug) ui.nav(appPath(slug))
    return
  }
  if (r.kind === 'tab' || r.kind === 'toggle' || r.kind === 'check') return
  if (r.kind === 'icon') {
    if (r.name === 'notifications') return ui.popover(a.el, a.node, <Notifications ui={ui} />, { width: 340, align: 'right' })
    if (r.name === 'avatar') return ui.menu(a.el, a.node, [
      { label: 'My profile', onPick: () => ui.nav(appPath('settings')) },
      { label: 'Settings', onPick: () => ui.nav(appPath('settings')) },
      { label: 'Help & support', onPick: () => ui.nav(appPath('support')) },
      { label: 'Sign out', danger: true, onPick: () => ui.nav('/signout') },
    ], { width: 200, align: 'right' })
    if (/download|icon\/dl/i.test(r.name)) return downloadCsv(ctx.ann, ctx.title, ui)
    if (/more/i.test(r.name)) return ui.menu(a.el, a.node, [
      { label: 'Open', onPick: () => { ui.close(); const row = rowOf(a.node, ctx.ann); if (row) openRow({ ...a, node: row }, ui, ctx); else ui.toast('Opened') } },
      { label: 'Download', onPick: () => { ui.close(); downloadCsv(ctx.ann, ctx.title, ui) } },
      { label: 'Share link', onPick: () => { ui.close(); copy(window.location.href, ui, 'Link copied') } },
    ], { width: 180, align: 'right' })
    if (/close|cancel|icon\/x/i.test(r.name)) { const row = rowOf(a.node, ctx.ann); if (row) ui.hide(row.i); return ui.toast('Removed') }
    return
  }
  if (r.kind === 'row') return openRow(a, ui, ctx)
  const here = window.location.pathname
  const route = routeForLabel(label)
  if (route && appPath(route) !== here) return ui.nav(appPath(route))
  if (/^(export|excel|download)/i.test(label)) return downloadCsv(ctx.ann, ctx.title, ui)
  if (/^pdf$|^notice pdf|print/i.test(label)) return window.print()
  if (/^email$/i.test(label)) return ui.toast('Report emailed to you')
  if (/upload|import$|drop a file|no file|browse|^choose$|change (photo|logo)/i.test(label)) return ctx.pickFile()
  if (/^gst portal/i.test(label)) { window.open('https://www.gst.gov.in/', '_blank', 'noopener'); return }
  if (/^(ask|why|what|who|how|which)/i.test(label) && /\?|^ask/i.test(label)) return ui.nav(`${appPath('agent')}?q=${encodeURIComponent(label.replace(/^Ask (FinDesk agent|our CA|\w+)$/i, ''))}`)
  if (/copy/i.test(label)) return copy(window.location.origin + '/invite/demo', ui, 'Link copied')
  if (/^send back/i.test(label)) return ui.sheet(<NoteSheet title="Send back" sub="The preparer sees your note and fixes the entry" submit="Send back" onClose={() => ui.sheet(null)} onSubmit={() => { ui.sheet(null); ui.toast('Sent back with your note') }} />)
  if (/^connect app/i.test(label)) return ui.menu(a.el, a.node, ['Tally Prime', 'Zoho Books', 'Gmail', 'Slack', 'WhatsApp Business'].map((app) => ({ label: app, onPick: () => { ui.close(); ui.toast(`${app} connected`) } })), { width: 220 })
  const formLabel = /organisation-profile/.test(here) && /^edit/i.test(label) ? 'Edit profile' : label
  if (/^(new |record |add (account|reminder|notice)|create (invoice|challan)|assign task|edit profile|book |manage plan|review & file)/i.test(formLabel) || (/^duplicate$/i.test(label) && /roles/.test(here))) {
    const f = formFor(formLabel)
    return ui.sheet(<FormSheet title={f.title} fields={f.fields} submit={f.submit} onClose={() => ui.sheet(null)} onSubmit={() => { ui.sheet(null); ui.toast(f.done) }} />)
  }
  if (/^[‹<]?\s*1\s+2/.test(label)) return ui.toast('Showing page 2')
  if (/^(see all|load (more|earlier))/i.test(label)) return ui.toast('Showing everything')
  if (/^search chats/i.test(label)) { const t = ui.findText(/^Ask about/); if (t) ui.focus(t.i); return ui.toast('Type a word to find it in your chats') }
  if (/^remove/i.test(label)) { const row = rowOf(a.node, ctx.ann); if (row) { ui.hide(row.i); return ui.toast(`${textsOf(row)[0]?.tx?.c ?? 'Item'} removed`) } }
  if (/^(edit|open|view|details?)$/i.test(label) && rowOf(a.node, ctx.ann)) return openRow({ ...a, node: rowOf(a.node, ctx.ann)! }, ui, ctx)
  const hit = DONE.find(([re]) => re.test(label))
  if (hit) return ui.toast(typeof hit[1] === 'string' ? hit[1] : hit[1](label))
  const row = rowOf(a.node, ctx.ann)
  if (row) return openRow({ ...a, node: row }, ui, ctx)
  if (textsOf(a.node).length >= 2 && !/^(edit|change)/i.test(label)) return openRow(a, ui, ctx)
  if (/^(edit|change)/i.test(label)) return ui.toast('Editing — make your changes on the screen')
  if (label) ui.toast(`Showing “${label}”`)
}

function rowOf(n: DNode, ann: Annotation) {
  for (let p = ann.parent.get(n.i); p; p = ann.parent.get(p.i)) if (ann.roles.get(p.i)?.kind === 'row') return p
}

/** Detail panel for a row, with the actions that make sense on this screen. */
function openRow(a: Action, ui: UI, ctx: { title?: string; ann: Annotation }) {
  const { title, sub, pairs } = rowPairs(a.node, ctx.ann)
  const close = () => ui.sheet(null)
  const done = (msg: string) => () => { close(); ui.toast(msg) }
  const path = window.location.pathname
  const actions: { label: string; primary?: boolean; danger?: boolean; onClick: () => void }[] = []
  if (/review-to-approve|review-sent-back/.test(path)) {
    actions.push({ label: 'Approve', primary: true, onClick: done(`Approved — ${title} moves to Approved`) })
    actions.push({ label: 'Send back', onClick: () => ui.sheet(<NoteSheet title={`Send back · ${title}`} submit="Send back" onClose={close} onSubmit={done('Sent back with your note')} />) })
  } else if (/workspace-(team-members|invitations)/.test(path)) {
    actions.push({ label: 'Message', primary: true, onClick: done(`Message sent to ${title.split(' ')[0]}`) })
    actions.push({ label: 'Assign task', onClick: () => { const f = formFor('Assign task'); ui.sheet(<FormSheet title={`Assign task to ${title.split(' ')[0]}`} fields={f.fields.filter((x) => x.key !== 'who')} submit="Assign" onClose={close} onSubmit={done(f.done)} />) } })
  } else if (/overdue|due|late|unpaid|pending|waiting|not filed/i.test(pairs.map((p) => p[1]).join(' '))) {
    actions.push({ label: 'Send reminder', primary: true, onClick: done('Reminder sent') })
  }
  actions.push({ label: 'Download', onClick: () => { close(); downloadRows([pairs.map((p) => p[0]), pairs.map((p) => p[1])], title, ui) } })
  ui.sheet(<DetailSheet title={title} sub={sub ?? ctx.title} pairs={pairs} actions={actions} onClose={close} />)
}

function defaultEnter(n: DNode, v: string, ui: UI) {
  if (!v.trim()) return
  if (/ask/i.test(n.tx!.c)) return ui.nav(`${appPath('agent')}?q=${encodeURIComponent(v)}`)
  if (/^search/i.test(n.tx!.c)) return ui.toast(`Showing results for “${v}”`)
}

export function copy(text: string, ui: UI, msg: string) {
  navigator.clipboard?.writeText(text).then(() => ui.toast(msg), () => ui.toast(text))
}

function downloadCsv(ann: Annotation, title = 'export', ui: UI) {
  const rows: string[][] = []
  for (const [id, r] of ann.roles) {
    if (r.kind !== 'row') continue
    const n = ann.byId.get(id)!
    const cells = (n.k ?? []).filter((c) => !c.hid).map(textsIn).filter(Boolean)
    if (cells.length) rows.push(cells)
  }
  if (!rows.length) return ui.toast('Nothing to export here yet')
  downloadRows(rows, title, ui)
}

function downloadRows(rows: string[][], title: string, ui: UI) {
  const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = `${title.replace(/[^\w]+/g, '-').toLowerCase()}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  ui.toast('Export downloaded')
}

function Notifications({ ui }: { ui: UI }) {
  const items = [
    ['14 entries waiting for your approval', '₹2,08,000 in payments · 5 sent by Rahul', 'review-to-approve'],
    ['GSTR-9 annual return due in 15 days', 'Prepared by Rahul · waiting for your review', 'tax-and-compliance-due-dates'],
    ['Meera is stuck on ICICI reconciliation', 'No December statement from the bank for 2 days', 'banking-reconciliation'],
    ['Sneha Pillai hasn’t joined yet', 'Invite expires in 7 days', 'workspace-invitations'],
  ]
  return (
    <div className="d-notes">
      <div className="d-notes-h">Notifications<button onClick={() => { ui.close(); ui.toast('All caught up') }}>Mark all read</button></div>
      {items.map(([t, s, slug]) => (
        <button key={t} className="d-note" onClick={() => { ui.close(); ui.nav(appPath(slug)) }}>
          <i /><span><b>{t}</b><small>{s}</small></span>
        </button>
      ))}
    </div>
  )
}

/** Top bar: live search with suggestions, the Add menu. Shared by every app screen. */
export const topBarBehavior: Behavior = {
  patch(n) {
    // The button beside the logo folds the sidebar into a rail of icons and back.
    if (n.n === 'left_panel_open') {
      const label = sidebar.collapsed ? 'Expand sidebar' : 'Collapse sidebar'
      return {
        className: 'd-icon d-side-toggle',
        style: sidebar.collapsed ? { transform: 'scaleX(-1)' } : undefined,
        props: { role: 'button', tabIndex: 0, title: label, 'aria-label': label, onClick: (e: React.MouseEvent) => { e.stopPropagation(); sidebar.toggle() }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sidebar.toggle() } } },
      }
    }
  },
  onInput(id, v, el, ui) {
    const n = ui.ann.byId.get(id)!
    if (n.n !== 'Search Placeholder') return
    const frame = ui.ann.parent.get(id)!
    const hits = searchScreens(v)
    if (!v.trim()) return ui.close()
    ui.menu(el.parentElement as HTMLElement, frame, hits.length ? hits.map((h) => ({ label: h.title, hint: h.sub ? h.group : undefined, onPick: () => { ui.close(); ui.nav(appPath(h.slug)) } })) : [{ label: `No screens match “${v}”`, onPick: () => ui.close() }], { width: frame.w })
    setTimeout(() => el.focus())
  },
  onEnter(id, v, ui) {
    const n = ui.ann.byId.get(id)!
    if (n.n !== 'Search Placeholder') return
    const hit = searchScreens(v)[0]
    if (hit) { ui.close(); ui.nav(appPath(hit.slug)) } else ui.toast(`No results for “${v}”`)
    return true
  },
  onAction(a, ui) {
    if (a.node.n === 'Add Action') {
      const go = (slug: string, msg: string) => () => { ui.close(); ui.nav(appPath(slug)); ui.toast(msg) }
      ui.menu(a.el, a.node, [
        { label: 'New sales invoice', onPick: go('accounting-sales', 'New invoice started') },
        { label: 'New purchase bill', onPick: go('accounting-purchases', 'New bill started') },
        { label: 'Record expense', onPick: go('accounting-expenses', 'New expense started') },
        { label: 'Record payment', onPick: go('accounting-payments', 'New payment started') },
        { label: 'Record receipt', onPick: go('accounting-receipts', 'New receipt started') },
        { label: 'Journal entry', onPick: go('accounting-journal-entries', 'New journal started') },
        { label: 'Upload documents', onPick: go('documents-bills-and-invoices', 'Choose files to upload') },
        { label: 'Invite a team member', onPick: go('workspace-invitations', 'Add their email to invite them') },
      ], { width: 240, align: 'right' })
      return true
    }
  },
}

/** Shows a button as inactive (dimmed, not clickable) until `ready` says the form is filled in. */
export function activeWhen(buttonName: string | ((n: DNode) => boolean), ready: (ui: UI) => boolean): Behavior {
  const is = typeof buttonName === 'string' ? (n: DNode) => n.n === buttonName : buttonName
  return {
    patch: (n, ui) => (is(n) && !ready(ui) ? { patch: { op: 0.4 }, style: { pointerEvents: 'none' }, props: { 'aria-disabled': true } } : undefined),
  }
}

export function combine(...bs: (Behavior | undefined)[]): Behavior {
  const list = bs.filter(Boolean) as Behavior[]
  return {
    patch: (n, ui) => {
      let out: Override | undefined
      for (const b of list) {
        const o = b.patch?.(n, ui)
        if (o) out = out ? { ...out, ...o, patch: { ...out.patch, ...o.patch }, props: { ...out.props, ...o.props }, style: { ...out.style, ...o.style } } : o
      }
      return out
    },
    onAction: (a, ui) => list.some((b) => b.onAction?.(a, ui)),
    onEnter: (id, v, ui) => list.some((b) => b.onEnter?.(id, v, ui)),
    placeholder: (n) => list.some((b) => b.placeholder?.(n)),
    onInput: (id, v, el, ui) => list.forEach((b) => b.onInput?.(id, v, el, ui)),
    onFiles: (files, ui) => list.some((b) => b.onFiles?.(files, ui)),
    overlay: (ui) => <>{list.map((b, i) => <span key={i}>{b.overlay?.(ui)}</span>)}</>,
  }
}
