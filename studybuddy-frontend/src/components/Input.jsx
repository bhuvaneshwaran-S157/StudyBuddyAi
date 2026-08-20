export default function Input({ id, label, error, hint, type = 'text', className = '', ...rest }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-fg">
          {label}
        </label>
      )}
      <input
        id={id}
        type={type}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-fg transition-colors placeholder:text-subtle focus:outline-none focus-visible:ring-2 disabled:opacity-60 ${
          error
            ? 'border-danger focus-visible:border-danger focus-visible:ring-danger/30'
            : 'border-line hover:border-line-strong focus-visible:border-brand focus-visible:ring-brand/30'
        } ${className}`}
        {...rest}
      />
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-subtle">{hint}</p>
      )}
    </div>
  )
}
