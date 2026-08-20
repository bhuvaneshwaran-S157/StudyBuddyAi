import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useSubjects } from '../context/SubjectsContext'
import { getReadinessStatus } from '../lib/readiness'
import Card from '../components/Card'
import Button from '../components/Button'
import IconButton from '../components/IconButton'
import Input from '../components/Input'
import Badge from '../components/Badge'
import ErrorAlert from '../components/ErrorAlert'
import Skeleton from '../components/Skeleton'
import ConfirmDialog from '../components/ConfirmDialog'
import { ChatIcon, MenuIcon, NotesIcon, PlusIcon, SparkleIcon, TrashIcon } from '../components/Icons'

function readiness(subject) {
  const status = getReadinessStatus(subject)
  const { chunkCount, embeddedCount } = subject

  if (status === 'empty') {
    return { tone: 'default', label: 'No notes yet' }
  }
  if (status === 'ready') {
    return { tone: 'green', label: `${chunkCount} chunks · ready` }
  }
  return { tone: 'amber', label: `${chunkCount} chunks · ${chunkCount - embeddedCount} not embedded` }
}

function SubjectCard({ subject, onDeleteRequest }) {
  const { tone, label } = readiness(subject)
  const createdDate = new Date(subject.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
  const canAsk = subject.embeddedCount > 0

  return (
    <Card className="group flex flex-col gap-4 p-5 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <NotesIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-semibold break-words text-fg">{subject.name}</h3>
            <p className="mt-0.5 text-xs text-subtle">Created {createdDate}</p>
          </div>
        </div>
        <IconButton
          label={`Delete ${subject.name}`}
          tone="danger"
          onClick={() => onDeleteRequest(subject)}
          className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-100"
        >
          <TrashIcon className="h-4 w-4" />
        </IconButton>
      </div>

      <Badge tone={tone} dot={tone !== 'default'} className="self-start">
        {label}
      </Badge>

      <div className="mt-auto flex gap-2 pt-1">
        <Link
          to={`/subjects/${subject.id}?panel=notes`}
          className="focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-medium text-fg transition-colors hover:bg-surface-2"
        >
          <NotesIcon className="h-4 w-4" />
          Notes
        </Link>
        {canAsk ? (
          <Link
            to={`/subjects/${subject.id}`}
            className="focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-sm font-medium text-brand-fg transition-colors hover:bg-brand-hover"
          >
            <ChatIcon className="h-4 w-4" />
            Ask
          </Link>
        ) : (
          <span title="Upload notes first so there's something to ask about" className="flex-1">
            <button
              type="button"
              disabled
              className="flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-sm font-medium text-brand-fg opacity-40"
            >
              <ChatIcon className="h-4 w-4" />
              Ask
            </button>
          </span>
        )}
      </div>
    </Card>
  )
}

function GetStartedSteps() {
  const steps = [
    { number: 1, label: 'Create a subject', detail: 'One per module or paper.' },
    { number: 2, label: 'Add your notes', detail: 'Paste text or drop a PDF.' },
    { number: 3, label: 'Ask anything', detail: 'Answers cite your own notes.' },
  ]

  return (
    <ol className="mb-8 grid gap-4 sm:grid-cols-3">
      {steps.map((step) => (
        <li key={step.number} className="rounded-xl border border-line bg-surface-2 p-4 text-center">
          <span className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-semibold text-brand-fg">
            {step.number}
          </span>
          <p className="text-sm font-medium text-fg">{step.label}</p>
          <p className="mt-0.5 text-xs text-subtle">{step.detail}</p>
        </li>
      ))}
    </ol>
  )
}

export default function SubjectsPage() {
  const { subjects, loading, error, createSubject, deleteSubject } = useSubjects()
  const { openMobileSidebar } = useOutletContext()

  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState('')
  const [createError, setCreateError] = useState('')
  const [creating, setCreating] = useState(false)

  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  function closeForm() {
    setShowForm(false)
    setName('')
    setNameError('')
    setCreateError('')
  }

  async function handleCreate(event) {
    event.preventDefault()
    setCreateError('')

    if (!name.trim()) {
      setNameError('Subject name is required.')
      return
    }
    setNameError('')

    setCreating(true)
    try {
      await createSubject(name.trim())
      closeForm()
    } catch (err) {
      setCreateError(err.message)
    } finally {
      setCreating(false)
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteSubject(pendingDelete.id)
      setPendingDelete(null)
    } catch (err) {
      setDeleteError(err.message)
    } finally {
      setDeleting(false)
    }
  }

  const createForm = (
    <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className="flex-1">
        <Input
          id="subject-name"
          label="Subject name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={nameError}
          placeholder="e.g. Java Basics"
        />
      </div>
      <div className="flex gap-2 sm:pt-7">
        <Button type="submit" loading={creating}>
          Create
        </Button>
        {showForm && (
          <Button type="button" variant="secondary" onClick={closeForm}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )

  const hasSubjects = Boolean(subjects && subjects.length > 0)

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <IconButton label="Open subjects menu" onClick={openMobileSidebar} className="-ml-2 md:hidden">
              <MenuIcon />
            </IconButton>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-fg sm:text-2xl">Subjects</h1>
              {hasSubjects && (
                <p className="text-sm text-subtle">
                  {subjects.length} subject{subjects.length === 1 ? '' : 's'} in your library
                </p>
              )}
            </div>
          </div>
          {!showForm && hasSubjects && (
            <Button onClick={() => setShowForm(true)} className="shrink-0">
              <PlusIcon className="h-4 w-4" />
              <span className="hidden sm:inline">New subject</span>
              <span className="sm:hidden">New</span>
            </Button>
          )}
        </div>

        {createError && (
          <div className="mb-4">
            <ErrorAlert message={createError} onDismiss={() => setCreateError('')} />
          </div>
        )}
        {deleteError && (
          <div className="mb-4">
            <ErrorAlert message={deleteError} onDismiss={() => setDeleteError('')} />
          </div>
        )}

        {showForm && hasSubjects && (
          <Card className="mb-6 animate-rise p-5">{createForm}</Card>
        )}

        {loading && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-48 rounded-2xl" />
            <Skeleton className="h-48 rounded-2xl" />
            <Skeleton className="h-48 rounded-2xl" />
          </div>
        )}

        {!loading && error && <ErrorAlert message={error} />}

        {!loading && !error && !hasSubjects && (
          <Card className="aurora overflow-hidden p-6 text-center sm:p-10">
            <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-brand to-accent text-white shadow-glow">
              <SparkleIcon className="h-7 w-7" />
            </span>
            <h2 className="text-xl font-semibold tracking-tight text-fg">Let&apos;s set up your first subject</h2>
            <p className="mx-auto mt-2 mb-8 max-w-md text-sm text-muted">
              A subject is one bucket of notes — a module, a paper, a chapter. Everything you ask is
              answered from the notes inside it.
            </p>
            <GetStartedSteps />
            <div className="mx-auto max-w-md text-left">{createForm}</div>
          </Card>
        )}

        {!loading && !error && hasSubjects && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((subject) => (
              <SubjectCard key={subject.id} subject={subject} onDeleteRequest={setPendingDelete} />
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Delete "${pendingDelete?.name}"?`}
        message="This permanently deletes the subject along with all of its notes and chat history. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
        loading={deleting}
      />
    </div>
  )
}
