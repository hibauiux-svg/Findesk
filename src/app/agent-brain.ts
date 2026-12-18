import { curatedAnswer, type Msg } from './agent'

/* How the FinDesk Agent answers anything: it looks the question up in everything the app shows (every table
   row, figure and note on every screen — built by scripts/agent-index.ts) and replies from what it finds,
   with a link to the screen it came from. The hand-written answers in agent.tsx cover the big questions;
   this covers the rest: a customer, a vendor, an invoice, a person, a status, "the biggest bill", "how many". */

interface Rec { s: string; t: string; p?: [string, string][]; x: string }
interface Index { screens: { slug: string; title: string; group: string }[]; recs: Rec[] }

let loading: Promise<Index> | undefined
const load = () => (loading ??= import('./agent-index.json').then((m) => {
  const raw = m.default as unknown as Index
  // suggestion chips ("What’s due this week?") are questions, not facts
  return { ...raw, recs: raw.recs.filter((r) => !/\?\s*$/.test(r.t) && !/\?\s*$/.test(r.x)) }
}))

/** Names the books know: customers, vendors, people, banks — and ids like INV-2026-1184 or KF/2302. */
let names: Map<string, string> | undefined
function nameList(idx: Index): Map<string, string> {
  if (names) return names
  names = new Map()
  const add = (v: string) => { const n = v.split(' · ')[0].replace(/\s*\(.*\)$/, '').trim(); if (n.length >= 3 && /[a-z]/i.test(n) && !/^\d/.test(n)) names!.set(norm(n), n) }
  for (const r of idx.recs) {
    for (const [k, v] of r.p ?? []) if (/^(customer|vendor|member|party|paid to|received from|team members?|employee|deductee|person|name|from|to)$/i.test(k)) add(v)
    for (const id of r.x.match(/\b[A-Z]{2,5}[-/]\d[\w/-]*|\b[A-Z]{2,4}-\d{4}-\d{3,4}\b/g) ?? []) names.set(norm(id), id)
    for (const b of r.x.match(/\b(HDFC|ICICI|SBI)\b/g) ?? []) names.set(norm(b), b)
  }
  return names
}
export const preloadAgentIndex = () => { void load() }

const STOP = new Set(('a an the is are was were be been am do does did done have has had i me my mine we our us you your it its this that these ' +
  'those of for in on at to from by with and or not no please can could would should will shall may might tell show give list find get ' +
  'what whats what’s which who whom whose how why when where there here any all some much many about into than then so just also me ' +
  'let lets let’s need want know see check look up out more most less least does doing go going one ones thing things like kindly okay ok').split(' '))
const SUPER = /\b(biggest|largest|highest|top|maximum|max|most expensive|costliest)\b/i
const LEAST = /\b(smallest|lowest|least|minimum|min|cheapest)\b/i
const COUNT = /\b(how many|count|number of)\b/i
const GREET = /^(hi|hello|hey|hai|hlo|good (morning|afternoon|evening)|namaste|namaskaram)\b/i
const THANKS = /^(thanks|thank you|thx|great|nice|super|cool)\b/i

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}₹&%\s.-]/gu, ' ').replace(/\s+/g, ' ').trim()
const stem = (w: string) => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w
const SHAPE = new Set('biggest largest highest top maximum max smallest lowest minimum min cheapest expensive costliest count number total'.split(' '))
const words = (s: string) => norm(s).split(' ').filter((w) => w && !STOP.has(w) && !SHAPE.has(w)).map(stem)
// everyday words → the words the books use
const SYN: Record<string, string[]> = {
  owe: ['receivable', 'outstanding', 'due'], owes: ['receivable', 'outstanding'], customer: ['receivable', 'sales'], bill: ['purchase', 'vendor'],
  invoice: ['sales', 'customer'], vendor: ['purchase', 'payable'], supplier: ['vendor', 'purchase'], pay: ['payment', 'payable'], paid: ['payment'],
  spend: ['expense'], spent: ['expense'], cost: ['expense'], salary: ['salaries', 'payroll'], staff: ['team', 'member'], employee: ['team', 'member'],
  balance: ['bank', 'balance'], profit: ['p&l', 'net'], loss: ['p&l'], tax: ['gst', 'tds'], late: ['overdue'], pending: ['waiting'],
}
const expand = (ws: string[]) => [...new Set(ws.flatMap((w) => [w, ...(SYN[w] ?? [])]))]

