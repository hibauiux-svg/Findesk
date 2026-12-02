import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import OnboardingLayout, { ADMIN_STEPS } from '../components/OnboardingLayout'
import { Select } from '../components/Field'
import { Check, CloseCircle, LinkIcon, Plus, PlusCircle, SlackIcon, Upload } from '../components/Icons'
import Toast from '../components/Toast'
import { encodeInvite, isEmail, nameFromEmail, useStore, type Invite } from '../store'

const POSITIONS = ['Accountant', 'Team head', 'CA', 'Auditor', 'Finance Manager']

interface Row extends Invite {
  key: number
}

let nextKey = 1
const newRow = (position = 'Accountant', email = ''): Row => ({ key: nextKey++, email, position })

export default function Team() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const [rows, setRows] = useState<Row[]>(() =>
    state.invites.length ? state.invites.map((i) => newRow(i.position, i.email)) : [newRow('Accountant'), newRow('Team head'), newRow('Accountant')],
  )
  const [errors, setErrors] = useState<Record<number, string>>({})
  const [toast, setToast] = useState('')
  const [sent, setSent] = useState<{ invite: Invite; link: string }[] | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const clearToast = useCallback(() => setToast(''), [])

  const orgName = state.org?.name || 'Arc Traders Pvt Ltd'
  const inviter = state.user?.name || 'Priya Nair'
  const inviterRole = state.role || 'Finance Manager'

  const linkFor = (inv: Invite) =>
    `${window.location.origin}/invite/${encodeInvite({ org: orgName, inviter, inviterRole, name: nameFromEmail(inv.email), email: inv.email, role: inv.position })}`

  const setRow = (key: number, patch: Partial<Invite>) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  async function copy(text: string, msg: string) {
    try {
      await navigator.clipboard.writeText(text)
      setToast(msg)
    } catch {
      window.prompt('Copy this link', text)
    }
  }

  function copyGeneralLink() {
    const link = `${window.location.origin}/invite/${encodeInvite({ org: orgName, inviter, inviterRole, name: '', email: '', role: 'Accountant' })}`
    copy(link, 'Invite link copied. Anyone with it joins as Accountant.')
  }

  function downloadTemplate() {
    const csv = 'email,position\nalvi@arctraders.com,Accountant\nmeera@arctraders.com,Team head\n'
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'findesk-team-template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function importCsv(file: File) {
    const text = await file.text()
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    const parsed: Row[] = []
    let skipped = 0
    for (const line of lines) {
      const [email = '', position = ''] = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
      if (email.toLowerCase() === 'email') continue
      if (!isEmail(email)) {
        skipped++
        continue
      }
      const match = POSITIONS.find((p) => p.toLowerCase() === position.toLowerCase())
      parsed.push(newRow(match ?? 'Accountant', email))
    }
    if (!parsed.length) {
      setToast('No valid emails found. Use the CSV template: email,position')
      return
    }
    setRows((rs) => [...rs.filter((r) => r.email.trim()), ...parsed])
    setToast(`Added ${parsed.length} people${skipped ? ` · ${skipped} rows skipped (invalid email)` : ''}`)
  }

  function send() {
    const filled = rows.filter((r) => r.email.trim())
    const errs: Record<number, string> = {}
    const seen = new Set<string>()
    for (const r of filled) {
      const e = r.email.trim().toLowerCase()
      if (!isEmail(e)) errs[r.key] = 'Enter a valid email address.'
      else if (seen.has(e)) errs[r.key] = 'This email is already in the list.'
      seen.add(e)
    }
    if (!filled.length) {
      setToast('Add at least one email, or choose Skip for now.')
      return
    }
    setErrors(errs)
    if (Object.keys(errs).length) return
    const invites = filled.map(({ email, position }) => ({ email: email.trim(), position }))
    update({ invites })
    setSent(invites.map((invite) => ({ invite, link: linkFor(invite) })))
  }

  if (sent) {
    return (
      <OnboardingLayout steps={ADMIN_STEPS} current={4}>
        <div className="success-badge">
          <Check size={22} />
        </div>
        <h2 className="title">Invites sent</h2>
        <p className="subtitle">
          {sent.length} {sent.length === 1 ? 'person' : 'people'} will get an email to join {orgName}.
        </p>
        <ul className="sent-list">
          {sent.map(({ invite, link }) => (
            <li key={invite.email}>
              <div>
                <strong>{invite.email}</strong>
                <span className="chip">{invite.position}</span>
              </div>
              <div className="sent-actions">
                <button type="button" className="btn-text" onClick={() => copy(link, `Invite link for ${invite.email} copied`)}>
                  Copy link
                </button>
                <Link to={link.replace(window.location.origin, '')} className="btn-text">
                  Open as invitee
                </Link>
              </div>
            </li>
          ))}
        </ul>
        <p className="fine">Prototype note: there is no email server, so use “Open as invitee” to walk through the accountant's join screen.</p>
        <div className="actions">
          <button type="button" className="btn btn-outline" onClick={() => setSent(null)}>
            Edit invites
          </button>
          <button type="button" className="btn btn-primary" onClick={() => nav('/preparing')}>
            Go to dashboard
          </button>
        </div>
        {toast && <Toast message={toast} onDone={clearToast} />}
      </OnboardingLayout>
    )
  }

  return (
    <OnboardingLayout steps={ADMIN_STEPS} current={3} onSkip={() => nav('/preparing')}>
      <h2 className="title">Invite your team</h2>
      <p className="subtitle lg">Add the people who’ll work on your books. You can change roles or invite more people later.</p>

      <p className="label">Import from</p>
      <div className="import-row">
        <button type="button" className="btn btn-chip" onClick={() => setToast('Google Workspace import connects in the full product.')}>
          <PlusCircle /> Google Workspace
        </button>
        <button type="button" className="btn btn-chip" onClick={() => fileRef.current?.click()}>
          <Upload /> Upload CSV
        </button>
        <button type="button" className="btn btn-chip" onClick={() => setToast('Slack import connects in the full product.')}>
          <SlackIcon /> Slack
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) importCsv(f)
            e.target.value = ''
          }}
        />
      </div>
      <button type="button" className="link-underline" onClick={downloadTemplate}>
        Download CSV template
      </button>

      <div className="divider">
        <span>or add manually</span>
      </div>

      <div className="invite-head" aria-hidden="true">
        <span className="label">Email Address</span>
        <span className="label">Position</span>
      </div>
      <div className="invite-rows">
        {rows.map((r, i) => (
          <div key={r.key} className="invite-row">
            <div className="invite-email">
              <input
                className={`input${errors[r.key] ? ' invalid' : ''}`}
                type="email"
                aria-label={`Email address ${i + 1}`}
                placeholder="name@company.com"
                value={r.email}
                onChange={(e) => setRow(r.key, { email: e.target.value })}
              />
              {errors[r.key] && (
                <p className="msg msg-error" role="alert">
                  {errors[r.key]}
                </p>
              )}
            </div>
            <div className="invite-pos">
              <Select aria-label={`Position ${i + 1}`} value={r.position} onChange={(e) => setRow(r.key, { position: e.target.value })} options={POSITIONS} />
            </div>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Remove row ${i + 1}`}
              onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [newRow()]))}
            >
              <CloseCircle />
            </button>
          </div>
        ))}
      </div>

      <div className="invite-tools">
        <button type="button" className="btn-text" onClick={() => setRows((rs) => [...rs, newRow()])}>
          <Plus /> Add another
        </button>
        <button type="button" className="btn btn-outline-primary" onClick={copyGeneralLink}>
          <LinkIcon /> Copy invite link
        </button>
      </div>

      <div className="actions">
        <button type="button" className="btn btn-outline" onClick={() => nav('/onboarding/organization')}>
          Back
        </button>
        <button type="button" className="btn btn-primary" onClick={send}>
          Send Invites
        </button>
      </div>
      {toast && <Toast message={toast} onDone={clearToast} />}
    </OnboardingLayout>
  )
}
