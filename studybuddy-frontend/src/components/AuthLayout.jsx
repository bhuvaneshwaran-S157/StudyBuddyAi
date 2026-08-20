import { Link } from 'react-router-dom'
import Logo from './Logo'
import ThemeToggle from './ThemeToggle'
import { CheckIcon } from './Icons'

const SELLING_POINTS = [
  'Upload your own notes — PDF, Word, or plain text',
  'Every answer is built from your notes, not the open web',
  'See exactly which paragraphs the answer came from',
]

// Shared shell for login and signup: a marketing panel on the left that
// disappears below `lg`, and the form on the right. Both pages need the exact
// same frame, so it lives here instead of being copy-pasted twice.
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-dvh bg-canvas">
      <div className="relative hidden aurora w-1/2 flex-col justify-between overflow-hidden border-r border-line p-12 lg:flex xl:w-[55%]">
        <Link to="/" className="focus-ring relative rounded-lg">
          <Logo size="lg" />
        </Link>

        <div className="relative max-w-lg">
          <h2 className="text-4xl font-semibold tracking-tight text-balance text-fg">
            Your notes, <span className="text-gradient">answered back</span> to you.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            StudyBuddy reads the notes you upload and answers your questions from them — so what you
            revise is what you were actually taught.
          </p>

          <ul className="mt-8 flex flex-col gap-3">
            {SELLING_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-3 text-sm text-muted">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-brand-fg">
                  <CheckIcon className="h-3 w-3" />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-subtle">Built on retrieval-augmented generation.</p>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between p-4 sm:p-6">
          <Link to="/" className="focus-ring rounded-lg lg:invisible">
            <Logo />
          </Link>
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center px-4 pb-12">
          <div className="w-full max-w-sm animate-rise">
            <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
            <p className="mt-1.5 text-sm text-muted">{subtitle}</p>

            <div className="mt-7">{children}</div>

            <p className="mt-7 text-center text-sm text-muted">{footer}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
