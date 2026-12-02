import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { Chevron } from './Icons'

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
        <p id={msgId} className="msg">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function TextInput({ invalid, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input className={`input${invalid ? ' invalid' : ''}`} aria-invalid={invalid || undefined} {...rest} />
}

export function PasswordInput({ invalid, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <div className="input-wrap">
      <input
        className={`input has-action${invalid ? ' invalid' : ''}`}
        type={show ? 'text' : 'password'}
        aria-invalid={invalid || undefined}
        {...rest}
      />
      <button type="button" className="input-action" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}

export function Select({
  options,
  placeholder,
  invalid,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { options: string[]; placeholder?: string; invalid?: boolean }) {
  return (
    <div className="select-wrap">
      <select className={`input select${rest.value ? '' : ' empty'}${invalid ? ' invalid' : ''}`} aria-invalid={invalid || undefined} {...rest}>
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
