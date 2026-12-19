import { curatedAnswer, type Msg } from './agent'
import { amount, cell, readTable, type Att } from './attach'
import { toneOf, type Viz } from './agent-viz'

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
  return { ...raw, screens: raw.screens.filter((x) => x.slug !== 'agent'), recs: raw.recs.filter((r) => r.s !== 'agent' && !/\?\s*$/.test(r.t) && !/\?\s*$/.test(r.x)) }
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
  // "TDS", "GST", "Sales" are topics, not names
  const topicWords = new Set(idx.screens.flatMap((x) => norm(`${x.title} ${x.group}`).split(' ')))
  for (const k of [...names.keys()]) if (topicWords.has(k)) names.delete(k)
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
const CHART = /\b(chart|graph|visual|visuali[sz]e|breakdown|break up|split|compare|comparison|trend|analy[sz]e|analysis|summary|summari[sz]e|at a glance|dashboard|plot)\b/i
const GREET = /^(hi|hello|hey|hai|hlo|good (morning|afternoon|evening)|namaste|namaskaram)\b/i
const THANKS = /^(thanks|thank you|thx|great|nice|super|cool)\b/i

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}₹&%\s.-]/gu, ' ').replace(/\s+/g, ' ').trim()
const stem = (w: string) => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w
const SHAPE = new Set(('biggest largest highest top maximum max smallest lowest minimum min cheapest expensive costliest count number total ' +
  'chart graph visual visualise visualize breakdown break split compare comparison trend analyse analyze analysis summary summarise summarize glance dashboard plot').split(' '))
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


/* ---- Turning rows into pictures ---- */

