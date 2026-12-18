import type { DNode } from './types'

/* Reads a screen's layer tree once and marks which layers are controls, so the screen can be made
   interactive without changing how anything looks. Detection follows the patterns used in the design:
   bordered fields are inputs, fields with a down-arrow are selects, 36×20 pills are toggles, a row of
   options where exactly one is styled differently is a tab group, and so on. */

export type Role =
  | { kind: 'input'; frame: string; placeholder: boolean; password: boolean; multiline: boolean; width: number }
  | { kind: 'select'; frame: string; textId: string; label: string; width: number }
  | { kind: 'selectFrame'; textId: string }
  | { kind: 'toggle'; on: boolean; knob: string; onX: number; offX: number }
  | { kind: 'check'; on: boolean }
  | { kind: 'tabs'; items: string[]; selected: number }
  | { kind: 'tab'; group: string; index: number }
  | { kind: 'button'; label: string; dark: boolean }
  | { kind: 'link'; label: string }
  | { kind: 'icon'; name: string }
  | { kind: 'row'; label: string; arrow: boolean }
  | { kind: 'nav'; label: string; sub: boolean }
  | { kind: 'passwordShow'; input: string }

export interface Annotation {
  roles: Map<string, Role>
  byId: Map<string, DNode>
  parent: Map<string, DNode>
}

