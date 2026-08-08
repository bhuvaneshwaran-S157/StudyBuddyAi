import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSubjects } from '../context/SubjectsContext'
import { getReadinessStatus } from '../lib/readiness'
import Spinner from './Spinner'

const DOT_CLASSES = {
  ready: 'bg-green-500',
  partial: 'bg-amber-500',
  empty: 'border border-slate-400 bg-white',
}

const DOT_TITLES = {
  ready: 'Ready — all notes embedded',
  partial: 'Partly embedded — some notes are still processing',
  empty: 'No notes uploaded yet',
}

function NewSubjectForm() {
  const { createSubject } = useSubjects()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
    }
  }, [editing])

  function cancel() {
    setEditing(false)
    setName('')
    setError('')
  }

  async function submit() {
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Name is required.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await createSubject(trimmed)
      cancel()
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault()
      submit()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      cancel()
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="w-full rounded-md px-3 py-2 text-left text-sm font-medium text-indigo-600 hover:bg-indigo-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        + New subject
      </button>
    )
  }

  return (
    <div className="px-1 py-1">
      <input
        ref={inputRef}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={handleKeyDown}
        disabled={submitting}
        placeholder="Subject name"
        aria-label="New subject name"
        aria-invalid={Boolean(error)}
        className={`w-full rounded-md border px-2 py-1.5 text-sm text-slate-900 shadow-sm focus:outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 ${
          error ? 'border-red-400' : 'border-slate-300'
        }`}
      />
      {error && <p className="mt-1 px-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

function SubjectRow({ subject, isActive, onNavigate }) {
  const status = getReadinessStatus(subject)

  return (
    <Link
      to={`/subjects/${subject.id}`}
      onClick={onNavigate}
      title={subject.name}
      aria-current={isActive ? 'page' : undefined}
      className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
        isActive ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-700 hover:bg-slate-100'
      }`}
    >
      <span title={DOT_TITLES[status]} className={`h-2 w-2 shrink-0 rounded-full ${DOT_CLASSES[status]}`} />
      <span className="min-w-0 flex-1 truncate">{subject.name}</span>
      <span className="shrink-0 text-xs text-slate-400">{subject.chunkCount}</span>
    </Link>
  )
}

function SidebarContent({ onNavigate }) {
  const { subjects, loading, error } = useSubjects()
  const { user, logout } = useAuth()
  const location = useLocation()
  // Sidebar is rendered by the layout route, outside the nested route that
  // actually matches `:id` - useParams() wouldn't see it here, so the active
  // subject is read straight off the URL instead.
  const activeId = location.pathname.match(/^\/subjects\/(\d+)/)?.[1]

  return (
    <div className="flex h-full flex-col">
      <Link to="/subjects" onClick={onNavigate} className="flex-none border-b border-slate-200 px-4 py-4">
        <span className="text-lg font-semibold text-slate-900">StudyBuddy AI</span>
      </Link>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
        <p className="px-3 pb-2 text-xs font-semibold tracking-wide text-slate-400">SUBJECTS</p>

        {loading && (
          <div className="flex justify-center py-4">
            <Spinner className="text-indigo-600" />
          </div>
        )}

        {!loading && error && <p className="px-3 text-xs text-red-600">{error}</p>}

        {!loading && !error && subjects && subjects.length === 0 && (
          <p className="px-3 text-xs text-slate-400">No subjects yet.</p>
        )}

        {!loading && !error && subjects && subjects.length > 0 && (
          <nav aria-label="Subjects" className="flex flex-col gap-0.5">
            {subjects.map((subject) => (
              <SubjectRow
                key={subject.id}
                subject={subject}
                isActive={String(subject.id) === activeId}
                onNavigate={onNavigate}
              />
            ))}
          </nav>
        )}

        <div className="mt-2">
          <NewSubjectForm />
        </div>
      </div>

      <div className="flex-none border-t border-slate-200 px-4 py-3">
        <p className="truncate text-sm font-medium text-slate-700">{user?.name}</p>
        <button
          type="button"
          onClick={logout}
          className="mt-1 rounded text-sm font-medium text-indigo-600 hover:text-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Logout
        </button>
      </div>
    </div>
  )
}

export default function Sidebar({ mobileOpen, onMobileClose }) {
  useEffect(() => {
    if (!mobileOpen) {
      return undefined
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onMobileClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen, onMobileClose])

  return (
    <>
      <aside className="hidden w-64 flex-none border-r border-slate-200 bg-white md:block">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={onMobileClose} aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Subjects menu"
            className="absolute inset-y-0 left-0 w-64 bg-white shadow-xl"
          >
            <SidebarContent onNavigate={onMobileClose} />
          </div>
        </div>
      )}
    </>
  )
}