const LABEL_KEY = /^(customer|vendor|paid to|received from|expense|entry|document|party|account|return|deductee · pan|member|person|name|item|particulars|deductee)$/i
const AMOUNT_KEYS = ['Total', 'Amount', 'Money in', 'Money out', 'Paid / credited', 'Tax paid', 'Balance', 'Debit', 'Credit', 'Taxable', 'TDS', 'ITC']
const STATUS_KEY = /^(status|agent check|deposited|in gstr-2b|check|next step)$/i
const NOUN: Record<string, string> = {
  'accounting-sales': 'sales invoices', 'accounting-purchases': 'purchase bills', 'accounting-expenses': 'expenses', 'accounting-payments': 'payments',
  'accounting-receipts': 'receipts', 'documents-bills-and-invoices': 'documents', 'review-to-approve': 'entries waiting', 'reports-receivables': 'receivables',
  'reports-payables': 'payables', 'tax-and-compliance-tds': 'TDS deductions', 'tax-and-compliance-gst': 'GST bills', 'banking-bank-transactions': 'bank transactions',
}
const short = (n: number) => (Math.abs(n) >= 1e7 ? `₹${(n / 1e7).toFixed(2)}Cr` : Math.abs(n) >= 1e5 ? `₹${(n / 1e5).toFixed(1)}L` : rupees(n))
const screenOf = (idx: Index, slug: string) => idx.screens.find((x) => x.slug === slug)!
const tableOf = (idx: Index, slug: string) => idx.recs.filter((r) => r.s === slug && (r.p?.length ?? 0) >= 2 && !/^(page )?total\b/i.test(r.t) && !/^₹/.test(r.t))
const labelOf = (r: Rec) => ((r.p ?? []).find(([k]) => LABEL_KEY.test(k))?.[1] ?? r.t).split(' · ')[0].trim()
function amtOf(r: Rec): number | undefined {
  for (const k of AMOUNT_KEYS) { const v = r.p?.find(([kk]) => kk === k)?.[1]; const a = v ? amountOf(v) : undefined; if (a) return a }
  const all = (r.p ?? []).map(([, v]) => amountOf(v) ?? 0).filter(Boolean)
  return all.length ? Math.max(...all.map(Math.abs)) : undefined
}
const statusOf = (r: Rec) => { const v = r.p?.find(([k]) => STATUS_KEY.test(k))?.[1]?.split(' · ')[0]; return v && v !== '—' && v.length <= 24 && !/\d{3}|₹/.test(v) ? v : undefined }
const askFor = (idx: Index, label: string) => (nameList(idx).has(norm(label)) ? `Tell me about ${label}` : undefined)
/** The bits of a row worth a second line: its other parts and date, without repeating the name. */
function subOf(r: Rec, idx: Index, withScreen = false): string {
  const label = labelOf(r)
  const parts = r.t.split(' · ').filter((p) => p.trim() && p.trim() !== label).slice(0, 2)
  const date = r.p?.find(([k]) => /^(date|due|when|sent)$/i.test(k))?.[1]
  return [withScreen ? screenOf(idx, r.s).title : '', ...parts, date].filter(Boolean).join(' · ')
}
function rowCard(r: Rec, idx: Index, withScreen = false) {
  const a = amtOf(r)
  const st = statusOf(r)
  const label = labelOf(r)
  return { title: label, sub: subOf(r, idx, withScreen), amount: a ? rupees(a) : undefined, status: st, tone: st ? toneOf(st) : undefined, ask: askFor(idx, label), slug: askFor(idx, label) ? undefined : r.s }
}
/** A screen at a glance: its headline figures, who or what is biggest, and how the rows split by status or age. */
function screenViz(idx: Index, slug: string, rows?: Rec[]): Viz[] {
  const out: Viz[] = []
  const figs = idx.recs.filter((r) => r.s === slug && r.p?.length === 1 && amountOf(r.p[0][1]) !== undefined).slice(0, 4)
  if (figs.length) out.push({ kind: 'kpis', items: figs.map((r) => ({ label: (r.p![0][0] || r.t).split(' · ')[0] || 'Total', value: r.p![0][1].split(' · ')[0], sub: r.t !== r.p![0][0] ? r.t.split(' · ').slice(1).join(' · ') || undefined : undefined, tone: /overdue|late/i.test(r.t) ? 'bad' as const : undefined })) })
  const table = rows ?? tableOf(idx, slug)
  const noun = NOUN[slug] ?? screenOf(idx, slug).title.toLowerCase()
  // ageing reports: split by age bucket
  const ages = ['Current', '1–30', '31–60', '61–90', '90+']
  if (table.some((r) => r.p?.some(([k]) => k === '90+'))) {
    const sums = ages.map((k) => table.reduce((a, r) => a + (amountOf(r.p?.find(([kk]) => kk === k)?.[1] ?? '') ?? 0), 0))
    const tones = ['good', 'info', 'warn', 'bad', 'bad'] as const
    out.push({ kind: 'split', title: 'By age', items: ages.map((k, i) => ({ label: k === 'Current' ? 'Not due' : `${k} days`, value: sums[i], display: short(sums[i]), tone: tones[i] })).filter((x) => x.value > 0) })
  }
  // biggest by name
  const by = new Map<string, number>()
  for (const r of table) { const a = amtOf(r); if (a) by.set(labelOf(r), (by.get(labelOf(r)) ?? 0) + Math.abs(a)) }
  const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 6)
  if (top.length >= 2) out.push({ kind: 'bars', title: `Biggest ${noun}`, items: top.map(([label, v]) => ({ label, value: v, display: rupees(v), ask: askFor(idx, label) })) })
  // split by status
  const st = new Map<string, { n: number; a: number }>()
  for (const r of table) { const s0 = statusOf(r); if (s0 && s0 !== '—') { const e = st.get(s0) ?? { n: 0, a: 0 }; e.n++; e.a += Math.abs(amtOf(r) ?? 0); st.set(s0, e) } }
  if (st.size >= 2 && st.size <= 7) {
    out.push({ kind: 'split', title: `${noun[0].toUpperCase()}${noun.slice(1)} by status`, items: [...st].sort((a, b) => b[1].n - a[1].n).map(([label, e]) => ({ label, value: e.n, display: `${e.n}${e.a ? ` · ${short(e.a)}` : ''}`, tone: toneOf(label), ask: `How many ${noun} are ${label.toLowerCase()}?` })) })
  }
  return out
}
function chipsFor(idx: Index, slug: string): string[] {
  const noun = NOUN[slug]
  if (!noun) return []
  const st = [...new Set(tableOf(idx, slug).map(statusOf).filter((x): x is string => !!x && x !== '—' && toneOf(x) !== 'good'))].slice(0, 1)
  return [`Biggest ${noun.replace(/ waiting$/, '')}`, ...st.map((x) => `How many ${noun} are ${x.toLowerCase()}?`), `Smallest ${noun.replace(/ waiting$/, '')}`].slice(0, 3)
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
    void lines; void more
    const kpis: Viz = { kind: 'kpis', items: [
      ...(fig ? [{ label: /\bowe/i.test(t) ? 'Owes you' : fig[0] && !/^\d|·/.test(fig[0]) ? fig[0] : 'Amount', value: fig[1].split(' · ')[0], sub: screen.title }] : []),
      { label: 'Entries', value: String(ranked.length), sub: `on ${screens.length} ${screens.length === 1 ? 'screen' : 'screens'}` },
    ] }
    // its rows with amounts, as bars, when there are a few of the same kind (invoices, bills)
    const tables = new Map<string, Rec[]>()
    for (const r of ranked) if ((r.p?.length ?? 0) >= 2 && amtOf(r) && !/review history|approved|to approve/i.test(screenOf(idx, r.s).title)) tables.set(r.s, [...(tables.get(r.s) ?? []), r])
    const sameTable = [...tables.values()].sort((a, b) => b.length - a.length)[0] ?? []
    const tableTitle = sameTable[0] ? screenOf(idx, sameTable[0].s).title : screen.title
    const viz: Viz[] = [kpis]
    if (sameTable.length >= 2) viz.push({ kind: 'bars', title: `${name} on ${tableTitle}`, items: sameTable.slice(0, 5).map((r) => ({ label: r.t.split(' · ').filter((x) => !norm(x).includes(ent))[0] ?? labelOf(r), value: amtOf(r)!, display: rupees(amtOf(r)!), sub: statusOf(r) ?? subOf(r, idx), tone: statusOf(r) ? toneOf(statusOf(r)!) : undefined })) })
    viz.push({ kind: 'rows', title: 'Where it shows up', items: ranked.filter((r) => !(sameTable.length >= 2 && sameTable.slice(0, 5).includes(r))).slice(0, 5).map((r) => ({ ...rowCard(r, idx), title: screenOf(idx, r.s).title, sub: r.t.split(' · ').filter((x) => !norm(x).includes(ent)).slice(0, 2).join(' · ') || subOf(r, idx), ask: undefined, slug: r.s })) })
    return {
      from: 'agent',
      text: lead ? lead.trim() : `Here’s ${name} across your books.`,
      viz,
      link: { label: `Open ${screen.title}`, slug: screen.slug },
      chips: (ranked.some((r) => r.s === 'workspace-team-members') ? ['How is my team doing?', 'What was sent back?']
        : ranked.some((r) => r.s === 'reports-receivables') ? [`How much does ${name} owe?`, 'Who owes me the most?']
        : ranked.some((r) => r.s === 'reports-payables' || r.s === 'accounting-purchases') ? ['Biggest bill this month', 'Vendors with ITC at risk'] : ['What is due this week?']).filter((x) => norm(x) !== norm(t)),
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
      const first = sorted[0]
      const sc = screenOf(idx, first.s)
      return {
        from: 'agent',
        text: `The ${LEAST.test(t) ? 'smallest' : 'biggest'} is ${labelOf(first)} — ${rupees(amtOf(first) ?? big(first))} (${sc.title}).`,
        viz: [{ kind: 'bars', title: `${LEAST.test(t) ? 'Smallest' : 'Biggest'} ${NOUN[first.s] ?? sc.title.toLowerCase()}`, items: sorted.slice(0, 6).map((r, i) => ({ label: labelOf(r), value: amtOf(r) ?? big(r), display: rupees(amtOf(r) ?? big(r)), sub: [subOf(r, idx, r.s !== first.s), statusOf(r)].filter(Boolean).join(' · '), tone: i === 0 ? 'warn' as const : statusOf(r) && toneOf(statusOf(r)!) === 'bad' ? 'bad' as const : 'info' as const, ask: askFor(idx, labelOf(r)) })) }],
        chips: chipsFor(idx, first.s).filter((c) => !new RegExp(LEAST.test(t) ? '^Smallest' : '^Biggest').test(c)),
        link: (() => { const sc = idx.screens.find((x) => x.slug === sorted[0].s)!; return { label: `Open ${sc.title}`, slug: sc.slug } })(),
      }
    }
  }

  if (COUNT.test(t)) {
    const toks = (r: Rec) => norm(r.x).split(' ').map(stem)
    // try the screens named by the question, best first, then any screen whose rows carry the status asked about
    const cands = [...fit.filter((x) => x.f > 0).sort((a, b) => b.f - a.f).map((x) => x.slug), mainSlug]
    let home = cands[0], rows: Rec[] = []
    for (const slug of cands) {
      const table = tableOf(idx, slug)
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
      const all = tableOf(idx, home)
      const noun = NOUN[home] ?? main.title.toLowerCase()
      const statusSplit = screenViz(idx, home).filter((v) => v.kind === 'split')
      return {
        from: 'agent',
        text: `${rows.length} ${rows.length === 1 ? 'one' : 'of them'} on ${main.title}${total ? `, ${rupees(total)} in total` : ''}.`.replace(/^(\d+) one/, '$1').replace(/^1 of them/, 'Just 1'),
        viz: [
          { kind: 'kpis', items: [{ label: 'Found', value: `${rows.length} of ${all.length}`, sub: noun }, ...(total ? [{ label: 'Worth', value: rupees(total), tone: statusOf(rows[0]) ? toneOf(statusOf(rows[0])!) : undefined, sub: statusOf(rows[0]) }] : [])] },
          ...statusSplit,
          { kind: 'rows', items: rows.slice(0, 6).map((r) => rowCard(r, idx)) },
        ],
        chips: chipsFor(idx, home),
        link: { label: `Open ${main.title}`, slug: main.slug },
      }
    }
  }

  // "Show sales as a chart", "analyse expenses": the screen at a glance
  const glance = topical.find((x) => tableOf(idx, x).length >= 2 || idx.recs.some((r) => r.s === x && r.p?.length === 1)) ?? (tableOf(idx, mainSlug).length >= 2 ? mainSlug : undefined)
  if (glance && (CHART.test(t) || own.every((w) => norm(screenOf(idx, glance).title + ' ' + screenOf(idx, glance).group).split(' ').map(stem).includes(w) || (SYN[w] ?? []).some((x) => norm(screenOf(idx, glance).title).includes(x))))) {
    const sc = screenOf(idx, glance)
    const viz = screenViz(idx, glance)
    if (viz.length) return { from: 'agent', text: `Here’s ${sc.title} at a glance. Click a bar or a status to dig in.`, viz, link: { label: `Open ${sc.title}`, slug: sc.slug }, chips: chipsFor(idx, glance) }
  }

  // A question about a whole area ("receivables", "bank accounts"): its headline figures, then what stands out.
  const asksScreen = ws.some((w) => norm(`${main.title} ${main.group}`).split(' ').map(stem).includes(w))
  const figures = idx.recs.filter((r) => r.s === mainSlug && r.p?.length === 1 && amountOf(r.p[0][1]) !== undefined).slice(0, 4)
  const rest = pool.filter((r) => !figures.includes(r))
  const others = [...bySlug.keys()].filter((s) => s !== mainSlug).map((s) => idx.screens.find((x) => x.slug === s)!.title).slice(0, 3)
  const viz: Viz[] = []
  if (figures.length && asksScreen) viz.push({ kind: 'kpis', items: figures.map((r) => ({ label: (r.p![0][0] || r.t).split(' · ')[0] || 'Total', value: r.p![0][1].split(' · ')[0] })) })
  const rows = rest.slice(0, 6)
  if (rows.length) viz.push({ kind: 'rows', items: rows.map((r) => (r.p?.length ?? 0) >= 2 ? rowCard(r, idx, r.s !== mainSlug) : { title: r.t.split(' · ')[0], sub: [r.s !== mainSlug ? screenOf(idx, r.s).title : '', ...r.x.replace(r.t, '').split(' · ').filter(Boolean).slice(0, 2)].filter(Boolean).join(' · '), amount: r.p?.[0]?.[1] && amountOf(r.p[0][1]) !== undefined ? r.p[0][1].split(' · ')[0] : undefined, slug: r.s }) })
  return {
    from: 'agent',
    text: `Here’s what I found on ${main.title}${main.group !== main.title ? ` (${main.group})` : ''}.${others.length ? ` Also mentioned on ${others.join(', ')}.` : ''}`,
    viz,
    link: { label: `Open ${main.title}`, slug: main.slug },
    chips: chipsFor(idx, mainSlug),
  }
}

