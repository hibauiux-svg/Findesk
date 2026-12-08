import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import OnboardingLayout, { ADMIN_STEPS } from '../components/OnboardingLayout'
import { OrgVisual } from '../components/OnbVisual'
import { Field, Select, TextInput } from '../components/Field'
import Button from '../components/Button'
import { useStore, type Org } from '../store'
import { supabaseConfigured } from '../lib/supabase'
import { createOrganization, friendlyError } from '../lib/api'

const TYPES = ['Private Limited Company', 'Public Limited Company', 'LLP', 'Partnership Firm', 'Sole Proprietorship', 'CA Firm', 'Trust / NGO']
const INDUSTRIES = ['Retail', 'Wholesale & Distribution', 'Manufacturing', 'Professional Services', 'IT & Software', 'Construction', 'Healthcare', 'Hospitality', 'Other']
const COUNTRIES = ['India', 'United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Singapore']
const STATES: Record<string, string[]> = {
  India: ['Andhra Pradesh', 'Delhi', 'Goa', 'Gujarat', 'Karnataka', 'Kerala', 'Maharashtra', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'West Bengal'],
  'United Arab Emirates': ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman'],
  'Saudi Arabia': ['Riyadh', 'Makkah', 'Eastern Province'],
  Qatar: ['Doha', 'Al Rayyan'],
  Singapore: ['Singapore'],
}
/* First two digits of a GSTIN are the state code. */
const GST_STATE: Record<string, string> = {
  '03': 'Punjab', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '19': 'West Bengal', '24': 'Gujarat',
  '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa', '32': 'Kerala', '33': 'Tamil Nadu', '36': 'Telangana', '37': 'Andhra Pradesh',
}
const CURRENCIES = ['INR Indian Rupee', 'AED UAE Dirham', 'SAR Saudi Riyal', 'QAR Qatari Riyal', 'SGD Singapore Dollar', 'USD US Dollar']
const COUNTRY_CURRENCY: Record<string, string> = {
  India: 'INR Indian Rupee',
  'United Arab Emirates': 'AED UAE Dirham',
  'Saudi Arabia': 'SAR Saudi Riyal',
  Qatar: 'QAR Qatari Riyal',
  Singapore: 'SGD Singapore Dollar',
}
const FYS = ['April 25 - March 26', 'April 26 - March 27', 'April 27 - March 28', 'January 26 - December 26', 'January 27 - December 27']
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

const blank: Org = {
  name: '',
  type: '',
  industry: '',
  country: '',
  state: '',
  currency: 'INR Indian Rupee',
  financialYear: 'April 26 - March 27',
  gstRegistered: true,
  gstin: '',
}

