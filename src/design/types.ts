/* Shape of the design data exported from the Figma "Design" page.
   Every layer keeps its exact position (x, y relative to its parent frame), size and styles. */

export interface Paint {
  t: string // 'S' solid, 'I' image, GRADIENT_*
  a: number // paint opacity
  c?: string // hex colour (solid)
  h?: string // image hash
  sm?: string // image scale mode
  it?: number[][] // image transform (CROP)
}

export interface Seg {
  s: number
  e: number
  f: string // font family
  w: string // font style name
  fw: number // font weight
  z: number // font size
  lh?: number // line height px
  lhp?: number // line height %
  ls?: number // letter spacing px
  lsp?: number // letter spacing %
  d?: string // decoration
  tc?: string // text case
  fl?: Paint[]
}

export interface TextData {
  c: string
  al: string
  va: string
  ar: string
  tr?: 1
  ml?: number
  seg: Seg[]
}

export interface Effect {
  t: string
  c?: string
  a?: number
  o?: [number, number]
  r?: number
  sp?: number
}

export interface DNode {
  i: string
  t: string
  n: string
  x: number
  y: number
  w: number
  h: number
  hid?: 1
  op?: number
  rt?: number
  m?: number[][]
  c?: [string, string]
  ab?: 1
  mask?: 1
  svg?: { k: string; rb?: number[] }
  f?: Paint[]
  s?: Paint[]
  sa?: string
  sw?: number | number[]
  sd?: number[]
  rd?: number | number[]
  el?: 1
  fx?: Effect[]
  tx?: TextData
  cl?: 1
  L?: { m: string; g: number; p: number[] }
  k?: DNode[]
}

export interface ScreenData {
  tree: DNode
  svgs: Record<string, string>
}
