/* Choices shown when a select in the design is opened. Picked from the field's label or current value. */

const MONTHS = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March']
const PEOPLE = ['Priya Nair · Manager', 'Alvi Thomas · Team lead', 'Rahul Kumar · Accountant', 'Anu Joseph · Accountant', 'Meera Suresh · Accounts assistant', 'Joel Mathew · Accounts assistant']
const FIRST = ['Priya', 'Alvi', 'Rahul', 'Anu', 'Meera', 'Joel']

export function optionsFor(value: string, label = ''): string[] {
  const v = value.trim()
  const l = label.toLowerCase()
  const both = `${l} ${v.toLowerCase()}`
  const withValue = (list: string[]) => (list.includes(v) || /^select/i.test(v) ? list : [v, ...list])

  if (/organization type|select type/.test(both)) return ['Private limited company', 'Public limited company', 'LLP', 'Partnership firm', 'Sole proprietorship', 'Trust / NGO']
  if (/industry/.test(both)) return ['Wholesale trade', 'Retail', 'Manufacturing', 'Textiles', 'Professional services', 'IT and software', 'Healthcare', 'Construction', 'Hospitality', 'Other']
  if (/country/.test(both)) return ['India', 'United Arab Emirates', 'Singapore', 'United Kingdom', 'United States']
  if (/state/.test(l) || /select state/.test(both)) return ['Kerala', 'Karnataka', 'Tamil Nadu', 'Maharashtra', 'Delhi', 'Gujarat', 'Telangana', 'West Bengal']
  if (/currency|indian rupee/.test(both)) return ['INR Indian Rupee', 'USD US Dollar', 'AED UAE Dirham', 'SGD Singapore Dollar', 'GBP British Pound']
  if (/financial year|april \d+ - march/.test(both)) return ['April 25 - March 26', 'April 26 - March 27', 'January - December 2026']
  if (/^fy /i.test(v)) return ['FY 2024-25', 'FY 2025-26', 'FY 2026-27']
  if (/position|accountant|team head|accounts assistant|auditor|^manager/i.test(both) && !/·/.test(v)) return withValue(['Accountant', 'Team head', 'Accounts assistant', 'Auditor', 'CA'])
  if (/role/.test(both)) return ['All roles', 'Manager', 'Team lead', 'Accountant', 'Accounts assistant', 'Auditor']
  if (/^(alvi|meera|joel|rahul|anu|priya)/i.test(v) && /·/.test(v)) return withValue(PEOPLE)
  if (FIRST.includes(v)) return ['Everyone', ...FIRST] // a person filter that was set from "Everyone"
  if (/^(alvi|meera|joel|rahul|anu|priya)/i.test(v)) return withValue(PEOPLE.map((p) => p.split(' · ')[0]))
  if (/everyone|anyone|prepared by/.test(both)) return v.startsWith('Prepared by') ? ['Prepared by: Anyone', ...FIRST.map((f) => `Prepared by: ${f}`)] : withValue(['Everyone', ...FIRST])
  if (/bank|hdfc|icici/.test(both)) return withValue(['All banks', 'HDFC ••4521', 'ICICI ••8830', 'SBI OD ••6617', 'Card ••1102'])
  if (/categor/.test(both)) return ['All categories', 'Rent', 'Utilities', 'Travel', 'Professional fees', 'Salaries', 'Office supplies']
  if (/all types/.test(both)) return ['All types', 'Sales', 'Purchases', 'Expenses', 'Payments', 'Receipts', 'Journals']
  if (/all actions/.test(both)) return ['All actions', 'Approved', 'Sent back', 'Rejected', 'Fixed']
  if (/sections/.test(both)) return ['All sections', '192 · Salaries', '194C · Contractors', '194I · Rent', '194J · Professional', '194Q · Goods']
  if (/^q\d/i.test(v)) return ['Q1 · Apr – Jun 2026', 'Q2 · Jul – Sep 2026', 'Q3 · Oct – Dec 2026', 'Q4 · Jan – Mar 2027']
  if (/week/.test(both)) return withValue(['This week · 14–20 Dec', 'Next week · 21–27 Dec', 'Last week · 7–13 Dec'])
  if (/next \d+ days/.test(both)) return ['Next 30 days', 'Next 90 days', 'This quarter', 'This financial year']
  if (/in \d+ days/.test(both)) return ['In 3 days · 19 Dec', 'In 7 days · 23 Dec', 'In 14 days · 30 Dec', 'In 30 days · 15 Jan']
  if (/^(january|february|march|april|may|june|july|august|september|october|november|december)( \d{4})?$/i.test(v)) {
    const [m, y] = v.split(' ')
    if (!y) return MONTHS
    const late = MONTHS.indexOf(m[0].toUpperCase() + m.slice(1).toLowerCase()) >= 9 // Jan–Mar belong to the year before's FY
    const fy = Number(y) - (late ? 1 : 0)
    return MONTHS.map((mm, i) => `${mm} ${i >= 9 ? fy + 1 : fy}`)
  }
  if (/\d+ \w{3} \d{4}/.test(v) && /–|-/.test(v)) return withValue(['1 Apr – 16 Dec 2026', '1 Dec – 16 Dec 2026', '1 Oct – 16 Dec 2026', '1 Apr 2025 – 31 Mar 2026'])
  if (/^\d+ \w{3} \d{4}/.test(v)) return withValue(['16 Dec 2026', '30 Nov 2026', '31 Oct 2026', '30 Sep 2026', '31 Mar 2026 (last year end)'])
  if (/same period|last year|^none$/i.test(v)) return withValue(['None', 'Same period last year', 'Previous period', 'Budget'])
  if (/summary|detailed/i.test(v)) return withValue(['Summary', 'Detailed', 'Monthly columns'])
  if (/accrual|cash basis/i.test(v)) return withValue(['Accrual', 'Cash basis'])
  if (/schedule iii|vertical|horizontal/i.test(v)) return withValue(['Schedule III', 'Vertical', 'Horizontal'])
  if (/indirect|direct/i.test(v)) return withValue(['Indirect', 'Direct'])
  if (/by activity|by month/i.test(v)) return withValue(['By activity', 'By month', 'By bank account'])
  if (/due date|invoice date/i.test(v)) return withValue(['Due date', 'Invoice date'])
  if (/days$/i.test(v) && /·/.test(v)) return withValue(['0 · 30 · 60 · 90 days', '0 · 15 · 30 · 45 days', '0 · 45 · 90 · 180 days'])
  if (/^all · \d+/i.test(v)) return withValue([v, 'Overdue only', 'Above ₹1 lakh'])
  if (/ledger-wise|group-wise/i.test(v)) return withValue(['Ledger-wise', 'Group-wise'])
  if (/account type|^current asset|asset|liabilit|expense|income/i.test(v)) return withValue(['Current asset', 'Fixed asset', 'Current liability', 'Long-term liability', 'Equity', 'Income', 'Expense'])
  if (/zero balances/i.test(v)) return ['Zero balances: off', 'Zero balances: on']
  if (/show: /i.test(v)) return ['Show: all rows', 'Show: needs a fix', 'Show: ready']
  if (/sundry|customers|vendors/i.test(v)) return withValue(['Customers (Sundry debtors)', 'Vendors (Sundry creditors)', 'Bank accounts', 'Expenses (Indirect)', 'Income (Indirect)', 'Duties & taxes'])
  if (/gst|igst|cgst/i.test(v)) return withValue(['GST 0%', 'GST 5%', 'GST 12%', 'GST 18%', 'IGST 5%', 'IGST 12%', 'IGST 18%'])
  if (/›/.test(v)) return withValue(['Assets › Current assets', 'Assets › Fixed assets', 'Liabilities › Current liabilities', 'Expenses › Indirect expenses'])
  if (/·/.test(v)) return withValue([v.split('·')[0].trim() + ' · materials', v.split('·')[0].trim() + ' · services'])
  if (/kerala|karnataka|tamil/i.test(v)) return withValue(['Kerala', 'Karnataka', 'Tamil Nadu', 'Maharashtra', 'Delhi'])
  if (/english|malayalam|hindi/i.test(v)) return withValue(['English', 'മലയാളം (Malayalam)', 'हिन्दी (Hindi)', 'தமிழ் (Tamil)'])
  if (/expenses|purchases|sales/i.test(v)) return withValue(['Sales', 'Purchases', 'Expenses', 'Payments', 'Banking'])
  if (/rent|prepaid/i.test(v)) return withValue(['Rent expense', 'Prepaid rent', 'Prepaid expenses', 'Office expenses', 'HDFC Current ••4521'])
  return [v]
}
