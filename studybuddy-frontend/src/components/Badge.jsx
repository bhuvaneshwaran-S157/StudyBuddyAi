const TONE_CLASSES = {
  green: 'bg-success-soft text-success',
  amber: 'bg-warning-soft text-warning',
  brand: 'bg-brand-soft text-brand',
  default: 'bg-surface-2 text-muted',
}

const DOT_CLASSES = {
  green: 'bg-success',
  amber: 'bg-warning',
  brand: 'bg-brand',
  default: 'bg-subtle',
}

export default function Badge({ children, tone = 'default', dot = false, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[tone]}`} />}
      {children}
    </span>
  )
}
