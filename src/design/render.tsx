import { createContext, useContext, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react'
import type { DNode, Effect, Paint, Seg } from './types'

/* Renders an exported Figma layer tree. Every layer is placed at its exact Figma position and size,
   so screens match the design 1:1. Interactions are added through a `hook` that can patch a layer,
   attach event handlers, replace it with a live control, or append extra elements. */

export interface Override {
  patch?: Partial<DNode>
  props?: HTMLAttributes<HTMLDivElement> & Record<string, unknown>
  className?: string
  style?: CSSProperties
  /** Replace the layer with custom content placed in the layer's box. */
  replace?: (box: CSSProperties, n: DNode) => ReactNode
  /** Extra elements rendered inside the layer (e.g. popovers). */
  extra?: ReactNode
  /** Colour replacements for SVG icons: { '#505D56': '#FFFFFF' } */
  svgMap?: Record<string, string>
}
export type Hook = (n: DNode) => Override | undefined

interface Ctx { svgs: Record<string, string>; hook?: Hook }
const RenderCtx = createContext<Ctx>({ svgs: {} })
export const RenderProvider = RenderCtx.Provider

export const rgba = (hex: string, a = 1) => {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${+a.toFixed(3)})`
}

function backgroundOf(fills: Paint[] | undefined, w: number, h: number): CSSProperties {
  if (!fills || !fills.length) return {}
  if (fills.length === 1 && fills[0].t === 'S') return { backgroundColor: rgba(fills[0].c!, fills[0].a) }
  const img: string[] = [], size: string[] = [], pos: string[] = [], rep: string[] = []
  for (const p of [...fills].reverse()) {
    if (p.t === 'S') { const c = rgba(p.c!, p.a); img.push(`linear-gradient(${c},${c})`); size.push('100% 100%'); pos.push('0 0'); rep.push('no-repeat') }
    else if (p.t === 'I' && p.h) {
      img.push(`url(/design/${p.h}.jpg)`)
      rep.push(p.sm === 'TILE' ? 'repeat' : 'no-repeat')
      if (p.sm === 'CROP' && p.it) {
        const [[sx, , tx], [, sy, ty]] = p.it
        const bw = w / sx, bh = h / sy
        size.push(`${bw}px ${bh}px`); pos.push(`${-tx * bw}px ${-ty * bh}px`)
      } else if (p.sm === 'FIT') { size.push('contain'); pos.push('center') }
      else { size.push('cover'); pos.push('center') }
    }
  }
  if (!img.length) return {}
  return { backgroundImage: img.join(','), backgroundSize: size.join(','), backgroundPosition: pos.join(','), backgroundRepeat: rep.join(',') }
}

function shadowsOf(n: DNode): string[] {
  const out: string[] = []
  const fx: Effect[] = n.fx ?? []
  for (const e of fx) if (e.t === 'INNER_SHADOW' && e.c) out.push(`inset ${e.o?.[0] ?? 0}px ${e.o?.[1] ?? 0}px ${e.r ?? 0}px ${e.sp ?? 0}px ${rgba(e.c, e.a)}`)
  const s = n.s?.find((p) => p.t === 'S')
  if (s && n.sw && !n.sd) {
    const c = rgba(s.c!, s.a)
    if (Array.isArray(n.sw)) {
      const [t, r, b, l] = n.sw
      if (t) out.push(`inset 0 ${t}px 0 0 ${c}`)
      if (b) out.push(`inset 0 -${b}px 0 0 ${c}`)
      if (l) out.push(`inset ${l}px 0 0 0 ${c}`)
      if (r) out.push(`inset -${r}px 0 0 0 ${c}`)
    } else if (n.sa === 'OUTSIDE') out.push(`0 0 0 ${n.sw}px ${c}`)
    else if (n.sa === 'CENTER') out.push(`inset 0 0 0 ${n.sw / 2}px ${c}`, `0 0 0 ${n.sw / 2}px ${c}`)
    else out.push(`inset 0 0 0 ${n.sw}px ${c}`)
  }
  for (const e of fx) if (e.t === 'DROP_SHADOW' && e.c) out.push(`${e.o?.[0] ?? 0}px ${e.o?.[1] ?? 0}px ${e.r ?? 0}px ${e.sp ?? 0}px ${rgba(e.c, e.a)}`)
  return out
}

const radiusOf = (n: DNode): string | number | undefined => {
  if (n.el) return '50%'
  if (n.rd == null) return undefined
  return Array.isArray(n.rd) ? n.rd.map((v) => `${v}px`).join(' ') : n.rd
}

function boxOf(n: DNode, ox: number, oy: number): CSSProperties {
  if (n.m && n.rt) {
    const [[a, c, e], [b, d, f]] = n.m
    return { position: 'absolute', left: 0, top: 0, width: n.w, height: n.h, transform: `matrix(${a},${b},${c},${d},${e - ox},${f - oy})`, transformOrigin: '0 0' }
  }
  return { position: 'absolute', left: n.x - ox, top: n.y - oy, width: n.w, height: n.h }
}

const ALIGN: Record<string, CSSProperties['textAlign']> = { LEFT: 'left', CENTER: 'center', RIGHT: 'right', JUSTIFIED: 'justify' }
const VALIGN: Record<string, string> = { TOP: 'flex-start', CENTER: 'center', BOTTOM: 'flex-end' }

export function segStyle(s: Seg): CSSProperties {
  const st: CSSProperties = {
    fontFamily: `'${s.f}', Inter, system-ui, sans-serif`,
    fontWeight: s.fw,
    fontSize: s.z,
    fontStyle: /italic/i.test(s.w) ? 'italic' : undefined,
  }
  if (s.lh != null) st.lineHeight = `${s.lh}px`
  else if (s.lhp != null) st.lineHeight = `${s.lhp}%`
  if (s.lsp) st.letterSpacing = `${s.lsp / 100}em`
  else if (s.ls) st.letterSpacing = `${s.ls}px`
  if (s.d === 'UNDERLINE') st.textDecoration = 'underline'
  if (s.d === 'STRIKETHROUGH') st.textDecoration = 'line-through'
  if (s.tc === 'UPPER') st.textTransform = 'uppercase'
  if (s.tc === 'LOWER') st.textTransform = 'lowercase'
  if (s.tc === 'TITLE') st.textTransform = 'capitalize'
  const fill = s.fl?.find((p) => p.t === 'S')
  if (fill) st.color = rgba(fill.c!, fill.a)
  return st
}

/** Text layer content (spans per style run) — shared with live inputs. */
export function textStyleOf(n: DNode): CSSProperties {
  const t = n.tx!
  return t.seg.length ? segStyle(t.seg[0]) : {}
}

/** Icon-font glyphs (Font Awesome ligatures in Figma) drawn as their real vector shapes. */
const GLYPHS: Record<string, { w: number; h: number; d: string }> = {
  slack: { w: 448, h: 512, d: 'M94.12 315.1c0 25.9-21.16 47.06-47.06 47.06S0 341 0 315.1c0-25.9 21.16-47.06 47.06-47.06h47.06v47.06zm23.72 0c0-25.9 21.16-47.06 47.06-47.06s47.06 21.16 47.06 47.06v117.84c0 25.9-21.16 47.06-47.06 47.06s-47.06-21.16-47.06-47.06V315.1zm47.06-188.98c-25.9 0-47.06-21.16-47.06-47.06S139 32 164.9 32s47.06 21.16 47.06 47.06v47.06H164.9zm0 23.72c25.9 0 47.06 21.16 47.06 47.06s-21.16 47.06-47.06 47.06H47.06C21.16 243.96 0 222.8 0 196.9s21.16-47.06 47.06-47.06H164.9zm188.98 47.06c0-25.9 21.16-47.06 47.06-47.06 25.9 0 47.06 21.16 47.06 47.06s-21.16 47.06-47.06 47.06h-47.06V196.9zm-23.72 0c0 25.9-21.16 47.06-47.06 47.06-25.9 0-47.06-21.16-47.06-47.06V79.06c0-25.9 21.16-47.06 47.06-47.06 25.9 0 47.06 21.16 47.06 47.06V196.9zM283.1 385.88c25.9 0 47.06 21.16 47.06 47.06 0 25.9-21.16 47.06-47.06 47.06-25.9 0-47.06-21.16-47.06-47.06v-47.06h47.06zm0-23.72c-25.9 0-47.06-21.16-47.06-47.06 0-25.9 21.16-47.06 47.06-47.06h117.84c25.9 0 47.06 21.16 47.06 47.06 0 25.9-21.16 47.06-47.06 47.06H283.1z' },
}

function TextLayer({ n, box, ov }: { n: DNode; box: CSSProperties; ov?: Override }) {
  const t = n.tx!
  const glyph = t.seg[0]?.f?.startsWith('Font Awesome') ? GLYPHS[t.c.trim()] : undefined
  if (glyph) {
    const sz = t.seg[0].z ?? 16
    const fill = t.seg[0].fl?.find((p) => p.t === 'S')
    return (
      <div {...ov?.props} data-n={n.n} style={{ ...box, display: 'flex', justifyContent: 'center', alignItems: 'center', ...ov?.style }}>
        <svg viewBox={`0 0 ${glyph.w} ${glyph.h}`} height={sz} width={(sz * glyph.w) / glyph.h} fill={fill ? rgba(fill.c!, fill.a) : 'currentColor'}><path d={glyph.d} /></svg>
      </div>
    )
  }
  const nowrap = t.ar === 'WIDTH_AND_HEIGHT'
  const runs = t.seg.length > 1
    ? t.seg.map((s, i) => <span key={i} style={segStyle(s)}>{t.c.slice(s.s, s.e)}</span>)
    : t.c
  const base = t.seg.length ? segStyle(t.seg[0]) : {}
  const clamp: CSSProperties = t.tr ? (t.ml && t.ml > 1
    ? { display: '-webkit-box', WebkitLineClamp: t.ml, WebkitBoxOrient: 'vertical', overflow: 'hidden' }
    : { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }) : {}
  return (
    <div
      {...ov?.props}
      className={ov?.className}
      data-n={n.n}
      style={{
        ...box,
        display: 'flex', flexDirection: 'column', justifyContent: VALIGN[t.va] ?? 'flex-start',
        alignItems: nowrap ? (t.al === 'CENTER' ? 'center' : t.al === 'RIGHT' ? 'flex-end' : 'flex-start') : 'stretch',
        textAlign: ALIGN[t.al],
        opacity: n.op,
        ...ov?.style,
      }}
    >
      <div style={{ ...base, whiteSpace: nowrap ? 'pre' : 'pre-wrap', overflowWrap: nowrap ? undefined : 'break-word', ...clamp, maxWidth: nowrap ? undefined : '100%' }}>{runs}</div>
      {ov?.extra}
    </div>
  )
}

function recolor(svg: string, map?: Record<string, string>) {
  if (!map) return svg
  let out = svg
  for (const [from, to] of Object.entries(map)) out = out.split(from.toUpperCase()).join(to).split(from.toLowerCase()).join(to)
  return out
}


/** Figma exports background blur as <foreignObject> with a CSS clip-path url(); browsers render that
 * unreliably under transforms, so pull it out and apply it as a clipped backdrop-filter layer. */
const blurCache = new Map<string, { svg: string; blurs: { px: number; d: string }[] }>()
function extractBlurs(raw: string) {
  const hit = blurCache.get(raw)
  if (hit) return hit
  const blurs: { px: number; d: string }[] = []
  let svg = raw
  if (raw.includes('<foreignObject')) {
    const paths = [...raw.matchAll(/<path[^>]*data-figma-bg-blur-radius="[^"]*"[^>]*>/g)].map((m) => m[0])
    const fos = [...raw.matchAll(/<foreignObject[\s\S]*?<\/foreignObject>/g)].map((m) => m[0])
    fos.forEach((fo, i) => {
      const px = Number(/blur\(([\d.]+)px\)/.exec(fo)?.[1] ?? 0)
      const tag = paths[i]
      const d = tag && !/transform=/.test(tag) ? /\sd="([^"]+)"/.exec(tag)?.[1] : undefined
      if (px && d) blurs.push({ px, d })
      svg = svg.replace(fo, '')
    })
  }
  const out = { svg, blurs }
  blurCache.set(raw, out)
  return out
}

function SvgLayer({ n, ox, oy, ov, svgs }: { n: DNode; ox: number; oy: number; ov?: Override; svgs: Record<string, string> }) {
  const raw = svgs[n.svg!.k] ?? ''
  let bx = n.x, by = n.y
  if (n.m && n.rt) {
    const [[a, c, e], [b, d, f]] = n.m
    const xs = [e, a * n.w + e, c * n.h + e, a * n.w + c * n.h + e]
    const ys = [f, b * n.w + f, d * n.h + f, b * n.w + d * n.h + f]
    bx = Math.min(...xs); by = Math.min(...ys)
  }
  const rb = n.svg!.rb ?? [0, 0, n.w, n.h]
  const { svg: clean, blurs } = extractBlurs(raw)
  const stretchy = (n as DNode & { sx?: 1 }).sx ? clean.replace('<svg ', '<svg preserveAspectRatio="none" ') : clean
  const html = recolor(stretchy.replace(/id="([^"]+)"/g, `id="${n.svg!.k}_$1"`).replace(/url\(#([^)]+)\)/g, `url(#${n.svg!.k}_$1)`), ov?.svgMap)
  const pos: CSSProperties = { position: 'absolute', left: bx + rb[0] - ox, top: by + rb[1] - oy, width: rb[2], height: rb[3] }
  const svgEl = (
    <div
      {...ov?.props}
      className={`dsvg ${ov?.className ?? ''}`}
      data-n={n.n}
      style={{ ...pos, opacity: n.op, ...ov?.style }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
  if (!blurs.length) return svgEl
  return (
    <>
      {blurs.map((b, i) => (
        <div key={i} style={{ ...pos, clipPath: `path('${b.d}')`, pointerEvents: 'none' }}>
          <div style={{ position: 'absolute', inset: 0, backdropFilter: `blur(${b.px}px)`, WebkitBackdropFilter: `blur(${b.px}px)` } as CSSProperties} />
        </div>
      ))}
      {svgEl}
    </>
  )
}

export function DNodeView({ node, ox = 0, oy = 0, root = false }: { node: DNode; ox?: number; oy?: number; root?: boolean }) {
  const { svgs, hook } = useContext(RenderCtx)
  const ov = hook?.(node)
  const n: DNode = ov?.patch ? { ...node, ...ov.patch } : node
  if (n.hid) return null
  if (n.svg) return <SvgLayer n={n} ox={ox} oy={oy} ov={ov} svgs={svgs} />
  const box: CSSProperties = root ? { position: 'relative', width: n.w, height: n.h } : boxOf(n, ox, oy)
  if (ov?.replace) return <>{ov.replace(box, n)}</>
  if (n.tx) return <TextLayer n={n} box={box} ov={ov} />
  if (n.t === 'GROUP' || n.t === 'BOOLEAN_OPERATION') {
    // Groups have no coordinate space of their own: children use the parent frame's coordinates.
    return (
      <div {...ov?.props} className={ov?.className} data-n={n.n} style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'visible', opacity: n.op, ...ov?.style }}>
        {n.k?.map((c) => <DNodeView key={c.i} node={c} ox={ox} oy={oy} />)}
        {ov?.extra}
      </div>
    )
  }
  const sh = shadowsOf(n)
  const style: CSSProperties = {
    ...box,
    ...backgroundOf(n.f, n.w, n.h),
    borderRadius: radiusOf(n),
    boxShadow: sh.length ? sh.join(',') : undefined,
    opacity: n.op,
    overflow: n.cl ? 'hidden' : undefined,
  }
  const blur = n.fx?.find((e) => e.t === 'BACKGROUND_BLUR')
  if (blur?.r && n.f?.length) { style.backdropFilter = `blur(${blur.r / 2}px)`; (style as Record<string, unknown>).WebkitBackdropFilter = `blur(${blur.r / 2}px)` }
  const lblur = n.fx?.find((e) => e.t === 'LAYER_BLUR')
  if (lblur?.r) style.filter = `blur(${lblur.r / 2}px)`
  const dash = n.sd && n.s?.[0]?.c
  return (
    <div {...ov?.props} className={ov?.className} data-n={n.n} style={{ ...style, ...ov?.style }}>
      {dash ? <div style={{ position: 'absolute', inset: 0, border: `${typeof n.sw === 'number' ? n.sw : 1}px dashed ${rgba(n.s![0].c!, n.s![0].a)}`, borderRadius: radiusOf(n), pointerEvents: 'none' }} /> : null}
      {n.k?.map((c) => <DNodeView key={c.i} node={c} />)}
      {ov?.extra}
    </div>
  )
}
