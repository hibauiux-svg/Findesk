import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { Check, Chevron } from './Icons'

interface FieldProps {
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: (id: string, describedBy?: string) => ReactNode
}

export function Field({ label, required, error, hint, children }: FieldProps) {
  const id = useId()
  const msgId = `${id}-msg`
  return (
    <div className="field">
      <label htmlFor={id} className="label">
        {label}
        {required && <span className="req" aria-hidden="true"> *</span>}
      </label>
      {children(id, error || hint ? msgId : undefined)}
      {error ? (
        <p id={msgId} className="msg msg-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={msgId} className={`msg${hint.startsWith('✓') ? ' msg-ok' : ''}`}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean; valid?: boolean; mono?: boolean }

export function TextInput({ invalid, valid, mono, className = '', ...rest }: InputProps) {
  return (
    <div className="input-wrap">
      <input
        className={`input${mono ? ' mono' : ''}${valid ? ' has-icon is-valid' : ''}${invalid ? ' invalid' : ''} ${className}`}
        aria-invalid={invalid || undefined}
        {...rest}
      />
      {valid && (
        <span className="input-valid" aria-hidden="true">
          <Check size={13} />
        </span>
      )}
    </div>
  )
}

export function PasswordInput({ invalid, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const [show, setShow] = useState(false)
  // "Show" only becomes active once 8 characters are typed, so the user can see the minimum is reached.
  const ready = String(rest.value ?? '').length >= 8
  return (
    <div className="input-wrap">
      <input
        className={`input has-action${invalid ? ' invalid' : ''}`}
        type={show ? 'text' : 'password'}
        aria-invalid={invalid || undefined}
        {...rest}
      />
      <button
        type="button"
        className={`input-action${ready || show ? '' : ' is-off'}`}
        disabled={!ready && !show}
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : ready ? 'Show password' : 'Show password (type 8 characters first)'}
        title={ready || show ? undefined : 'Type at least 8 characters'}
      >
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}

export function Select({
  options,
  placeholder,
  invalid,
  prefilled,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { options: string[]; placeholder?: string; invalid?: boolean; prefilled?: boolean }) {
  return (
    <div className="select-wrap">
      <select
        className={`input select${rest.value ? '' : ' empty'}${prefilled ? ' prefilled' : ''}${invalid ? ' invalid' : ''}`}
        aria-invalid={invalid || undefined}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <span className="select-chevron">
        <Chevron />
      </span>
    </div>
  )
}
