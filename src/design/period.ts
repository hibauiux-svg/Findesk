/* What a period control (This week / This month, a month picker, FY, quarter, date range…) does to the
   numbers on a screen. The designs show one period; choosing another rescales the amounts and counts on
   the screen by a steady factor (so totals still add up), swaps the month/year names in dates, and
   rewrites the date range shown beside the control. */

export const COUNT = /\s\d{1,3}$/
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** "Today" in the designs. */
export const TODAY = { d: 16, m: 11, y: 2026 }

export interface Period {
  factor: number
  /** text rewrites applied to every text on the screen's content */
  swaps: ((s: string) => string)[]
  /** new text for the date range shown beside the control */
  range?: string
}

const plain = (l: string) => l.replace(COUNT, '').trim()
const PERIOD_TAB = /^((this|last|next|previous) (week|month|quarter|year)|custom|today|yesterday)$/i
export const isPeriodTabs = (labels: string[]) => labels.length >= 2 && labels.every((l) => PERIOD_TAB.test(plain(l)))

export const CUSTOM_RANGES = [
  { label: 'Last 7 days', range: '10 – 16 Dec 2026', days: 7 },
  { label: 'Last 14 days', range: '3 – 16 Dec 2026', days: 14 },
  { label: 'Last 30 days', range: '17 Nov – 16 Dec 2026', days: 30 },
  { label: 'This quarter', range: '1 Oct – 31 Dec 2026', days: 91 },
  { label: 'Since 1 April (this FY)', range: '1 Apr – 16 Dec 2026', days: 260 },
]

const TAB_RANGE: Record<string, [string, number]> = {
  today: ['16 Dec 2026', 1],
  yesterday: ['15 Dec 2026', 1],
  'this week': ['14 – 20 Dec 2026', 7],
  'last week': ['7 – 13 Dec 2026', 7.6],
  'previous week': ['7 – 13 Dec 2026', 7.6],
  'this month': ['1 – 31 Dec 2026', 30],
  'last month': ['1 – 30 Nov 2026', 32],
  'previous month': ['1 – 30 Nov 2026', 32],
  'this quarter': ['1 Oct – 31 Dec 2026', 91],
  'last quarter': ['1 Jul – 30 Sep 2026', 96],
  'this year': ['1 Apr – 16 Dec 2026', 260],
  'last year': ['1 Apr 2025 – 31 Mar 2026', 380],
}

/** A period tab group: `base` is the tab the design shows, `sel` the chosen one. */
export function tabPeriod(labels: string[], base: number, sel: number, custom?: string): Period {
  const was = plain(labels[base]).toLowerCase()
  const now = plain(labels[sel]).toLowerCase()
  const c = now === 'custom' ? CUSTOM_RANGES.find((r) => r.label === custom) ?? CUSTOM_RANGES[2] : undefined
  if (sel === base && !c) return { factor: 1, swaps: [] }
  const n0 = Number(labels[base].match(COUNT)?.[0] ?? 0)
  const n1 = Number(labels[sel].match(COUNT)?.[0] ?? 0)
  const days0 = TAB_RANGE[was]?.[1] ?? 30
  const days1 = c ? c.days : TAB_RANGE[now]?.[1] ?? 30
  const factor = n0 && n1 ? n1 / n0 : days1 / days0
  const range = c ? c.range : TAB_RANGE[now]?.[0]
  const past = /^(last|previous|yesterday)/.test(now)
  return { factor, range, swaps: past && /month/.test(now) ? [monthSwap(11, 10), noToday] : past ? [noToday] : [] }
}

/* ---- selects ---- */
const MONTH_WEIGHT = [1.18, 0.86, 0.94, 1.32, 1.06, 0.9, 1.12, 0.98, 1.21, 1.04, 1.08, 0.62] // Dec is only half over
const monthIdx = (s: string) => FULL.findIndex((m) => m.toLowerCase() === s.toLowerCase())
const monIdx = (s: string) => MON.findIndex((m) => m.toLowerCase() === s.slice(0, 3).toLowerCase())

/** Drops "TODAY · " / "Yesterday · " in front of dates once the view is no longer the current one. */
const noToday = (s: string) => s.replace(/^(today|yesterday)\s*·\s*/i, '')

