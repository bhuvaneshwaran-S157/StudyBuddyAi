// A square button that holds nothing but an icon. It needs its own component
// because an icon on its own has no text for a screen reader - `label` is
// mandatory here so an unlabelled icon button can't slip into the UI.
const TONE_CLASSES = {
  default: 'text-muted hover:bg-surface-2 hover:text-fg',
  danger: 'text-subtle hover:bg-danger-soft hover:text-danger',
}

// `ref` is listed explicitly rather than left in `...rest`: React 19 treats it
// as an ordinary prop, and naming it here makes it obvious that it lands on
// the real <button> (the notes panel focuses its close button on open).
export default function IconButton({ label, children, tone = 'default', className = '', ref, ...rest }) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={`focus-ring inline-flex shrink-0 items-center justify-center rounded-lg p-2 transition-colors ${TONE_CLASSES[tone]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}
