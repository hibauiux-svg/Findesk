import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import OnboardingLayout, { ADMIN_STEPS } from '../components/OnboardingLayout'
import { Field, Select, TextInput } from '../components/Field'
import { useStore, type Org } from '../store'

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
  const [org, setOrg] = useState<Org>(state.org ?? blank)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = <K extends keyof Org>(k: K, v: Org[K]) => {
    setOrg((o) => ({ ...o, [k]: v }))
    setErrors((e) => (e[k] ? { ...e, [k]: '' } : e))
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!org.name.trim()) errs.name = 'Enter your organization name.'
    if (!org.type) errs.type = 'Choose an organization type.'
    if (!org.country) errs.country = 'Choose a country.'
    if (!org.state) errs.state = 'Choose a state.'
    if (org.gstRegistered && !GSTIN_RE.test(org.gstin.trim().toUpperCase()))
      errs.gstin = 'GSTIN has 15 characters, like 22AAAAA0000A1Z5.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    update({ org: { ...org, name: org.name.trim(), gstin: org.gstin.trim().toUpperCase() } })
    nav('/onboarding/team')
  }

  return (
    <OnboardingLayout steps={ADMIN_STEPS} current={2} onSkip={() => nav('/onboarding/team')}>
      <h2 className="title">Set Up Organization profile</h2>
      <p className="subtitle narrow lg">Let's set up your Organization workspace with a few basic details.</p>
      <form onSubmit={submit} noValidate className="form">
        <Field label="Organization name" required error={errors.name}>
          {(id, d) => <TextInput id={id} aria-describedby={d} invalid={!!errors.name} value={org.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Arc Traders Pvt Ltd" autoComplete="organization" />}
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
                  setOrg((o) => ({ ...o, country: c, state: '', currency: COUNTRY_CURRENCY[c] ?? o.currency, gstRegistered: c === 'India' ? o.gstRegistered : false }))
                }}
                placeholder="Select Country"
                options={COUNTRIES}
              />
            )}
          </Field>
          <Field label="State" required error={errors.state}>
            {(id, d) => (
              <Select id={id} aria-describedby={d} invalid={!!errors.state} value={org.state} onChange={(e) => set('state', e.target.value)} placeholder={org.country ? 'Select State' : 'Select a country first'} options={STATES[org.country] ?? []} disabled={!org.country} />
            )}
          </Field>
          <Field label="Currency" required>
            {(id) => <Select id={id} className="input select prefilled" value={org.currency} onChange={(e) => set('currency', e.target.value)} options={CURRENCIES} />}
          </Field>
          <Field label="Financial Year" required>
            {(id) => <Select id={id} className="input select prefilled" value={org.financialYear} onChange={(e) => set('financialYear', e.target.value)} options={FYS} />}
          </Field>
        </div>

        <div className="toggle-row">
          <span className="label" id="gst-label">Registered for GST?</span>
          <label className="toggle">
            <span>{org.gstRegistered ? 'Yes' : 'No'}</span>
            <input type="checkbox" role="switch" aria-labelledby="gst-label" checked={org.gstRegistered} onChange={(e) => set('gstRegistered', e.target.checked)} />
            <span className="track" aria-hidden="true">
              <span className="thumb" />
            </span>
          </label>
        </div>

        {org.gstRegistered && (
          <div className="grid-2">
            <Field label="GSTIN" error={errors.gstin}>
              {(id, d) => (
                <TextInput id={id} aria-describedby={d} invalid={!!errors.gstin} value={org.gstin} maxLength={15} onChange={(e) => set('gstin', e.target.value.toUpperCase())} placeholder="22AAAAA0000A1Z5" className="input mono" />
              )}
            </Field>
          </div>
        )}

        <div className="actions">
          <button type="button" className="btn btn-outline" onClick={() => nav('/onboarding/role')}>
            Back
          </button>
          <button type="submit" className="btn btn-primary">
            Create organization
          </button>
        </div>
      </form>
    </OnboardingLayout>
  )
}
