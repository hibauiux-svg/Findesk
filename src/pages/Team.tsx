import { useCallback, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import OnboardingLayout, { ADMIN_STEPS } from '../components/OnboardingLayout'
import { TeamVisual } from '../components/OnbVisual'
import { Select } from '../components/Field'
import Button from '../components/Button'
import { Check, CloseCircle, LinkIcon, Plus, PlusCircle, SlackIcon, Upload } from '../components/Icons'
import Toast from '../components/Toast'
import { encodeInvite, isEmail, nameFromEmail, useStore, type Invite } from '../store'
import { supabaseConfigured } from '../lib/supabase'
import { createInvites, createShareLink, friendlyError } from '../lib/api'

const POSITIONS = ['Accountant', 'Team head', 'CA', 'Auditor', 'Finance Manager']

interface Row extends Invite {
  picked?: boolean
  key: number
}

let nextKey = 1
const newRow = (position = 'Accountant', email = ''): Row => ({ key: nextKey++, email, position })

export default function Team() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const editing = !!(useLocation().state as { edit?: boolean } | null)?.edit
  const [rows, setRows] = useState<Row[]>(() =>
    editing && state.invites.length ? state.invites.map((i) => newRow(i.position, i.email)) : [newRow('Accountant'), newRow('Team head'), newRow('Accountant')],
  )
  const [errors, setErrors] = useState<Record<number, string>>({})
  const [toast, setToast] = useState('')
  const [sent, setSent] = useState<{ invite: Invite; link: string }[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [fresh, setFresh] = useState<Set<number>>(new Set())
  const fileRef = useRef<HTMLInputElement>(null)
  const clearToast = useCallback(() => setToast(''), [])

  const orgName = state.org?.name || 'Your organization'
  const inviter = state.user?.name || 'Your manager'
  const inviterRole = state.role || 'Finance Manager'

  const linkFor = (inv: Invite) =>
    `${window.location.origin}/invite/${encodeInvite({ org: orgName, inviter, inviterRole, name: nameFromEmail(inv.email), email: inv.email, role: inv.position })}`

  const setRow = (key: number, patch: Partial<Omit<Row, 'key'>>) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  async function copy(text: string, msg: string) {
    try {
      await navigator.clipboard.writeText(text)
      setToast(msg)
      return true
    } catch {
      window.prompt('Copy this link', text)
      return false
    }
  }

  function addRow() {
    const r = newRow()
    setRows((rs) => [...rs, r])
    setFresh(new Set([r.key]))
    setTimeout(() => document.querySelector<HTMLInputElement>(`[data-row="${r.key}"]`)?.focus(), 30)
  }

  async function copyGeneralLink() {
    let link = `${window.location.origin}/invite/${encodeInvite({ org: orgName, inviter, inviterRole, name: '', email: '', role: 'Accountant' })}`
    if (supabaseConfigured) {
      if (!state.orgId) return setToast('Create your organization first, then invite people.')
      try {
        link = `${window.location.origin}/invite/${await createShareLink(state.orgId)}`
      } catch (err) {
        return setToast(friendlyError(err))
      }
    }
    copy(link, 'Invite link copied. Anyone with it joins as Accountant.').then((ok) => {
      if (!ok) return
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    })
  }

  function downloadTemplate() {
    const csv = 'email,position\nname@company.com,Accountant\n'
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
    setFresh(new Set(parsed.map((r) => r.key)))
    setToast(`Added ${parsed.length} people${skipped ? ` · ${skipped} rows skipped (invalid email)` : ''}`)
  }

  async function send() {
    const filled = rows.filter((r) => r.email.trim())
    const errs: Record<number, string> = {}
    const seen = new Set<string>()
    const own = state.user?.email?.trim().toLowerCase()
    for (const r of filled) {
      const e = r.email.trim().toLowerCase()
      if (!isEmail(e)) errs[r.key] = 'Enter a valid email address.'
      else if (own && e === own) errs[r.key] = 'This is your own email. Invite your team members’ emails instead.'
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
    setBusy(true)
    if (supabaseConfigured) {
      if (!state.orgId) {
        setBusy(false)
        return setToast('Create your organization first, then invite people.')
      }
      try {
        const saved = await createInvites(state.orgId, invites)
        setSent(saved.map((s) => ({ invite: { email: s.email, position: s.position }, link: `${window.location.origin}/invite/${s.token}` })))
      } catch (err) {
        setToast(friendlyError(err))
      } finally {
        setBusy(false)
      }
      return
    }
    setTimeout(() => {
      setBusy(false)
      setSent(invites.map((invite) => ({ invite, link: linkFor(invite) })))
    }, 900)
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
          {sent.map(({ invite, link }, i) => (
            <li key={invite.email} style={{ animationDelay: `${150 + i * 80}ms` }}>
              <div>
                <span className="sent-tick" aria-hidden="true">
                  <Check size={11} />
                </span>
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
          <Button type="button" className="btn-outline" onClick={() => setSent(null)}>
            Edit invites
          </Button>
          <Button type="button" className="btn-primary" onClick={() => nav('/preparing')}>
            Go to dashboard
          </Button>
        </div>
        {toast && <Toast message={toast} onDone={clearToast} />}
      </OnboardingLayout>
    )
  }

  return (
    <OnboardingLayout steps={ADMIN_STEPS} current={3} onSkip={() => nav('/preparing')} visual={<TeamVisual invited={rows.filter((r) => isEmail(r.email)).length} />}>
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
          <div key={r.key} className={`invite-row${fresh.has(r.key) ? ' fresh' : ''}`}>
            <div className="invite-email">
              <input
                data-row={r.key}
                className={`input${errors[r.key] ? ' invalid' : ''}${isEmail(r.email) ? ' has-icon is-valid' : ''}`}
                type="email"
                aria-label={`Email address ${i + 1}`}
                placeholder="name@company.com"
                value={r.email}
                onChange={(e) => setRow(r.key, { email: e.target.value })}
              />
              {isEmail(r.email) && !errors[r.key] && (
                <span className="input-valid" aria-hidden="true">
                  <Check size={13} />
                </span>
              )}
              {errors[r.key] && (
                <p className="msg msg-error" role="alert">
                  {errors[r.key]}
                </p>
              )}
            </div>
            <div className={`invite-pos${r.picked || r.email.trim() ? '' : ' unset'}`}>
              <Select aria-label={`Position ${i + 1}`} value={r.position} onChange={(e) => setRow(r.key, { position: e.target.value, picked: true })} options={POSITIONS} />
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
        <button type="button" className="btn-text" onClick={addRow}>
          <Plus /> Add another
        </button>
        <button type="button" className={`btn btn-outline-primary${copied ? ' copied' : ''}`} onClick={copyGeneralLink}>
          {copied ? <Check size={16} /> : <LinkIcon />} {copied ? 'Link copied' : 'Copy invite link'}
        </button>
      </div>

      <div className="actions">
        <Button type="button" className="btn-outline" onClick={() => nav('/onboarding/organization')} disabled={busy}>
          Back
        </Button>
        <Button type="button" className="btn-primary" onClick={send} loading={busy}>
          {busy ? 'Sending…' : 'Send Invites'}
        </Button>
      </div>
      {toast && <Toast message={toast} onDone={clearToast} />}
    </OnboardingLayout>
  )
}