export default function Organization() {
  const nav = useNavigate()
  const { state, update } = useStore()
  const editing = !!(useLocation().state as { edit?: boolean } | null)?.edit
  const [org, setOrg] = useState<Org>(editing && state.org ? state.org : blank)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [detected, setDetected] = useState('')
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState('')

  const set = <K extends keyof Org>(k: K, v: Org[K]) => {
    setOrg((o) => ({ ...o, [k]: v }))
    setErrors((e) => (e[k] ? { ...e, [k]: '' } : e))
  }

  const gstValid = GSTIN_RE.test(org.gstin)

  function onGstin(raw: string) {
    const v = raw.toUpperCase().replace(/[^0-9A-Z]/g, '')
    set('gstin', v)
    const st = GST_STATE[v.slice(0, 2)]
    if (GSTIN_RE.test(v) && org.country === 'India' && st) {
      if (org.state !== st) setDetected(`State set to ${st} from your GSTIN.`)
      setOrg((o) => ({ ...o, gstin: v, state: st }))
      setErrors((e) => ({ ...e, state: '' }))
    } else setDetected('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!org.name.trim()) errs.name = 'Enter your organization name.'
    if (!org.type) errs.type = 'Choose an organization type.'
    if (!org.country) errs.country = 'Choose a country.'
    if (!org.state) errs.state = 'Choose a state.'
    if (org.gstRegistered && !gstValid) errs.gstin = 'GSTIN has 15 characters, like 22AAAAA0000A1Z5.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setSaveError('')
    const clean = { ...org, name: org.name.trim() }
    if (supabaseConfigured && !state.orgId) {
      try {
        const orgId = await createOrganization(clean)
        update({ org: clean, orgId })
        nav('/onboarding/team')
      } catch (err) {
        setBusy(false)
        setSaveError(friendlyError(err))
      }
      return
    }
    update({ org: clean })
    setTimeout(() => nav('/onboarding/team'), 700)
  }

  return (
    <OnboardingLayout steps={ADMIN_STEPS} current={2} onSkip={() => nav('/onboarding/team')} wide visual={<OrgVisual name={org.name} gst={org.gstRegistered} />}>
      <h2 className="title">Set Up Organization profile</h2>
      <p className="subtitle narrow lg">Let's set up your Organization workspace with a few basic details.</p>
      <form onSubmit={submit} noValidate className="form form-compact">
        <Field label="Organization name" required error={errors.name}>
          {(id, d) => (
            <TextInput id={id} aria-describedby={d} invalid={!!errors.name} valid={org.name.trim().length >= 2} value={org.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Arc Traders Pvt Ltd" autoComplete="organization" autoFocus />
          )}
        </Field>
        <div className="grid-2">
          <Field label="Organization type" required error={errors.type}>
            {(id, d) => <Select id={id} aria-describedby={d} invalid={!!errors.type} value={org.type} onChange={(e) => set('type', e.target.value)} placeholder="Select type" options={TYPES} />}
          </Field>
          <Field label="Industry">
            {(id) => <Select id={id} value={org.industry} onChange={(e) => set('industry', e.target.value)} placeholder="Select Industry" options={INDUSTRIES} />}
          </Field>
          <Field label="Country" required error={errors.country}>
            {(id, d) => (
              <Select
                id={id}
                aria-describedby={d}
                invalid={!!errors.country}
                value={org.country}
                onChange={(e) => {
                  const c = e.target.value
                  setErrors((er) => ({ ...er, country: '', state: '' }))
                  setDetected('')
                  setOrg((o) => ({ ...o, country: c, state: '', currency: COUNTRY_CURRENCY[c] ?? o.currency, gstRegistered: c === 'India' ? o.gstRegistered : false }))
                }}
                placeholder="Select Country"
                options={COUNTRIES}
              />
            )}
          </Field>
          <Field label="State" required error={errors.state} hint={detected}>
            {(id, d) => (
              <Select
                id={id}
                aria-describedby={d}
                invalid={!!errors.state}
                value={org.state}
                onChange={(e) => {
                  set('state', e.target.value)
                  setDetected('')
                }}
                placeholder={org.country ? 'Select State' : 'Select a country first'}
                options={STATES[org.country] ?? []}
                disabled={!org.country}
              />
            )}
          </Field>
          <Field label="Currency" required>
            {(id) => <Select id={id} prefilled value={org.currency} onChange={(e) => set('currency', e.target.value)} options={CURRENCIES} />}
          </Field>
          <Field label="Financial Year" required>
            {(id) => <Select id={id} prefilled value={org.financialYear} onChange={(e) => set('financialYear', e.target.value)} options={FYS} />}
          </Field>
        </div>

        <div className="toggle-row">
          <span className="label" id="gst-label">
            Registered for GST?
          </span>
          <label className="toggle">
            <span>{org.gstRegistered ? 'Yes' : 'No'}</span>
            <input type="checkbox" role="switch" aria-labelledby="gst-label" checked={org.gstRegistered} onChange={(e) => set('gstRegistered', e.target.checked)} />
            <span className="track" aria-hidden="true">
              <span className="thumb" />
            </span>
          </label>
        </div>

        <div className={`gst-slot${org.gstRegistered ? ' open' : ''}`} aria-hidden={!org.gstRegistered}>
          <div className="grid-2">
            <Field label="GSTIN" error={errors.gstin} hint={org.gstin && !gstValid ? `${org.gstin.length}/15 characters` : ''}>
              {(id, d) => (
                <TextInput
                  id={id}
                  aria-describedby={d}
                  invalid={!!errors.gstin}
                  valid={gstValid}
                  mono
                  value={org.gstin}
                  maxLength={15}
                  tabIndex={org.gstRegistered ? 0 : -1}
                  onChange={(e) => onGstin(e.target.value)}
                  placeholder="22AAAAA0000A1Z5"
                />
              )}
            </Field>
          </div>
        </div>

        <div className="actions">
          {saveError && (
            <p className="msg msg-error" role="alert">
              {saveError}
            </p>
          )}
          <Button type="button" className="btn-outline" onClick={() => nav('/onboarding/role')} disabled={busy}>
            Back
          </Button>
          <Button type="submit" className="btn-primary" loading={busy}>
            {busy ? 'Creating…' : 'Create organization'}
          </Button>
        </div>
      </form>
    </OnboardingLayout>
  )
}
