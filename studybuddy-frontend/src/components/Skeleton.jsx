// A shimmering placeholder block. Shown while real content loads so the layout
// settles into its final shape instead of jumping when the data lands.
export default function Skeleton({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-shimmer rounded-lg bg-[linear-gradient(100deg,var(--surface-2)_20%,var(--surface-3)_40%,var(--surface-2)_60%)] bg-[length:200%_100%] ${className}`}
    />
  )
}
