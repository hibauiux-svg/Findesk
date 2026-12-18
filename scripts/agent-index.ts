/* Builds the FinDesk Agent's knowledge from the app's own screens: every table row (with its column
   names), every headline figure and every list entry, tagged with the screen it comes from.
   Run: npx tsx scripts/agent-index.ts  (writes src/app/agent-index.json) */
import fs from 'fs'
import path from 'path'
import { annotate } from '../src/design/annotate'
import { rowPairs } from '../src/design/sheets'
import type { DNode } from '../src/design/types'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const index = JSON.parse(fs.readFileSync(path.join(root, 'src/design/data/index.json'), 'utf8')) as { slug: string; name: string }[]
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
const textsOf = (n: DNode): DNode[] => (n.hid ? [] : n.tx ? [n] : (n.k ?? []).flatMap(textsOf))
const AMOUNT = /^[−-]?\+?[−-]?₹[\d,.]+\s?[LKCr]*$|^\d+(\.\d+)?%$|^\d+ (entries|bills|invoices|days|items)$/

interface Rec { s: string; t: string; p?: [string, string][]; x: string }
const out: { screens: { slug: string; title: string; group: string }[]; recs: Rec[] } = { screens: [], recs: [] }

for (const it of index.filter((i) => i.name.startsWith('Manager — '))) {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'src/design/data/screens', it.slug + '.json'), 'utf8'))
  const [group, sub = ''] = it.name.replace('Manager — ', '').split(' · ')
  out.screens.push({ slug: it.slug, title: sub || group, group })
  const tree: DNode = { ...data.tree, k: data.tree.k?.filter((c: DNode) => c.n !== 'Menu Container' && c.n !== 'Top Bar') }
  const ann = annotate(tree)
  const seen = new Set<string>()
  const add = (r: Rec) => { const key = r.x; if (seen.has(key) || r.x.length < 4) return; seen.add(key); out.recs.push(r) }
  const inRow = new Set<string>()
  // table rows and list entries
  for (const [id, role] of ann.roles) {
    if (role.kind !== 'row') continue
    const row = ann.byId.get(id)!
    textsOf(row).forEach((t) => inRow.add(t.i))
    const { title, sub, pairs } = rowPairs(row, ann)
    const x = clean(textsOf(row).map((t) => t.tx!.c).join(' · '))
    add({ s: it.slug, t: clean(title + (sub ? ' · ' + sub : '')), p: pairs.filter(([k, v]) => k && v).map(([k, v]) => [clean(k), clean(v)]), x })
  }
  // headline figures: an amount with the label just before it
  const visit = (n: DNode) => {
    if (n.hid) return
    const kids = textsOf(n)
    if (n.k && kids.length >= 2 && kids.length <= 4 && !kids.some((t) => inRow.has(t.i))) {
      const vals = kids.map((t) => clean(t.tx!.c))
      const amt = vals.findIndex((v) => AMOUNT.test(v))
      if (amt > 0) { add({ s: it.slug, t: vals[amt - 1], p: [[vals[amt - 1], vals[amt]]], x: vals.join(' · ') }); return }
    }
    // other short blocks of text (cards, notes, alerts) are kept as plain facts
    if (n.k && kids.length >= 2 && kids.length <= 6 && n.w >= 160 && !kids.some((t) => inRow.has(t.i)) && n.k.every((c) => c.tx || !textsOf(c).length || textsOf(c).length <= 2)) {
      const x = clean(kids.map((t) => t.tx!.c).join(' · '))
      if (x.length > 24 && /[a-z]{4}/i.test(x)) { kids.forEach((t) => inRow.add(t.i)); add({ s: it.slug, t: clean(kids[0].tx!.c), x }); return }
    }
    n.k?.forEach(visit)
  }
  visit(tree)
}
fs.writeFileSync(path.join(root, 'src/app/agent-index.json'), JSON.stringify(out))
console.log(out.screens.length, 'screens', out.recs.length, 'records', Math.round(JSON.stringify(out).length / 1024) + 'KB')
