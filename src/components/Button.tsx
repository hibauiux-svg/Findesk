import type { ButtonHTMLAttributes } from 'react'

export default function Button({ loading, children, className = '', disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button {...rest} className={`btn ${className}${loading ? ' is-loading' : ''}`} disabled={disabled || loading} aria-busy={loading || undefined}>
      {loading && <span className="spinner" aria-hidden="true" />}
      <span className="btn-label">{children}</span>
    </button>
  )
}
