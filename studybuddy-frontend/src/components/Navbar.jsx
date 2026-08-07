import { useAuth } from '../context/AuthContext'

export default function Navbar() {
  const { user, token, logout } = useAuth()

  if (!token) {
    return null
  }

  return (
    <nav className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
      <span className="text-lg font-semibold text-slate-900">StudyBuddy AI</span>
      <div className="flex items-center gap-4">
        <span className="text-sm text-slate-600">{user?.name}</span>
        <button
          type="button"
          onClick={logout}
          className="rounded text-sm font-medium text-indigo-600 hover:text-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Log out
        </button>
      </div>
    </nav>
  )
}