/** The agent's reply: a name the books know beats the written-up answers (“How much does Sahara Foods owe?”
    is about Sahara Foods, not all customers); otherwise a written-up answer when there is one, else a look-up. */
export async function agentReply(q: string): Promise<Msg> {
  const idx = await load()
  const shaped = SUPER.test(q) || LEAST.test(q) || COUNT.test(q)
  const c = shaped || entityIn(q.trim(), idx) ? undefined : curatedAnswer(q)
  // "Show the receivables chart": a chart from the screen's rows beats the written-up answer, when there is one
  if (CHART.test(q)) {
    const m = await answerFromBooks(q)
    if (!c || m.viz?.some((v) => v.kind === 'bars' || v.kind === 'split')) return m
  }
  return c ?? answerFromBooks(q)
}

/* ---- Attachments: files sent with a question ---- */

const DOC_SCREENS = ['documents-bills-and-invoices', 'documents-other-documents']
const fileName = (r: Rec) => { const p = Object.fromEntries(r.p ?? []); return (p.Document ?? p.Name ?? r.t).replace(/^(PDF|XLS|DOC|IMG|JPG|PNG) · /, '') }

/** Documents already in FinDesk, for “From FinDesk documents”. */
export async function appDocs(): Promise<{ name: string; sub: string; slug: string }[]> {
  const idx = await load()
  return idx.recs.filter((r) => DOC_SCREENS.includes(r.s) && r.p?.length).map((r) => {
    const p = Object.fromEntries(r.p!)
    return { name: fileName(r), sub: [(p.Party ?? p.Folder ?? '').split(' · ')[0], p.Amount ?? p.Date].filter(Boolean).join(' · '), slug: r.s }
  })
}

