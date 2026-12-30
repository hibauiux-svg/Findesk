import type { DNode } from './types'

/* Widens a 1440px design to fill a wider window without scaling anything up.
   Nothing changes size except the parts that are meant to grow: cards, tables, search fields, wide charts
   and the open space between columns. Buttons, icons, text, badges and the gaps between grouped controls keep
   their exact size, and controls that sit together (like the top bar's buttons) stay together.

   How a frame grows:
   - Auto-layout row with "fill" children: those children take the extra width (as in Figma).
   - Auto-layout column: children that fill, stretch or span most of the column grow with it.
   - Anything else: the frame's width is split into strips at every child's edges. Strips covered by a
     growing child (a "block") or wide empty gaps share the extra width; strips of small items and tight
     gaps keep their size. Every child is then placed through that mapping, so columns stay aligned. */

type N = DNode & {
  sh?: string; sv?: string; st?: 1; gr?: number
  /** a chart legend row: spans the full width and its text grows to fill it (see fitLegend) */
  fit?: 1
  L?: { m: string; g: number; p: number[]; pa?: string; ca?: string; ps?: string; cs?: string }
  /** set on SVG layers that should stretch instead of keeping their aspect ratio */
  sx?: 1
}

const TIGHT_GAP = 24 // gaps up to this size belong to a group of controls and keep their size
const MIN_BLOCK = 240

const isHugRow = (n: N) => !!n.L && ((n.L.m === 'H' && n.L.ps === 'AUTO') || (n.L.m === 'V' && n.L.cs === 'AUTO'))
/** An item placed in the middle of its parent stays in the middle. */
const centred = (c: N, W: number) => c.w < W * 0.8 && c.x > TIGHT_GAP && Math.abs(c.x + c.w / 2 - W / 2) <= 2
const painted = (n: N) => !!(n.f?.length || n.s?.length)
/** A table cell that holds only text (one line, or a value with a caption under it). */
const isTextCell = (n: N): boolean => !!n.tx || (!!n.k?.length && !painted(n) && n.k.every((c) => c.hid || isTextCell(c as N)))
const textCount = (n: N): number => (n.tx ? 1 : (n.k ?? []).reduce((s, c) => s + textCount(c as N), 0))
const isAutoWidthText = (n: N) => !!n.tx && n.tx.ar === 'WIDTH_AND_HEIGHT'
/** Text the design breaks over several lines keeps its width, so it breaks on the same lines as in Figma
    (a wider box would fit it on fewer lines and leave an empty line below it). */
const isWrapped = (n: N) => {
  if (!n.tx || n.tx.ar === 'WIDTH_AND_HEIGHT') return false
  const s = n.tx.seg[0]
  if (!s) return false
  const lh = s.lh ?? (s.lhp ? (s.lhp / 100) * s.z : 1.21 * s.z)
  return n.h > lh * 1.5
}

/** Whether a child should grow when its parent grows (otherwise it keeps its width and only moves). */
function isBlock(n: N, parentW: number): boolean {
  if (n.hid || n.t === 'GROUP' || n.t === 'BOOLEAN_OPERATION') return false
  if (n.svg) return n.w >= MIN_BLOCK && n.h * 2.5 < n.w // wide charts and divider lines
  if (n.tx) return !isAutoWidthText(n) && n.w >= parentW * 0.5
  if (isHugRow(n)) return n.w >= MIN_BLOCK && (painted(n) || (n.k as N[] | undefined ?? []).some((c) => !c.ab && isBlock(c, n.w))) // a box or a row of cards
  if (n.el) return false
  return n.w >= MIN_BLOCK || (n.w >= parentW * 0.4 && painted(n))
}

/** Moves a node sideways (groups and rotated layers carry their children's / matrix coordinates too). */
export function shiftX(n: N, dx: number): N {
  if (!dx) return n
  const out: N = { ...n, x: n.x + dx }
  if (n.m) out.m = [[n.m[0][0], n.m[0][1], n.m[0][2] + dx], n.m[1]]
  if ((n.t === 'GROUP' || n.t === 'BOOLEAN_OPERATION') && n.k) out.k = n.k.map((c) => shiftX(c as N, dx))
  return out
}

/** Returns the node `dw` wider, with its children laid out for the new width. */
export function grow(n: N, dw: number): N {
  if (dw < 0.5) return n
  if (n.fit) return fitLegend(n, dw)
  if (isWrapped(n)) return n.tx!.al === 'CENTER' ? shiftX(n, dw / 2) : n.tx!.al === 'RIGHT' ? shiftX(n, dw) : n
  const out: N = { ...n, w: n.w + dw }
  if (n.svg) return { ...out, sx: 1, svg: n.svg.rb ? { ...n.svg, rb: [n.svg.rb[0], n.svg.rb[1], n.svg.rb[2] + dw, n.svg.rb[3]] } : n.svg }
  if (n.tx || !n.k?.length || n.t === 'GROUP' || n.t === 'BOOLEAN_OPERATION') return out
  const L = n.L
  if (L && L.m === 'H') out.k = growRow(n, dw)
  else if (L && L.m === 'V') out.k = growColumn(n, dw)
  else out.k = spread(n.k as N[], n.w, dw)
  return out
}

