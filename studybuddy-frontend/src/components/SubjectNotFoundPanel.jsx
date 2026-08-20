import { Link } from 'react-router-dom'
import { ArrowLeftIcon, AlertIcon } from './Icons'

export default function SubjectNotFoundPanel() {
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-8 text-center shadow-card">
        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-warning-soft text-warning">
          <AlertIcon className="h-7 w-7" />
        </span>
        <h1 className="text-lg font-semibold text-fg">Subject not found</h1>
        <p className="mt-2 text-sm text-muted">
          It may have been deleted, or it doesn&apos;t belong to your account.
        </p>
        <Link
          to="/subjects"
          className="focus-ring mt-5 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-brand-fg transition-colors hover:bg-brand-hover"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back to subjects
        </Link>
      </div>
    </div>
  )
}