function matchCase(word: string, like: string) {
  if (like === like.toUpperCase()) return word.toUpperCase()
  return word
}

/** December → November, Dec → Nov, DEC → NOV. */
function monthSwap(from: number, to: number) {
  const re = new RegExp(`\\b(${FULL[from]}|${MON[from]})\\b`, 'gi')
  return (s: string) => s.replace(re, (m) => matchCase(m.length > 3 ? FULL[to] : MON[to], m))
}

function yearShift(diff: number) {
  if (!diff) return (s: string) => s
  return (s: string) => s
    .replace(/\b(20\d\d)-(\d\d)\b/g, (_, a, b) => `${+a + diff}-${String((+b + diff + 100) % 100).padStart(2, '0')}`)
    .replace(/\b(20[1-3]\d)\b/g, (y) => String(+y + diff))
}

const literal = (from: string, to: string) => (s: string) => s.split(from).join(to)

/** Days covered by "1 Apr – 16 Dec 2026", "1 Dec – 16 Dec 2026", "1 Apr 2025 – 31 Mar 2026". */
function rangeDays(v: string): number | undefined {
  const m = /^(\d{1,2}) (\w{3})(?: (\d{4}))? [–-] (\d{1,2}) (\w{3}) (\d{4})/.exec(v)
  if (!m) return undefined
  const y2 = +m[6]
  const m1 = monIdx(m[2]); const m2 = monIdx(m[5])
  const y1 = m[3] ? +m[3] : m1 > m2 ? y2 - 1 : y2
  return Math.max(1, (Date.UTC(y2, m2, +m[4]) - Date.UTC(y1, m1, +m[1])) / 864e5 + 1)
}

function dateOf(v: string): number | undefined {
  const m = /^(\d{1,2}) (\w{3}) (\d{4})/.exec(v)
  return m ? Date.UTC(+m[3], monIdx(m[2]), +m[1]) : undefined
}

const QUARTERS = ['Apr – Jun', 'Jul – Sep', 'Oct – Dec', 'Jan – Mar']
const Q_WEIGHT = [0.94, 1.08, 0.71, 1] // Q3 is still running