function growRow(n: N, dw: number): N[] {
  const kids = n.k as N[]
  const flow = kids.filter((c) => !c.ab && !c.hid)
  const fill = flow.filter((c) => c.sh === 'F' || c.gr)
  if (fill.length) {
    const share = dw / fill.length
    let off = 0
    const moved = new Map<N, N>()
    for (const c of [...flow].sort((a, b) => a.x - b.x)) {
      let o = shiftX(c, off)
      if (fill.includes(c)) { o = grow(o, share); off += share }
      moved.set(c, o)
    }
    return kids.map((c) => moved.get(c) ?? c)
  }
  // A bordered bar with two clusters far apart (like a chat box: + and text on the left, mic and send on
  // the right): the clusters go to the two ends and the left one's last text (the typing area) takes the space.
  if (n.L!.pa === 'CENTER' && flow.length === 2 && painted(n) && n.L!.g >= TIGHT_GAP) {
    const [a, b] = [...flow].sort((x, y) => x.x - y.x)
    const widen = (c: N): N => {
      const kids = c.k as N[] | undefined
      const t = kids && [...kids].reverse().find((k) => k.tx)
      return { ...c, w: c.w + dw, k: kids?.map((k) => (k === t ? { ...k, w: k.w + dw } : k)) }
    }
    return kids.map((c) => (c === a ? widen(c) : c === b ? shiftX(c, dw) : c))
  }
  if (n.L!.pa === 'SPACE_BETWEEN' && flow.length === 2) {
    const order = [...flow].sort((a, b) => a.x - b.x)
    return kids.map((c) => { const i = order.indexOf(c); return i < 0 ? c : shiftX(c, (dw * i) / (order.length - 1)) })
  }
  if (n.L!.pa === 'SPACE_BETWEEN' || flow.some((c) => isBlock(c, n.w))) return spread(kids, n.w, dw)
  // a bar made of coloured segments (e.g. an ageing bar): every segment widens in proportion
  if (flow.length >= 2 && flow.every((c) => painted(c) && !c.k?.length && !c.tx && !c.svg)) {
    const k = (n.w + dw) / n.w
    return kids.map((c) => (flow.includes(c) ? { ...c, x: c.x * k, w: c.w * k } : c))
  }
  const shift = n.L!.pa === 'CENTER' ? dw / 2 : n.L!.pa === 'MAX' ? dw : 0
  return kids.map((c) => shiftX(c, shift))
}

function growColumn(n: N, dw: number): N[] {
  const L = n.L!
  const inner = n.w - (L.p?.[1] ?? 0) - (L.p?.[3] ?? 0)
  return (n.k as N[]).map((c) => {
    if (c.hid) return c
    if (c.ab) return spread([c], n.w, dw)[0]
    if (c.fit) return grow(c, dw)
    if (c.sh === 'F' || c.st || (c.w >= inner * 0.95 && !isHugRow(c))) return grow(c, dw)
    return shiftX(c, L.ca === 'CENTER' ? dw / 2 : L.ca === 'MAX' ? dw : 0)
  })
}

/** Lays out free-positioned children for a parent `dw` wider (see the strip mapping described above). */
export function spread(kids: N[], W: number, dw: number): N[] {
  const vis = kids.filter((c) => !c.hid)
  const background = (c: N) => c.x <= 1 && c.x + c.w >= W - 1 // full-width backdrops just stretch
  const blocks = vis.filter((c) => !background(c) && isBlock(c, W))
  if (!blocks.length) return spreadItems(kids, W, dw)
  const edges = new Set<number>([0, W])
  for (const c of vis) { edges.add(Math.max(0, Math.min(W, c.x))); edges.add(Math.max(0, Math.min(W, c.x + c.w))) }
  const xs = [...edges].sort((a, b) => a - b)
  const covers = (list: N[], a: number, b: number) => list.some((c) => c.x <= a + 0.01 && c.x + c.w >= b - 0.01)
  const weights: number[] = []
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1], len = b - a
    if (covers(blocks, a, b)) weights.push(len)
    else if (covers(vis.filter((c) => !background(c)), a, b)) weights.push(0) // small items keep their size
    else weights.push(len > TIGHT_GAP ? len : 0) // open space grows, tight gaps don't
  }
  let total = weights.reduce((s, w) => s + w, 0)
  if (!total) { // nothing can grow: keep everything where it is
    weights.fill(0); total = 0
  }
  const mapped = [0]
  for (let i = 0; i < weights.length; i++) mapped.push(mapped[i] + (xs[i + 1] - xs[i]) + (total ? (dw * weights[i]) / total : 0))
  const f = (x: number) => {
    if (x <= 0) return x
    if (x >= W) return x + (total ? dw : 0)
    const i = xs.findIndex((v, j) => x >= v && x <= xs[j + 1])
    const a = xs[i], b = xs[i + 1]
    return mapped[i] + ((x - a) / (b - a || 1)) * (mapped[i + 1] - mapped[i])
  }
  return kids.map((c) => {
    if (c.hid) return c
    const l = f(c.x)
    if (background(c) || blocks.includes(c)) return grow(shiftX(c, l - c.x), f(c.x + c.w) - l - c.w)
    if (c.c?.[0] === 'MAX' || c.c?.[0] === 'RIGHT') return shiftX(c, f(c.x + c.w) - (c.x + c.w))
    if (centred(c, W)) return shiftX(c, (f(W) - W) / 2)
    return shiftX(c, l - c.x)
  })
}

