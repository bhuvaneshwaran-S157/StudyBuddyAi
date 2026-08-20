import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSubjects } from '../context/SubjectsContext'
import { getReadinessStatus } from '../lib/readiness'
import Logo from './Logo'
import Skeleton from './Skeleton'
import ThemeToggle from './ThemeToggle'
import IconButton from './IconButton'
import { CloseIcon, LogoutIcon, PlusIcon, SearchIcon } from './Icons'

// Below this many subjects the list is short enough to scan by eye, so the
// filter box would be more clutter than help.
const FILTER_THRESHOLD = 6

const DOT_CLASSES = {
  ready: 'bg-success',
  partial: 'bg-warning',
  empty: 'border border-line-strong bg-transparent',
}

const DOT_TITLES = {
  ready: 'Ready — all notes embedded',
  partial: 'Partly embedded — some notes are still processing',
  empty: 'No notes uploaded yet',
}

function initialsOf(name) {
  return (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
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
        className="focus-ring flex w-full items-center gap-2 rounded-xl border border-dashed border-line px-3 py-2 text-sm font-medium text-muted transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand"
      >
        <PlusIcon className="h-4 w-4" />
        New subject
      </button>
    )
  }

  return (
    <div>
      <input
        ref={inputRef}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => !name.trim() && cancel()}
        disabled={submitting}
        placeholder="Subject name"
        aria-label="New subject name"
        aria-invalid={Boolean(error)}
        className={`w-full rounded-xl border bg-surface px-3 py-2 text-sm text-fg placeholder:text-subtle focus:outline-none focus-visible:ring-2 disabled:opacity-60 ${
          error
            ? 'border-danger focus-visible:ring-danger/30'
            : 'border-brand focus-visible:border-brand focus-visible:ring-brand/30'
        }`}
      />
      {error ? (
        <p className="mt-1 px-1 text-xs text-danger">{error}</p>
      ) : (
        <p className="mt-1 px-1 text-xs text-subtle">Enter to create · Esc to cancel</p>
      )}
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
      className={`focus-ring group relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors ${
        isActive ? 'bg-brand-soft font-medium text-brand' : 'text-muted hover:bg-surface-2 hover:text-fg'
      }`}
    >
      {/* The active marker is a bar rather than a background alone - it stays
          visible for anyone who can't easily tell the two tints apart. */}
      {isActive && <span className="absolute top-1/2 -left-2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand" />}
      <span title={DOT_TITLES[status]} className={`h-2 w-2 shrink-0 rounded-full ${DOT_CLASSES[status]}`} />
      <span className="min-w-0 flex-1 truncate">{subject.name}</span>
      <span
        className={`shrink-0 rounded-md px-1.5 py-0.5 text-xs tabular-nums transition-colors ${
          isActive ? 'text-brand' : 'text-subtle group-hover:bg-surface-3'
        }`}
      >
        {subject.chunkCount}
      </span>
    </Link>
  )
}

function SidebarContent({ onNavigate, onMobileClose }) {
  const { subjects, loading, error } = useSubjects()
  const { user, logout } = useAuth()
  const location = useLocation()
  const [filter, setFilter] = useState('')

  // Sidebar is rendered by the layout route, outside the nested route that
  // actually matches `:id` - useParams() wouldn't see it here, so the active
  // subject is read straight off the URL instead.
  const activeId = location.pathname.match(/^\/subjects\/(\d+)/)?.[1]

  const visibleSubjects = useMemo(() => {
    if (!subjects) {
      return []
    }
    const needle = filter.trim().toLowerCase()
    return needle ? subjects.filter((subject) => subject.name.toLowerCase().includes(needle)) : subjects
  }, [subjects, filter])

  const showFilter = (subjects?.length ?? 0) >= FILTER_THRESHOLD

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex flex-none items-center justify-between gap-2 border-b border-line px-4 py-3.5">
        <Link to="/subjects" onClick={onNavigate} className="focus-ring rounded-lg">
          <Logo />
        </Link>
        {onMobileClose && (
          <IconButton label="Close menu" onClick={onMobileClose} className="md:hidden">
            <CloseIcon />
          </IconButton>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <p className="px-2 pb-2 text-[11px] font-semibold tracking-widest text-subtle uppercase">Subjects</p>

        {showFilter && (
          <div className="relative mb-2">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-subtle" />
            <input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="Filter subjects"
              aria-label="Filter subjects"
              className="w-full rounded-xl border border-line bg-surface-2 py-2 pr-3 pl-9 text-sm text-fg placeholder:text-subtle focus:outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
            />
          </div>
        )}

        {loading && (
          <div className="flex flex-col gap-1.5 px-1">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-11/12" />
            <Skeleton className="h-9 w-10/12" />
          </div>
        )}

        {!loading && error && (
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>
        )}

        {!loading && !error && subjects && subjects.length === 0 && (
          <p className="px-2 py-3 text-xs text-subtle">No subjects yet — create your first one below.</p>
        )}

        {!loading && !error && visibleSubjects.length > 0 && (
          <nav aria-label="Subjects" className="flex flex-col gap-0.5">
            {visibleSubjects.map((subject) => (
              <SubjectRow
                key={subject.id}
                subject={subject}
                isActive={String(subject.id) === activeId}
                onNavigate={onNavigate}
              />
            ))}
          </nav>
        )}

        {!loading && !error && subjects?.length > 0 && visibleSubjects.length === 0 && (
          <p className="px-2 py-3 text-xs text-subtle">No subject matches "{filter}".</p>
        )}

        <div className="mt-3">
          <NewSubjectForm />
        </div>
      </div>

      <div className="flex-none border-t border-line p-3">
        <div className="flex items-center gap-2.5 rounded-xl px-1 py-1">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand to-accent text-xs font-semibold text-white">
            {initialsOf(user?.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-fg">{user?.name}</p>
            <p className="truncate text-xs text-subtle">{user?.email}</p>
          </div>
          <IconButton label="Log out" onClick={logout}>
            <LogoutIcon className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="mt-2 flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2">
          <span className="text-xs font-medium text-muted">Appearance</span>
          <ThemeToggle />
        </div>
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
      <aside className="hidden w-72 flex-none border-r border-line md:block">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 animate-fade-in bg-black/50 backdrop-blur-sm" onClick={onMobileClose} aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Subjects menu"
            className="absolute inset-y-0 left-0 w-[85%] max-w-xs animate-slide-in border-r border-line shadow-pop"
          >
            <SidebarContent onNavigate={onMobileClose} onMobileClose={onMobileClose} />
          </div>
        </div>
      )}
    </>
  )
}