const PLACEHOLDER_COLORS = ['#6a7b72', '#95a29b', '#9ba9a2', '#8a978f']
const textsOf = (n: DNode): DNode[] => (n.tx ? [n] : (n.k ?? []).flatMap(textsOf))
const visibleKids = (n: DNode) => (n.k ?? []).filter((c) => !c.hid)
const solid = (n: DNode) => n.f?.find((p) => p.t === 'S')
const strokeColor = (n: DNode) => (n.sw ? n.s?.find((p) => p.t === 'S')?.c : undefined)
const hasUniformStroke = (n: DNode) => !!strokeColor(n) && !Array.isArray(n.sw)
const radius = (n: DNode) => (Array.isArray(n.rd) ? Math.max(...n.rd) : n.rd ?? 0)
const isFrame = (n: DNode) => n.t === 'FRAME' || n.t === 'INSTANCE' || n.t === 'COMPONENT'
const textColor = (t: DNode) => t.tx?.seg[0]?.fl?.find((p) => p.t === 'S')?.c?.toLowerCase()
const lum = (hex: string) => {
  const v = parseInt(hex.slice(1), 16)
  return (0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255
}
const isVerb = (c: string) => /^(See |View |Edit|Load |Show all|Reset|Download|Open |Change|Add |Remind|Ask |Send |Check |Log out|Choose|Upload|Sign in|Skip|Manage|Review|Remove|Resend|Cancel|Approve|Pay )/.test(c) || /Sign in$|Create account$/.test(c)
const ARROW_DOWN = /arrow_down|chevd|chev-d|expand_more|unfold|arrow drop|dropdown/i
const ARROW_RIGHT = /arrow_right|chevr|chev-r|chevron_right|arrow_forward/i

function skinKey(n: DNode) {
  return JSON.stringify([solid(n)?.c, solid(n)?.a, strokeColor(n)])
}

export function annotate(root: DNode): Annotation {
  const roles = new Map<string, Role>()
  const byId = new Map<string, DNode>()
  const parent = new Map<string, DNode>()
  const index = (n: DNode) => {
    byId.set(n.i, n)
    for (const c of n.k ?? []) { parent.set(c.i, n); index(c) }
  }
  index(root)

  const claimed = new Set<string>() // subtrees already given a role
  const claim = (n: DNode) => { claimed.add(n.i); (n.k ?? []).forEach(claim) }

  const visit = (n: DNode, inMenu: boolean) => {
    if (n.hid || claimed.has(n.i)) return
    const menu = inMenu || n.n === 'Menu Container'
    if (menu) {
      const m = /^(.*) Item$/.exec(n.n) || /^Sub · (.*)$/.exec(n.n)
      if (m && isFrame(n)) {
        const label = textsOf(n)[0]?.tx?.c.trim() ?? m[1]
        roles.set(n.i, { kind: 'nav', label, sub: n.n.startsWith('Sub · ') })
        for (const c of n.k ?? []) visit(c, menu) // submenus sit inside group items in some screens
        return
      }
      for (const c of n.k ?? []) visit(c, menu)
      return
    }
    if (n.n === 'Ellipse 1' && parent.get(n.i)?.n === 'Top Bar') { roles.set(n.i, { kind: 'icon', name: 'avatar' }); return }
    if (detect(n)) return
    for (const c of n.k ?? []) visit(c, false)
  }

  const detect = (n: DNode): boolean => {
    if (n.svg) {
      if (/^(notifications|cancel|close|more_horiz|more_vert|download|delete|edit|visibility|content_copy|mic|send|arrow_upward|attach)/i.test(n.n) || /icon\/(more|close|dl|download|x)/i.test(n.n)) {
        roles.set(n.i, { kind: 'icon', name: n.n })
      }
      return true
    }
    if (n.tx) {
      const c = n.tx.c.trim()
      const col = textColor(n)
      const fw = n.tx.seg[0]?.fw ?? 400
      if (c && c.length <= 40 && ((col === '#1e4634' && fw >= 600 && isVerb(c)) || /^(Skip Link|Download Template Link)$/.test(n.n) || /[→›]$/.test(c))) {
        roles.set(n.i, { kind: 'link', label: c.replace(/[→›]\s*$/, '').trim() })
      }
      return true
    }
    if (!isFrame(n) || !n.k?.length) return false
    const kids = visibleKids(n)
    const texts = textsOf(n).filter((t) => !t.hid)

    // Toggle: rounded pill with one circular knob
    if (kids.length === 1 && kids[0].t === 'ELLIPSE' && n.w >= 30 && n.w <= 72 && n.h >= 16 && n.h <= 34 && n.w > n.h * 1.6 && radius(n) >= n.h / 2 - 1) {
      const k = kids[0]
      const margin = Math.min(k.x, n.w - k.x - k.w)
      const on = k.x + k.w / 2 > n.w / 2
      roles.set(n.i, { kind: 'toggle', on, knob: k.i, onX: n.w - margin - k.w, offX: margin })
      claim(n)
      return true
    }
    // Checkbox: small square box
    if (n.w >= 12 && n.w <= 20 && Math.abs(n.w - n.h) <= 1 && radius(n) <= 6 && (hasUniformStroke(n) || solid(n)) && texts.length === 0 && kids.every((c) => !!c.svg)) {
      const f = solid(n)?.c?.toLowerCase()
      roles.set(n.i, { kind: 'check', on: !!f && lum(f) < 0.5 })
      claim(n)
      return true
    }

    // Field: bordered box holding one text (plus icons)
    const iconKids = kids.filter((c) => c.svg || (!c.tx && textsOf(c).length === 0))
    const fieldLike = hasUniformStroke(n) && n.h >= 28 && n.h <= 120 && n.w >= 90 && radius(n) >= 6 && radius(n) < n.h / 2
    if (fieldLike && texts.length >= 1 && texts.length <= 2) {
      const arrow = iconKids.find((c) => ARROW_DOWN.test(c.n) && c.x > n.w / 2)
      const main = texts[0]
      if (arrow && texts.length === 1) {
        roles.set(n.i, { kind: 'selectFrame', textId: main.i })
        roles.set(main.i, { kind: 'select', frame: n.i, textId: main.i, label: main.tx!.c.trim(), width: arrow.x - absX(main, n) - 6 })
        claim(n)
        return true
      }
      const show = texts.find((t) => t.tx!.c.trim() === 'Show')
      const realTexts = texts.filter((t) => t !== show)
      const nonArrowIcons = iconKids.filter((c) => c.x > n.w / 2)
      const t0 = realTexts[0]
      const c0 = t0 ? textColor(t0) ?? '' : ''
      const buttonish = !!t0 && (
        ((t0.tx!.seg[0]?.fw ?? 400) >= 600 && !/@/.test(t0.tx!.c) && !/Email|Input|Value/.test(t0.n)) || /Button/.test(n.n) ||
        ['#ffffff', '#c8321e'].includes(c0) || /^(Drop a file|No file)/.test(t0.tx!.c) || (t0.tx!.c.length > 50 && !/^(Search|Ask)/.test(t0.tx!.c) && iconKids.some((c) => c.x < 30)))
      if (realTexts.length === 1 && !arrow && !buttonish && texts.every((t) => parent.get(t.i) === n || parent.get(parent.get(t.i)!.i) === n)) {
        const t = realTexts[0]
        const col = textColor(t) ?? ''
        const fw = t.tx!.seg[0]?.fw ?? 400
        const placeholder = /Placeholder/.test(t.n) || (!/Value/.test(t.n) && (PLACEHOLDER_COLORS.includes(col) || (col === '#505d56' && fw <= 400) || /^(e\.g\.|Search|Type|Ask|Add |Enter|name@|Drop|Use \d)/i.test(t.tx!.c)))
        const tx = absX(t, n)
        const rightLimit = show ? absX(show, n) - 8 : nonArrowIcons.length ? Math.min(...nonArrowIcons.map((c) => c.x)) - 6 : n.w - Math.max(12, tx)
        roles.set(t.i, { kind: 'input', frame: n.i, placeholder, password: !!show, multiline: n.h > 64 && !show, width: Math.max(rightLimit - tx, t.w) })
        if (show) roles.set(show.i, { kind: 'passwordShow', input: t.i })
        claim(n)
        return true
      }
    }

    // Tab group / option set: 2–8 sibling frames, exactly one styled differently
    if (kids.length >= 2 && kids.length <= 8 && kids.every((c) => isFrame(c) && textsOf(c).length > 0 && !/^(Step|Dot)/.test(c.n) && !(radius(c) >= c.h / 2 - 1 && c.w <= c.h + 2))) {
      const h0 = kids[0].h
      if (kids.every((c) => Math.abs(c.h - h0) <= 2) && (kids.length > 2 || solid(n) || strokeColor(n))) {
        const keys = kids.map(skinKey)
        const counts = new Map<string, number>()
        keys.forEach((k) => counts.set(k, (counts.get(k) ?? 0) + 1))
        const odd = keys.findIndex((k) => counts.get(k) === 1)
        if (counts.size === 2 && odd >= 0 && kids.length - 1 === counts.get(keys[(odd + 1) % kids.length])) {
          roles.set(n.i, { kind: 'tabs', items: kids.map((c) => c.i), selected: odd })
          kids.forEach((c, i) => { roles.set(c.i, { kind: 'tab', group: n.i, index: i }); claim(c) })
          return true
        }
      }
    }

    // Button: filled or outlined compact box with a short label (or icon only)
    const label = texts.map((t) => t.tx!.c.trim()).join(' ').trim()
    const f = solid(n)
    const isBadge = radius(n) >= n.h / 2 - 1 && !hasUniformStroke(n) && n.h <= 26
    const btnLike = (f || hasUniformStroke(n)) && n.h >= 20 && n.h <= 60 && n.w <= 600 && radius(n) >= 4 && !isBadge
    const avatar = n.w <= n.h + 2 && radius(n) >= n.h / 2 - 1
    const valueBox = /^[+−\-—₹\d@]/.test(label) || /^[A-Z]{2,5}$/.test(label)
    if (btnLike && !avatar && !valueBox && texts.length <= 2 && label.length <= 40 && countNodes(n) <= 8 && (label || n.w <= 48)) {
      roles.set(n.i, { kind: 'button', label: label || n.n, dark: !!f && lum(f.c!) < 0.55 && f.a > 0.5 })
      claim(n)
      return true
    }
    // Link with icon: no box, short accent text + arrow/plus icon
    if (!f && !strokeColor(n) && texts.length === 1 && label.length <= 32 && kids.length <= 3 && n.h <= 40 &&
      (textColor(texts[0]) === '#1e4634' || iconKids.some((c) => /add|plus|arrow|chev|link|upload|download|refresh|sync/i.test(c.n)))) {
      if (isVerb(label) || ARROW_RIGHT.test(iconKids.map((c) => c.n).join(' '))) {
        roles.set(n.i, { kind: 'link', label })
        claim(n)
        return true
      }
    }
    // List/table row: wide row with a right arrow, or one of several similar rows in a table
    const p = parent.get(n.i)
    if (n.w >= 280 && n.h >= 30 && n.h <= 120 && kids.length >= 2 && p) {
      const arrow = kids.some((c) => (c.svg || c.t === 'GROUP') && ARROW_RIGHT.test(c.n) && c.x > n.w * 0.7)
      const sibs = visibleKids(p).filter((c) => c !== n && Math.abs(c.w - n.w) < 1 && Math.abs(c.h - n.h) < 40)
      const same = sibs.filter((c) => Math.abs(c.h - n.h) < 2).length
      const inTable = sibs.length >= 2 && (p.n === 'Table' || Array.isArray(n.sw) || (same >= 2 && kids.length >= 3 && n.L?.m === 'H' && p.L?.m === 'V'))
      if (arrow || inTable) {
        if (!(visibleKids(p)[0] === n && n.h < 40)) roles.set(n.i, { kind: 'row', label: texts[0]?.tx?.c.trim() ?? '', arrow })
      }
    }
    return false
  }

  // x of a text relative to an ancestor frame
  function absX(t: DNode, anc: DNode) {
    let x = t.x
    let p = parent.get(t.i)
    while (p && p !== anc) {
      if (p.t !== 'GROUP' && p.t !== 'BOOLEAN_OPERATION') x += p.x
      p = parent.get(p.i)
    }
    return x
  }

  visit(root, false)
  return { roles, byId, parent }
}

function countNodes(n: DNode): number {
  return 1 + (n.k ?? []).reduce((a, c) => a + (c.svg ? 1 : countNodes(c)), 0)
}

/** Copies the look (fills, strokes, text colours/weights, decoration icons) of `tpl` onto `node`. */
export function reskin(node: DNode, tpl: DNode): DNode {
  const out: DNode = { ...node, f: tpl.f, s: tpl.s, sw: tpl.sw, fx: tpl.fx }
  if (node.svg && tpl.svg) out.svg = tpl.svg
  if (node.tx && tpl.tx) {
    const ts = tpl.tx.seg[0]
    out.tx = { ...node.tx, seg: node.tx.seg.map((s) => ({ ...s, fl: ts?.fl ?? s.fl, fw: ts?.fw ?? s.fw, w: ts?.w ?? s.w })) }
  }
  if (node.k) {
    const tk = tpl.k ?? []
    const names = new Set(tk.map((c) => c.n))
    const kids: DNode[] = []
    node.k.forEach((c, i) => {
      if (c.svg && !names.has(c.n) && tk.length) return // decoration only the other style has
      const match = tk.find((t, j) => t.n === c.n && t.t === c.t && (j === i || tk.filter((x) => x.n === c.n).length === 1)) ?? tk[i]
      kids.push(match && match.t === c.t ? reskin(c, match) : c)
    })
    const own = new Set(node.k.map((c) => c.n))
    for (const t of tk) if (t.svg && !own.has(t.n)) kids.push({ ...t, i: `${node.i}~${t.i}` })
    out.k = kids
  }
  return out
}
