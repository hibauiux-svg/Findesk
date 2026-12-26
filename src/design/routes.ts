import index from './data/index.json'

/* App screens from the design and how the sidebar, search and buttons reach them. */

export interface ScreenInfo { slug: string; title: string; group: string; sub: string; h: number; hidden?: boolean }

/** Screens reached from a button on another screen, not listed in the sidebar. */
const HIDDEN = new Set(['banking-bank-statement'])

export const SCREENS: ScreenInfo[] = (index as { slug: string; name: string; h: number }[])
  .filter((s) => s.name.startsWith('Manager — '))
  .map((s) => {
    const rest = s.name.replace('Manager — ', '')
    const [group, sub = ''] = rest.split(' · ')
    return { slug: s.slug, title: sub || group, group, sub, h: s.h, hidden: HIDDEN.has(s.slug) || undefined }
  })

const bySub = new Map(SCREENS.filter((s) => s.sub && !s.hidden).map((s) => [s.sub, s.slug]))
const byGroup = new Map<string, string>()
for (const s of SCREENS) if (!byGroup.has(s.group)) byGroup.set(s.group, s.slug)

export const appPath = (slug: string) => `/app/${slug}`

/** Sidebar label → screen. */
export function slugForNav(label: string): string | undefined {
  if (label === 'Transactions') return 'accounting-sales'
  return bySub.get(label) ?? byGroup.get(label)
}

/** Buttons and links whose label names a place in the app. */
const LABEL_ROUTES: [RegExp, string][] = [
  [/to approve|^review$|review entries|approve 14/i, 'review-to-approve'],
  [/invite member|^invitations$/i, 'workspace-invitations'],
  [/roles? (&|and) access|edit structure|change role/i, 'workspace-roles-and-access'],
  [/filing history/i, 'tax-and-compliance-filing-history'],
  [/see all bills|^see all bills/i, 'accounting-purchases'],
  [/manage plan|connect app|change photo/i, 'settings'],
  [/^view statement$|^bank statement/i, 'banking-bank-statement'],
  [/open in matching view|reconcil/i, 'banking-reconciliation'],
  [/^see (who|all) (owes|customers)|^receivables$/i, 'reports-receivables'],
  [/^see (all )?(vendors|bills to pay)|^payables$/i, 'reports-payables'],
  [/work status|view all$/i, 'review-work-status'],
  [/due dates|review gstr-9/i, 'tax-and-compliance-due-dates'],
  [/^details$/i, 'banking-bank-accounts'],
  [/see all groups/i, 'accounting-chart-of-accounts'],
]
export function routeForLabel(label: string): string | undefined {
  return LABEL_ROUTES.find(([re]) => re.test(label.trim()))?.[1]
}

/** Search suggestions from the top bar. */
export function searchScreens(q: string): ScreenInfo[] {
  const s = q.trim().toLowerCase()
  if (!s) return SCREENS.slice(0, 8)
  const words = s.split(/\s+/)
  const scored = SCREENS.map((sc) => {
    const hay = `${sc.title} ${sc.group} ${KEYWORDS[sc.slug] ?? ''}`.toLowerCase()
    const score = words.reduce((a, w) => a + (hay.includes(w) ? (sc.title.toLowerCase().startsWith(w) ? 3 : 1) : 0), 0)
    return { sc, score }
  })
  return scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 8).map((x) => x.sc)
}

const KEYWORDS: Record<string, string> = {
  overview: 'dashboard home payments receipts payables receivables',
  agent: 'ai assistant chat ask',
  'accounting-sales': 'invoice invoices customers revenue',
  'accounting-purchases': 'bills vendors suppliers',
  'accounting-expenses': 'spend claims reimbursement',
  'accounting-payments': 'pay vendor payments',
  'accounting-receipts': 'money received customer payments',
  'accounting-journal-entries': 'jv journals adjustments',
  'accounting-chart-of-accounts': 'ledgers accounts groups',
  'accounting-general-ledger': 'ledger statement transactions',
  'banking-bank-accounts': 'bank hdfc icici sbi',
  'banking-bank-transactions': 'statement bank feed',
  'banking-reconciliation': 'brs reconcile closing balance',
  'banking-bank-statement': 'bank statement uploaded pdf',
  'documents-bills-and-invoices': 'documents files invoices',
  'documents-receipts-and-vouchers': 'vouchers receipts',
  'documents-import-data': 'tally zoho excel csv import',
  'tax-and-compliance-gst': 'gstr itc gst returns',
  'tax-and-compliance-tds': 'tds deductions challan',
  'tax-and-compliance-due-dates': 'deadlines calendar',
  'tax-and-compliance-notices': 'notice scrutiny',
  'reports-profit-and-loss': 'p&l pnl income statement',
  'reports-balance-sheet': 'assets liabilities',
  'reports-cash-flow': 'cash',
  'reports-trial-balance': 'tb',
  'reports-receivables': 'ageing debtors customers owe',
  'reports-payables': 'creditors vendors owe',
  'workspace-team-members': 'team people users',
  'workspace-task-assignments': 'tasks assign work',
  'workspace-organisation-profile': 'company gstin pan address',
  settings: 'profile notifications security preferences',
  support: 'help contact faq',
}