/** "₹1,26,000" → 126000, "₹51.1L" → 5110000, "−₹8,40,000" → -840000 */
export function amountOf(v: string): number | undefined {
  const m = /([−-])?\s?₹\s?([\d,]+(?:\.\d+)?)\s?(L|Cr|K)?/.exec(v)
  if (!m) return undefined
  const n = Number(m[2].replace(/,/g, '')) * (m[3] === 'Cr' ? 1e7 : m[3] === 'L' ? 1e5 : m[3] === 'K' ? 1e3 : 1)
  return m[1] ? -n : n
}
const rupees = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')

function line(r: Rec, idx: Index, skip?: string): string {
  const where = idx.screens.find((s) => s.slug === r.s)?.title ?? ''
  const head0 = r.t.split(' · ')[0]
  const pairs = (r.p ?? []).filter(([k, v]) => k && v && v !== '—' && v !== '----' && k.length <= 24 && !/[\d₹·]/.test(k) && !v.startsWith(head0) && !r.t.startsWith(v.split(' · ')[0]))
  const body = pairs.length ? pairs.slice(0, 5).map(([k, v]) => `${k} ${v}`).join(' · ') : r.x.replace(r.t, '').replace(/^\s*·\s*/, '')
  const head = skip && r.t.toLowerCase().startsWith(skip) ? '' : r.t
  return `• ${where ? where + ' — ' : ''}${[head, body].filter(Boolean).join(': ')}`.slice(0, 200).replace(/ ·[^·]*$/, (m) => (m.length < 200 ? m : ''))
}

function score(r: Rec, ws: string[], idx: Index): number {
  const screen = idx.screens.find((s) => s.slug === r.s)!
  const hay = norm(`${r.x} ${screen.title} ${screen.group}`)
  const toks = new Set(hay.split(' ').map(stem))
  let s = 0
  for (const w of ws) {
    if (toks.has(w)) s += w.length > 3 ? 2 : 1
    else if (w.length >= 4 && hay.includes(w)) s += 1
  }
  if (ws.length && ws.every((w) => hay.includes(w))) s += 2
  return s
}

/** The customer, vendor, person, bank or document the question names, if any. */
function entityIn(q: string, idx: Index): string | undefined {
  const known = nameList(idx)
  const raw = norm(q).split(' ').filter(Boolean)
  for (let n = Math.min(4, raw.length); n >= 1; n--) {
    for (let i = 0; i + n <= raw.length; i++) {
      const phrase = raw.slice(i, i + n).join(' ')
      if (n === 1 && (STOP.has(phrase) || phrase.length < 3)) continue
      if (known.has(phrase)) return phrase
      // a full name from its first part: "Sahara" → Sahara Foods, "Meera" → Meera Suresh (only when it's unique)
      const starts = [...known.keys()].filter((k) => k.startsWith(phrase + ' ') || k === phrase)
      if (phrase.length >= 4 && starts.length === 1) return starts[0]
    }
  }
}

