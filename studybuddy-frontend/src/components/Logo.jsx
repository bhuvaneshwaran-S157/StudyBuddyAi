import { SparkleIcon } from './Icons'

export default function Logo({ size = 'md', showText = true }) {
  const markSize = size === 'lg' ? 'h-11 w-11' : 'h-9 w-9'
  const textSize = size === 'lg' ? 'text-xl' : 'text-base'

  return (
    <span className="flex items-center gap-2.5">
      <span
        className={`flex shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-brand to-accent text-white shadow-glow ${markSize}`}
      >
        <SparkleIcon className="h-5 w-5" />
      </span>
      {showText && (
        <span className={`font-semibold tracking-tight text-fg ${textSize}`}>
          Study<span className="text-gradient">Buddy</span>
        </span>
      )}
    </span>
  )
}