/** What choosing `v` in a select that showed `v0` does to the screen, if it is a period control. */
export function selectPeriod(v0: string, v: string): Period | undefined {
  if (v === v0) return undefined
  let m0: RegExpExecArray | null, m1: RegExpExecArray | null
  // December 2026 → November 2026
  if ((m0 = /^(\w+) (\d{4})$/.exec(v0)) && (m1 = /^(\w+) (\d{4})$/.exec(v)) && monthIdx(m0[1]) >= 0 && monthIdx(m1[1]) >= 0) {
    const a = monthIdx(m0[1]); const b = monthIdx(m1[1])
    const current = b === TODAY.m && +m1[2] === TODAY.y
    return { factor: MONTH_WEIGHT[b] / MONTH_WEIGHT[a], swaps: [monthSwap(a, b), yearShift(+m1[2] - +m0[2]), ...(current ? [] : [noToday])] }
  }
  // FY 2026-27 → FY 2025-26
  if ((m0 = /^FY (\d{4})/.exec(v0)) && (m1 = /^FY (\d{4})/.exec(v))) {
    const diff = +m1[1] - +m0[1]
    const factor = diff === 0 ? 1 : diff < 0 ? 1.34 * Math.pow(0.88, -diff - 1) : 0.4
    return { factor, swaps: [yearShift(diff), ...(diff < 0 ? [noToday] : [])] }
  }
  // Q3 · Oct – Dec 2026 → Q2 · Jul – Sep 2026
  if ((m0 = /^Q(\d)/.exec(v0)) && (m1 = /^Q(\d)/.exec(v))) {
    const a = +m0[1] - 1; const b = +m1[1] - 1
    return { factor: Q_WEIGHT[b] / Q_WEIGHT[a], swaps: [literal(v0, v), (s) => s.replace(new RegExp(`\\bQ${a + 1}\\b`, 'g'), `Q${b + 1}`), literal(QUARTERS[a], QUARTERS[b])] }
  }
  // This week · 14–20 Dec → Next week · 21–27 Dec
  if (/week/i.test(v0) && /week/i.test(v)) {
    const r0 = v0.split('·')[1]?.trim(); const r1 = v.split('·')[1]?.trim()
    const factor = /^next/i.test(v) ? 0.72 : /^last/i.test(v) ? 1.12 : 1
    return { factor, swaps: r0 && r1 ? [literal(r0, r1)] : [] }
  }
  // Next 90 days → Next 30 days
  if ((m0 = /^next (\d+) days/i.exec(v0)) && (m1 = /^next (\d+) days/i.exec(v))) return { factor: Math.pow(+m1[1] / +m0[1], 0.6), swaps: [] }
  if (/^next \d+ days/i.test(v0)) return { factor: /quarter/i.test(v) ? 0.95 : 2.1, swaps: [] }
  // 1 Apr – 16 Dec 2026 → 1 Dec – 16 Dec 2026 (also "1 April – 16 December 2026" in report titles)
  const d0 = rangeDays(v0); const d1 = rangeDays(v)
  if (d0 && d1) return { factor: d1 / d0, swaps: [literal(v0, v), literal(long(v0), long(v))] }
  // As on 16 Dec 2026 → 30 Nov 2026 (balances a little lower the further back)
  const t0 = dateOf(v0); const t1 = dateOf(v)
  if (t0 && t1) {
    const a = v0.replace(/ \(.*\)$/, ''); const b = v.replace(/ \(.*\)$/, '')
    return { factor: Math.max(0.55, 1 - ((t0 - t1) / 864e5) * 0.0016), swaps: [literal(a, b), literal(long(a), long(b)), noToday] }
  }
  // Ageing buckets 0 · 30 · 60 · 90 days → 0 · 15 · 30 · 45 days: the column names follow
  const b0 = buckets(v0); const b1 = buckets(v)
  if (b0 && b1) {
    const names = (b: number[]) => [`1–${b[0]}`, `${b[0] + 1}–${b[1]}`, `${b[1] + 1}–${b[2]}`, `${b[2]}+`]
    const from = names(b0); const to = names(b1)
    const re = new RegExp(`(?<![\\d–])(${from.map((x) => x.replace('+', '\\+')).join('|')})(?![\\d–])`, 'g')
    return { factor: 1, swaps: [(t) => t.replace(re, (m) => to[from.indexOf(m)])] }
  }
  // Compare with: the comparison column is named after it
  if (/^same period last year$/i.test(v0) && /previous period|budget/i.test(v)) {
    const name = /budget/i.test(v) ? 'Budget' : 'Last period'
    return { factor: 1, swaps: [(t) => (t === 'Last year' ? name : t), (t) => t.replace(/the same period (last year|of FY [\d-]+)/, /budget/i.test(v) ? 'the budget' : 'the previous period')] }
  }
  if (/^accrual$/i.test(v0) && /cash/i.test(v)) return { factor: 0.93, swaps: [] }
  if (/cash/i.test(v0) && /^accrual$/i.test(v)) return { factor: 1 / 0.93, swaps: [] }
  return undefined
}

const long = (v: string) => v.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, (m) => FULL[monIdx(m)])
function buckets(v: string): number[] | undefined {
  const m = /^0 · (\d+) · (\d+) · (\d+) days$/.exec(v)
  return m ? [+m[1], +m[2], +m[3]] : undefined
}