async function readSheet(a: Att, idx: Index): Promise<Msg> {
  const t = a.text ? readTable(a.text) : undefined
  if (!t) return { from: 'agent', text: `I couldn’t find rows of figures in ${a.name}. Check that it has a header row and amounts in their own column.` }
  const col = (re: RegExp) => t.numeric.find((i) => re.test(t.head[i]))
  // credit and debit columns are half empty in a statement, so find them by name
  const side = (re: RegExp) => t.head.findIndex((h, i) => re.test(h) && !/balance/i.test(h) && t.rows.some((r) => amount(cell(t, r, i)) !== undefined))
  const crI = side(/credit|deposit|money in|\bcr\b|inflow/i), drI = side(/debit|withdraw|money out|\bdr\b|outflow/i)
  const cr = crI >= 0 && drI >= 0 ? crI : undefined, dr = crI >= 0 && drI >= 0 ? drI : undefined
  const amt = col(/amount|value|total|net|sum/i) ?? t.numeric.find((i) => i !== cr && i !== dr && !/balance/i.test(t.head[i])) ?? t.numeric[0]
  const valueOf = (r: string[]) => cr !== undefined && dr !== undefined ? (amount(cell(t, r, cr)) ?? 0) - Math.abs(amount(cell(t, r, dr)) ?? 0) : amt !== undefined ? amount(cell(t, r, amt)) ?? 0 : 0
  const vals = t.rows.map((r) => ({ r, v: valueOf(r) }))
  const inSum = vals.filter((x) => x.v > 0).reduce((s, x) => s + x.v, 0)
  const outSum = vals.filter((x) => x.v < 0).reduce((s, x) => s - x.v, 0)
  const known = nameList(idx)
  const found = new Map<string, string>()
  for (const { r } of vals) { const l = norm(cell(t, r, t.label)); for (const [k, n] of known) if (k.length >= 4 && l.includes(k)) found.set(k, n) }
  const statement = a.purpose === 'statement' || (cr !== undefined && dr !== undefined)
  const top = [...vals].sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).slice(0, 6)
  const labelFor = (r: string[]) => (cell(t, r, t.label) || cell(t, r, t.date) || 'Row').slice(0, 40)
  const askOf = (r: string[]) => { const l = norm(cell(t, r, t.label)); const hit = [...found].find(([k]) => l.includes(k)); return hit ? `Tell me about ${hit[1]}` : undefined }
  const viz: Viz[] = [
    { kind: 'kpis', items: [
      { label: statement ? 'Transactions' : 'Rows', value: String(t.rows.length) },
      ...(outSum ? [{ label: 'Money in', value: short(inSum), tone: 'good' as const }, { label: 'Money out', value: short(outSum), tone: 'bad' as const }] : [{ label: 'Total', value: short(inSum) }]),
      ...(found.size ? [{ label: 'Names in your books', value: String(found.size), tone: 'info' as const }] : []),
    ] },
    { kind: 'bars', title: statement ? 'Biggest transactions' : `Biggest by ${t.head[amt ?? 0] || 'amount'}`, items: top.map(({ r, v }) => ({ label: labelFor(r), value: Math.abs(v), display: (v < 0 ? '−' : '') + rupees(Math.abs(v)), sub: cell(t, r, t.date) || undefined, tone: v < 0 ? 'bad' as const : 'good' as const, ask: askOf(r) })) },
  ]
  const names = [...found.values()]
  return {
    from: 'agent',
    text: `I read ${t.rows.length} ${statement ? 'transactions' : 'rows'} from ${a.name}.` + (names.length ? ` ${names.slice(0, 3).join(', ')}${names.length > 3 ? ' and others' : ''} also appear in your books — tap a bar to see them.` : ' None of the names match a customer or vendor in your books yet.') + '\nThe file stays in your browser; nothing was uploaded.',
    viz,
    link: statement ? { label: 'Open Reconciliation', slug: 'banking-reconciliation' } : { label: 'Open Import Data', slug: 'documents-import-data' },
    chips: [...names.slice(0, 2).map((n) => `Tell me about ${n}`), statement ? 'Reconciliation status' : 'Bank balance'].slice(0, 3),
  }
}

