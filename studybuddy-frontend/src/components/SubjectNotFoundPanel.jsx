import { Link } from 'react-router-dom'
import Card from './Card'

export default function SubjectNotFoundPanel() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card className="p-8 text-center">
        <h1 className="mb-2 text-xl font-semibold text-slate-900">Subject not found</h1>
        <p className="mb-6 text-sm text-slate-600">
          It may have been deleted, or it doesn&apos;t belong to your account.
        </p>
        <Link to="/subjects" className="font-medium text-indigo-600 hover:text-indigo-800">
          ← Back to subjects
        </Link>
      </Card>
    </div>
  )
}