/** A frame with only small items (a table row, a header with a title and buttons): items move in proportion
    to where they start, so cells line up with their column headings in every row. Items at the left edge stay,
    items pinned to the right edge move with it, and items a tight gap apart move together. */
function spreadItems(kids: N[], W: number, dw: number): N[] {
  const full = (c: N) => c.x <= 1 && c.x + c.w >= W - 1
  const vis = kids.filter((c) => !c.hid && !full(c)).sort((a, b) => a.x - b.x)
  const shift = new Map<N, number>()
  // right edge and everything tightly chained to it
  let edge = W
  for (const c of [...vis].reverse()) {
    if (edge - (c.x + c.w) <= TIGHT_GAP) { shift.set(c, dw); edge = Math.min(edge, c.x) }
  }
  let prevEnd = -Infinity, prevShift = 0, prev: N | undefined
  for (const c of vis) {
    if (centred(c, W)) shift.set(c, dw / 2)
    if (!shift.has(c)) {
      if (c.x <= TIGHT_GAP && prevEnd === -Infinity) shift.set(c, 0)
      // table cells never move as one: two cells of plain text, or a value with its caption and whatever
      // follows it, each keep to their own column, even when a long value in one row leaves only a small gap
      else if (c.x - prevEnd <= TIGHT_GAP && !(prev && isTextCell(prev) && (isTextCell(c) || textCount(prev) >= 2))) shift.set(c, prevShift)
      else shift.set(c, (dw * c.x) / W)
    }
    if (c.x + c.w >= prevEnd) { prevEnd = c.x + c.w; prevShift = shift.get(c)!; prev = c }
  }
  return kids.map((c) => (c.hid ? c : full(c) ? grow(c, dw) : shiftX(c, shift.get(c) ?? 0)))
}

const LEGEND_MAX = 16 // px: the largest legend text, a step above the cards' "vs last month"
const LEGEND_GAP = 24 // px kept free between the legend items

/** A legend row (dot + label items) in a card that got wider: the first item stays at the left padding, the last
    ends at the right padding, and the labels grow as far as the extra width allows (never past LEGEND_MAX). */
function fitLegend(n: N, dw: number): N {
  const items = (n.k as N[]).filter((c) => !c.hid)
  const texts = items.map((g) => (g.k as N[] | undefined)?.find((k) => k.tx))
  if (items.length < 2 || texts.some((t) => !t)) return { ...n, w: n.w + dw }
  const W = n.w + dw
  const z0 = texts[0]!.tx!.seg[0].z
  const textW = texts.reduce((s, t) => s + t!.w, 0)
  const itemW = items.reduce((s, g) => s + g.w, 0)
  const room = (W - LEGEND_GAP * (items.length - 1) - (itemW - textW)) / textW
  const z = Math.max(z0, Math.min(LEGEND_MAX, Math.floor(z0 * room * 2) / 2))
  const k = z / z0
  const scaled = items.map((g) => {
    let gw = g.w
    const kids = (g.k as N[]).map((c) => {
      if (!c.tx) return c
      const w = c.w * k, h = c.h * k
      gw += w - c.w
      return { ...c, w, h, tx: { ...c.tx, seg: c.tx.seg.map((sg) => ({ ...sg, z: sg.z * k, lh: sg.lh ? sg.lh * k : sg.lh })) } }
    })
    const gh = Math.max(...kids.map((c) => c.h))
    return { ...g, w: gw, h: gh, k: kids.map((c) => ({ ...c, y: (gh - c.h) / 2 })) } as N
  })
  const h = Math.max(...scaled.map((g) => g.h))
  const last = scaled.length - 1
  return {
    ...n, w: W, h, y: n.y - (h - n.h) / 2,
    k: scaled.map((g, i) => ({ ...g, x: i === 0 ? 0 : i === last ? W - g.w : g.x, y: (h - g.h) / 2 })),
  }
}