async function readOne(a: Att, q: string, idx: Index): Promise<Msg> {
  if (a.purpose === 'app') {
    const r = idx.recs.find((x) => DOC_SCREENS.includes(x.s) && fileName(x) === a.name)
    const p = Object.fromEntries(r?.p ?? [])
    const id = a.name.split(' · ')[0]
    if (r?.s === 'documents-bills-and-invoices') {
      const m = await answerFromBooks(q && !/^(read|check|look at) (this|it)/i.test(q) ? `${q} ${id}` : `Tell me about ${id}`)
      return { ...m, text: `${a.name} — ${(p.Party ?? '').split(' · ')[0]}, ${p.Amount ?? ''}, ${p.Status ?? ''}.\n${m.text}` }
    }
    return {
      from: 'agent', text: `${a.name} is in ${p.Folder ?? 'Other documents'}, added by ${p['Added by'] ?? 'your team'} on ${p.Date ?? '—'}.`,
      viz: [{ kind: 'rows', items: [{ title: a.name, sub: [p.Folder, p['Added by'], p.Date].filter(Boolean).join(' · '), status: p.Expiry, tone: toneOf(p.Expiry ?? ''), slug: 'documents-other-documents' }] }],
      link: { label: 'Open Other Documents', slug: 'documents-other-documents' },
    }
  }
  if (a.kind === 'sheet') return readSheet(a, idx)
  if (a.kind === 'image') return {
    from: 'agent',
    text: `I’ve got the ${a.purpose === 'bill' ? 'photo of the bill' : 'picture'} (${a.name}). I can’t read the words in photos yet, so tell me the vendor or the bill number and I’ll find it in your books.`,
    link: { label: 'Add it in Bills & Invoices', slug: 'documents-bills-and-invoices' },
    chips: ['Biggest bill this month', 'What is waiting for approval?'],
  }
  const what = a.kind === 'excel' ? 'Excel files' : a.kind === 'pdf' ? 'PDFs' : a.kind === 'doc' ? 'Word files' : 'this kind of file'
  return {
    from: 'agent',
    text: `I can’t open ${what} in the chat yet. Save the sheet as CSV and attach it again, or bring it in with Import Data, which reads Tally, Zoho, Excel and bank statements and checks every row.`,
    link: { label: 'Open Import Data', slug: 'documents-import-data' },
    chips: a.purpose === 'statement' ? ['Reconciliation status', 'Bank balance'] : ['What is waiting for approval?'],
  }
}

/** The reply to a question sent with files: one answer per file, then the question itself when it needs its own. */
export async function fileReply(q: string, files: Att[]): Promise<Msg> {
  const idx = await load()
  const parts = await Promise.all(files.map((a) => readOne(a, q, idx)))
  const unread = files.every((a) => a.kind === 'image' || (a.purpose !== 'app' && a.kind !== 'sheet'))
  if (q.trim() && unread) parts.push(await agentReply(q))
  return {
    from: 'agent',
    text: parts.map((m) => m.text).join('\n'),
    viz: parts.flatMap((m) => m.viz ?? []).slice(0, 6),
    link: parts.find((m) => m.link)?.link,
    chips: parts[parts.length - 1].chips ?? parts.find((m) => m.chips)?.chips,
  }
}