export async function answerFromBooks(q: string): Promise<Msg> {
  const t = q.trim()
  if (GREET.test(t)) return { from: 'agent', text: 'Hello! I can look up anything in your books — a customer, a vendor, an invoice, someone on your team, what’s due or what’s waiting. What would you like to know?' }
  if (THANKS.test(t) && t.split(/\s+/).length <= 4) return { from: 'agent', text: 'Happy to help. Ask me anything else about your books.' }
  const idx = await load()

  // 1. Something specific by name
  const ent = entityIn(t, idx)
  if (ent) {
    const hits = idx.recs.filter((r) => norm(r.x).includes(ent))
    const own = words(t).filter((w) => !ent.includes(w))
    const ws = expand(own)
    const wantsAmount = /how much|balance|amount|total|owe|value|worth/i.test(t)
    const hasAmt = (r: Rec) => (r.p ?? []).some(([, v]) => amountOf(v) !== undefined)
    const ranked = hits.map((r) => ({ r, s: score(r, ws, idx) + score(r, own, idx) + (wantsAmount && hasAmt(r) ? 2 : 0) })).sort((a, b) => b.s - a.s).map((h) => h.r)
    const name = nameList(idx).get(ent) ?? ent
    const top = ranked[0]
    const screens = [...new Set(ranked.map((r) => r.s))]
    const lines = ranked.slice(0, 5).map((r) => line(r, idx))
    const more = ranked.length > 5 ? `\n\n…and ${ranked.length - 5} more.` : ''
    const screen = idx.screens.find((s) => s.slug === top.s)!
    // "How much…": the figure first, then the detail
    const fig = wantsAmount && hasAmt(top) ? (top.p ?? []).filter(([, v]) => amountOf(v) !== undefined).pop() : undefined
    const lead = fig && /\bowe/i.test(t) ? `${name} owes you ${fig[1]} (${screen.title}).\n\n` : fig ? `${name} — ${fig[0] && !/^\d/.test(fig[0]) ? fig[0].toLowerCase() + ' ' : ''}${fig[1]} (${screen.title}).\n\n` : ''
    return {
      from: 'agent',
      text: `${lead}Here’s what your books show for ${name} (${ranked.length} ${ranked.length === 1 ? 'entry' : 'entries'} on ${screens.length} ${screens.length === 1 ? 'screen' : 'screens'}):\n\n${lines.join('\n')}${more}`,
      link: { label: `Open ${screen.title}`, slug: screen.slug },
    }
  }

  // 2. A topic, a status or a figure
  const ws = expand(words(t))
  if (!ws.length) return { from: 'agent', text: 'Could you tell me a bit more? For example a customer or vendor name, an invoice number, a tax (GST, TDS) or a status like overdue or waiting for approval.' }
  const scored = idx.recs.map((r) => ({ r, s: score(r, ws, idx) })).filter((h) => h.s > 0).sort((a, b) => b.s - a.s)
  if (!scored.length) {
    return { from: 'agent', text: `I couldn’t find anything about “${t}” in your books. I can look up customers, vendors, invoices and bills, payments and receipts, bank accounts, GST and TDS, due dates, reports and your team — try a name or an invoice number.` }
  }
  const best = scored[0].s
  let pool = scored.filter((h) => h.s >= Math.max(1, best - 1)).map((h) => h.r)
  // the screen most of the best matches come from
  const bySlug = new Map<string, number>()
  pool.forEach((r) => bySlug.set(r.s, (bySlug.get(r.s) ?? 0) + 1))
  const mainSlug = [...bySlug].sort((a, b) => b[1] - a[1])[0][0]
  const main = idx.screens.find((s) => s.slug === mainSlug)!

  // the screens the question is about by name ("bill" → Purchases, "receipt" → Receipts)
  const own = words(t)
  const fit = idx.screens.map((sc) => {
    const n = norm(sc.title).split(' ').map(stem)
    return { slug: sc.slug, f: own.filter((w) => n.includes(w)).length + 2 * own.flatMap((w) => SYN[w] ?? []).filter((w) => n.includes(w)).length }
  })
  const bestFit = Math.max(0, ...fit.map((x) => x.f))
  const topical = bestFit ? fit.filter((x) => x.f === bestFit).map((x) => x.slug) : []

  if (SUPER.test(t) || LEAST.test(t)) {
    const big = (r: Rec) => Math.max(...[...(r.p ?? []).map(([, v]) => v), r.x].map((v) => Math.abs(amountOf(v) ?? 0)))
    // the screens the question is about ("bill" → Purchases, "receipt" → Receipts), else the best matches
    const base = topical.length ? idx.recs.filter((r) => topical.includes(r.s)) : pool
    const withAmt = base.filter((r) => (r.p?.length ?? 0) >= 2 && big(r) > 0 && !/total/i.test(r.t))
    if (withAmt.length) {
      const sorted = withAmt.sort((a, b) => (LEAST.test(t) ? big(a) - big(b) : big(b) - big(a)))
      return {
        from: 'agent',
        text: `${LEAST.test(t) ? 'Smallest' : 'Largest'} first:\n\n${sorted.slice(0, 4).map((r) => line(r, idx)).join('\n')}`,
        link: (() => { const sc = idx.screens.find((x) => x.slug === sorted[0].s)!; return { label: `Open ${sc.title}`, slug: sc.slug } })(),
      }
    }
  }

  if (COUNT.test(t)) {
    const toks = (r: Rec) => norm(r.x).split(' ').map(stem)
    const tableOf = (slug: string) => idx.recs.filter((r) => r.s === slug && (r.p?.length ?? 0) >= 2 && !/^page total/i.test(r.t))
    // try the screens named by the question, best first, then any screen whose rows carry the status asked about
    const cands = [...fit.filter((x) => x.f > 0).sort((a, b) => b.f - a.f).map((x) => x.slug), mainSlug]
    let home = cands[0], rows: Rec[] = []
    for (const slug of cands) {
      const table = tableOf(slug)
      if (!table.length) continue
      const title = norm(idx.screens.find((x) => x.slug === slug)!.title).split(' ').map(stem)
      const wanted = own.filter((w) => !title.includes(w) && !(SYN[w] ?? []).some((x) => title.includes(x)))
      // words that pick out some of the rows ("overdue", "Kerala"); words no row has ("invoices") don't filter
      const picks = wanted.filter((w) => table.some((r) => toks(r).includes(w)))
      if (wanted.length && !picks.length && slug !== mainSlug) continue
      home = slug
      rows = table.filter((r) => picks.every((w) => toks(r).includes(w)))
      break
    }
    const main = idx.screens.find((x) => x.slug === home)!
    // "not matched" / "unpaid" must not count the matched or paid ones, and the other way round
    const neg = /\b(?:not|un)\s?(\w+)/i.exec(t)?.[1]?.toLowerCase()
    const status = neg ?? own.find((w) => !norm(main.title).includes(w) && rows.some((r) => norm(r.x).includes(`not ${w}`) || norm(r.x).includes(`un${w}`)))
    if (status) {
      const isNeg = (r: Rec) => new RegExp(`\\b(not ${status}|un${status})`).test(norm(r.x))
      for (let i = rows.length - 1; i >= 0; i--) if (isNeg(rows[i]) !== !!neg) rows.splice(i, 1)
    }
    if (rows.length) {
      const total = rows.reduce((a, r) => a + (amountOf(r.p!.find(([k]) => /total|amount/i.test(k))?.[1] ?? '') ?? 0), 0)
      return {
        from: 'agent',
        text: `${rows.length} on the ${main.title} screen${total ? `, ${rupees(total)} in total` : ''}:\n\n${rows.slice(0, 6).map((r) => line(r, idx)).join('\n')}${rows.length > 6 ? `\n\n…and ${rows.length - 6} more.` : ''}`,
        link: { label: `Open ${main.title}`, slug: main.slug },
      }
    }
  }

  // A question about a whole area ("receivables", "bank accounts"): its headline figures, then what stands out.
  const asksScreen = ws.some((w) => norm(`${main.title} ${main.group}`).split(' ').map(stem).includes(w))
  const figures = idx.recs.filter((r) => r.s === mainSlug && r.p?.length === 1 && amountOf(r.p[0][1]) !== undefined).slice(0, 4)
  const lines = (asksScreen && figures.length ? [...figures, ...pool.filter((r) => !figures.includes(r))] : pool).slice(0, 6)
  const others = [...bySlug.keys()].filter((s) => s !== mainSlug).map((s) => idx.screens.find((x) => x.slug === s)!.title).slice(0, 3)
  return {
    from: 'agent',
    text: `From ${main.title}${main.group !== main.title ? ` (${main.group})` : ''}:\n\n${lines.map((r) => line(r, idx)).join('\n')}${others.length ? `\n\nAlso mentioned on ${others.join(', ')}.` : ''}`,
    link: { label: `Open ${main.title}`, slug: main.slug },
  }
}

/** The agent's reply: a name the books know beats the written-up answers (“How much does Sahara Foods owe?”
    is about Sahara Foods, not all customers); otherwise a written-up answer when there is one, else a look-up. */
export async function agentReply(q: string): Promise<Msg> {
  const idx = await load()
  const shaped = SUPER.test(q) || LEAST.test(q) || COUNT.test(q)
  if (!shaped && !entityIn(q.trim(), idx)) { const c = curatedAnswer(q); if (c) return c }
  return answerFromBooks(q)
}