/** Choosing another account in a row of account cards: the detail below follows it (name, number, balance). */
export function switchPeriod(was: string[], now: string[]): Period {
  const swaps: ((s: string) => string)[] = []
  // the chosen card's own figures replace the old card's, one for one (books, bank, difference …)
  const rupees = (t: string[]) => t.flatMap((x) => x.match(/[−-]?₹\s?[\d,]+(?:\.\d+)?/g) ?? [])
  const ra = rupees(was); const rb = rupees(now)
  const pairs = ra.map((x, i) => [x, rb[i] ?? '—'] as const).filter(([x, y]) => x !== y)
  if (pairs.length) {
    const re = new RegExp(pairs.map(([x]) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g')
    swaps.push((s) => s.replace(re, (m) => pairs.find(([x]) => x === m)![1]))
  }
  const four = (t: string[]) => t.join(' ').match(/(?:••+\s*)+(\d{4})/)?.[1]
  const fa = four(was); const fb = four(now)
  if (fa && fb && fa !== fb) swaps.push((s) => s.split(fa).join(fb))
  const nameOf = (t: string[]) => t.find((x) => /[a-z]/i.test(x) && !/₹|%|^\d/.test(x) && x.length >= 3)
  const na = nameOf(was)?.split(/\s|••/)[0]; const nb = nameOf(now)?.split(/\s|••/)[0]
  if (na && nb && na !== nb) swaps.push((s) => s.replace(new RegExp(`\\b${na}\\b`, 'g'), nb))
  return { factor: 1, swaps }
}

/** Options in a period picker that lie in the future (no data yet) are left out. */
export function notFuture(o: string): boolean {
  const m = /^(\w+) (\d{4})$/.exec(o)
  if (m && monthIdx(m[1]) >= 0) return +m[2] < TODAY.y || (+m[2] === TODAY.y && monthIdx(m[1]) <= TODAY.m)
  const q = /^Q(\d) · \w{3} – \w{3} (\d{4})/.exec(o)
  if (q) return !(+q[1] === 4 && +q[2] > TODAY.y)
  return true
}

/* ---- rescaling numbers ---- */
const inr = (v: number, dec: number) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v)
const NOUNS = 'invoices?|bills?|entries|entry|vouchers?|slips?|claims?|deductions?|vendors?|customers?|receipts?|transactions?|items?|documents?|payments?|tasks?|returns?|challans?|files?|rows?|employees?|notices?|journals?|expenses?|reviews?|approvals?|lines?|ledgers?|accounts?|parties|records?|photos?|copies|uploads?'
const RUPEE = /([−-])?₹\s?(\d[\d,]*(?:\.\d+)?)(\s?(?:L|Cr|K|lakh|crore)\b)?/g
const OF = /(?<!(?:step|page|Step|Page) )\b(\d{1,5}) of (\d{1,5})\b(?! (?:days?|months?))/g
const NOUN = new RegExp(`(?<![\\d,.₹•-])\\b(\\d{1,5})(\\s+)(?=(?:${NOUNS})\\b)`, 'g')

const count = (n: number, f: number) => (n === 0 ? 0 : Math.max(1, Math.round(n * f)))

export function scaleText(s: string, f: number): string {
  if (f === 1) return s
  // words quoted from someone ("3 receipts missing") stay as they were said
  return s.split(/(“[^”]*”|"[^"]*")/).map((part, i) => (i % 2 ? part : scalePart(part, f))).join('')
}

function scalePart(s: string, f: number): string {
  return s
    .replace(RUPEE, (m, sign = '', num: string, suf = '') => {
      const v = parseFloat(num.replace(/,/g, ''))
      if (!v) return m
      const dec = (num.split('.')[1] ?? '').length
      const space = /₹\s/.test(m) ? ' ' : ''
      return suf ? `${sign}₹${space}${(v * f).toFixed(dec)}${suf}` : `${sign}₹${space}${inr(v * f, dec ? 2 : 0)}`
    })
    .replace(OF, (_, a: string, b: string) => {
      const B = count(+b, f)
      const A = +a === +b ? B : Math.min(count(+a, f), B)
      return `${A} of ${B}`
    })
    .replace(NOUN, (_, n: string, sp: string) => `${count(+n, f)}${sp}`)
}

/** Rewrites a text's content segment by segment so its styling stays where it was. */
export function mapSegments<T extends { c: string; seg: { s: number; e: number }[] }>(tx: T, fn: (s: string) => string): T | undefined {
  const segs = [...tx.seg].sort((a, b) => a.s - b.s)
  let c = ''; let changed = false
  const out = segs.map((sg) => {
    const part = tx.c.slice(sg.s, sg.e)
    const np = fn(part)
    if (np !== part) changed = true
    const s = c.length; c += np
    return { ...sg, s, e: c.length }
  })
  const tail = segs.length ? tx.c.slice(segs[segs.length - 1].e) : tx.c
  if (!segs.length) { const n = fn(tail); return n === tail ? undefined : { ...tx, c: n } }
  c += tail
  return changed ? { ...tx, c, seg: out } : undefined
}
