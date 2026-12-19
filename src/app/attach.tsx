import type { UI } from '../design/Interactive'
import type { DNode } from '../design/types'

/* Attachments for the FinDesk Agent: the + button in the question box opens a small menu (a file from
   the computer, a photo of a bill, a bank statement, or a document already in FinDesk). Chosen files wait
   above the box as chips and go with the next question. */

export type AttKind = 'image' | 'pdf' | 'sheet' | 'excel' | 'doc' | 'other'
export type Purpose = 'file' | 'bill' | 'statement' | 'app'
export interface Att { id: string; name: string; size: number; kind: AttKind; purpose: Purpose; url?: string; text?: string; slug?: string }

let seq = 0
const kindOf = (name: string, type: string): AttKind =>
  type.startsWith('image/') ? 'image'
    : /\.pdf$/i.test(name) || type === 'application/pdf' ? 'pdf'
    : /\.(csv|tsv|txt)$/i.test(name) || type === 'text/csv' ? 'sheet'
    : /\.(xlsx?|xlsm|ods)$/i.test(name) ? 'excel'
    : /\.(docx?|odt|rtf)$/i.test(name) ? 'doc' : 'other'

export const sizeText = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`)

const MAX = 15 * 1048576
async function toAtt(f: File, purpose: Purpose): Promise<Att> {
  const kind = kindOf(f.name, f.type)
  const a: Att = { id: `att${++seq}`, name: f.name, size: f.size, kind, purpose }
  if (kind === 'image') a.url = URL.createObjectURL(f)
  if (kind === 'sheet' && f.size < 2 * 1048576) a.text = await f.text()
  return a
}

/** Opens the browser's file picker. */
function pick(accept: string, opts: { capture?: boolean; multiple?: boolean } = {}): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.multiple = opts.multiple ?? true
    if (opts.capture) input.setAttribute('capture', 'environment')
    input.style.display = 'none'
    input.onchange = () => { resolve([...(input.files ?? [])]); input.remove() }
    document.body.appendChild(input)
    input.click()
  })
}

const ICON: Record<AttKind, string> = { image: 'IMG', pdf: 'PDF', sheet: 'CSV', excel: 'XLS', doc: 'DOC', other: 'FILE' }

/** The + menu. `docs` lists documents already in FinDesk. */
export function attachMenu(el: HTMLElement, node: DNode, ui: UI, add: (a: Att[]) => void, docs: () => Promise<{ name: string; sub: string; slug: string }[]>) {
  const take = async (files: File[], purpose: Purpose) => {
    if (!files.length) return
    const big = files.filter((f) => f.size > MAX)
    if (big.length) ui.toast(`${big[0].name} is over 15 MB — choose a smaller file`)
    const ok = files.filter((f) => f.size <= MAX).slice(0, 5)
    if (!ok.length) return
    add(await Promise.all(ok.map((f) => toAtt(f, purpose))))
  }
  ui.menu(el, node, [
    { label: 'Upload a file', hint: 'PDF, image, Excel or CSV · up to 15 MB', onPick: () => { ui.close(); void pick('.pdf,image/*,.csv,.tsv,.txt,.xlsx,.xls,.doc,.docx').then((f) => take(f, 'file')) } },
    { label: 'Photo of a bill or receipt', hint: 'Use your camera or a saved photo', onPick: () => { ui.close(); void pick('image/*', { capture: true, multiple: false }).then((f) => take(f, 'bill')) } },
    { label: 'Bank statement', hint: 'CSV or PDF from your bank', onPick: () => { ui.close(); void pick('.csv,.tsv,.txt,.pdf,.xlsx,.xls', { multiple: false }).then((f) => take(f, 'statement')) } },
    {
      label: 'From FinDesk documents', hint: 'Bills, invoices and saved files', onPick: () => {
        ui.close()
        void docs().then((list) => ui.menu(el, node, list.slice(0, 8).map((d) => ({
          label: d.name, hint: d.sub,
          onPick: () => { ui.close(); add([{ id: `att${++seq}`, name: d.name, size: 0, kind: kindOf(d.name, ''), purpose: 'app', slug: d.slug }]) },
        })), { width: 300 }))
      },
    },
  ], { width: 300 })
}

/** Files waiting to be sent, shown just above the question box. */
export function PendingChips({ files, remove, dark }: { files: Att[]; remove: (id: string) => void; dark?: boolean }) {
  if (!files.length) return null
  return (
    <div className={`att-pending${dark ? ' dark' : ''}`} onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
      {files.map((f) => (
        <span key={f.id} className="att-chip">
          {f.url ? <img src={f.url} alt="" /> : <i className={`att-ic k-${f.kind}`}>{ICON[f.kind]}</i>}
          <span className="att-name">{f.name}</span>
          <button aria-label={`Remove ${f.name}`} onClick={() => remove(f.id)}>×</button>
        </span>
      ))}
    </div>
  )
}

/** A sent file, inside the question bubble. */
export function AttCards({ files }: { files: Att[] }) {
  return (
    <div className="att-cards">
      {files.map((f) => (
        <span key={f.id} className={`att-card${f.url ? ' pic' : ''}`}>
          {f.url ? <img src={f.url} alt={f.name} /> : <i className={`att-ic k-${f.kind}`}>{ICON[f.kind]}</i>}
          {!f.url && <span><b>{f.name}</b><small>{f.purpose === 'app' ? 'From FinDesk' : sizeText(f.size)}</small></span>}
        </span>
      ))}
    </div>
  )
}

/* ---- Reading a CSV / statement ---- */

function splitCsv(line: string, sep: string): string[] {
  const out: string[] = []
  let cur = '', q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++ } else q = !q }
    else if (c === sep && !q) { out.push(cur.trim()); cur = '' }
    else cur += c
  }
  out.push(cur.trim())
  return out
}
const num = (v: string) => { const s = v.replace(/[₹,\s]|INR|Rs\.?/gi, '').replace(/^\((.*)\)$/, '-$1'); return /^-?\d+(\.\d+)?(cr|dr)?$/i.test(s) ? parseFloat(s) * (/dr$/i.test(s) ? -1 : 1) : undefined }

export interface Table { head: string[]; rows: string[][]; numeric: number[]; label: number; date: number }
export function readTable(text: string): Table | undefined {
  const lines = text.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return
  const sep = [',', '\t', ';', '|'].sort((a, b) => lines[0].split(b).length - lines[0].split(a).length)[0]
  const all = lines.map((l) => splitCsv(l, sep))
  const width = Math.max(...all.map((r) => r.length))
  // the header is the first row that is mostly words
  const hi = all.findIndex((r) => r.filter((c) => c && num(c) === undefined).length >= Math.max(2, r.length / 2))
  const head = (hi >= 0 ? all[hi] : all[0].map((_, i) => `Column ${i + 1}`)).concat(Array(width).fill('')).slice(0, width)
  const rows = all.slice(hi >= 0 ? hi + 1 : 0).filter((r) => r.some((c) => num(c) !== undefined))
  if (!rows.length) return
  const numeric = head.map((_, i) => i).filter((i) => rows.filter((r) => r[i] && num(r[i]) !== undefined).length >= rows.length * 0.6 && !/date|no\.?$|number|ref|id|code|pin|gstin|phone/i.test(head[i]))
  const date = head.findIndex((h, i) => /date/i.test(h) || rows.slice(0, 5).every((r) => /^\d{1,4}[-/. ]\w{1,3}[-/. ]\d{2,4}$/.test(r[i] ?? '')))
  const label = head.findIndex((h, i) => !numeric.includes(i) && i !== date && /narration|description|particular|details|name|party|vendor|customer|payee|remarks|item/i.test(h))
  return { head, rows, numeric, label: label >= 0 ? label : head.findIndex((_, i) => !numeric.includes(i) && i !== date), date }
}
export const cell = (t: Table, r: string[], i: number) => (i >= 0 ? r[i] ?? '' : '')
export const amount = (v: string) => num(v)
