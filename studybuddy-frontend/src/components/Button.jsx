import Spinner from './Spinner'

const VARIANT_CLASSES = {
  primary: 'bg-brand text-brand-fg shadow-sm hover:bg-brand-hover active:scale-[0.98]',
  secondary: 'border border-line bg-surface text-fg hover:bg-surface-2 hover:border-line-strong active:scale-[0.98]',
  ghost: 'text-muted hover:bg-surface-2 hover:text-fg active:scale-[0.98]',
  danger: 'bg-danger text-white shadow-sm hover:bg-danger-hover active:scale-[0.98]',
}

const SIZE_CLASSES = {
  sm: 'gap-1.5 rounded-lg px-2.5 py-1.5 text-xs',
  md: 'gap-2 rounded-xl px-4 py-2 text-sm',
  lg: 'gap-2 rounded-xl px-5 py-2.5 text-sm',
}

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`focus-ring inline-flex items-center justify-center font-medium whitespace-nowrap transition-[background-color,border-color,color,transform,box-shadow] duration-150 disabled:pointer-events-none disabled:opacity-50 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  )
}
