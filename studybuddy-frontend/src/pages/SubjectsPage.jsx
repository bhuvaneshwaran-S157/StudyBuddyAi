import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useSubjects } from '../context/SubjectsContext'
import { getReadinessStatus } from '../lib/readiness'
import Card from '../components/Card'
import Button from '../components/Button'
import Input from '../components/Input'
import ErrorAlert from '../components/ErrorAlert'
import Spinner from '../components/Spinner'
import ConfirmDialog from '../components/ConfirmDialog'
import TrashIcon from '../components/TrashIcon'
import MenuIcon from '../components/MenuIcon'

function readiness(subject) {
  const status = getReadinessStatus(subject)
  const { chunkCount, embeddedCount } = subject

  if (status === 'empty') {
    return { label: 'No notes yet', dot: null }
  }
  if (status === 'ready') {
    return { label: `${chunkCount} chunks · ready`, dot: 'green' }
  }
  return { label: `${chunkCount} chunks · ${chunkCount - embeddedCount} not embedded`, dot: 'amber' }
}

function SubjectCard({ subject, onDeleteRequest }) {
  const { label, dot } = readiness(subject)
  const createdDate = new Date(subject.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
  const canAsk = subject.embeddedCount > 0

  return (
    <Card className="flex flex-col gap-3 p-6">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-lg font-semibold break-words text-slate-900">{subject.name}</h3>
        <button
          type="button"
          onClick={() => onDeleteRequest(subject)}
          aria-label={`Delete ${subject.name}`}
          className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          <TrashIcon />
        </button>
      </div>

      <p className="text-xs text-slate-500">Created {createdDate}</p>

      <div className="flex items-center gap-2 text-sm">
        {dot && (
          <span className={`inline-block h-2 w-2 rounded-full ${dot === 'green' ? 'bg-green-500' : 'bg-amber-500'}`} />
        )}
        <span className={dot ? 'text-slate-700' : 'text-slate-400'}>{label}</span>
      </div>

      <div className="mt-2 flex gap-2">
        <Link
          to={`/subjects/${subject.id}?panel=notes`}
          className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-center text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Add notes
        </Link>
        {canAsk ? (
          <Link
            to={`/subjects/${subject.id}`}
            className="flex-1 rounded-md bg-indigo-600 px-3 py-2 text-center text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Ask
          </Link>
        ) : (
          <span title="Upload notes first so there's something to ask about" className="flex-1">
            <button
              type="button"
              disabled
              className="w-full cursor-not-allowed rounded-md bg-indigo-300 px-3 py-2 text-center text-sm font-medium text-white"
            >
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
    { number: 1, label: 'Create a subject' },
    { number: 2, label: 'Add your notes' },
    { number: 3, label: 'Ask anything' },
  ]

  return (
    <ol className="mx-auto mb-6 flex max-w-xl flex-col gap-4 sm:flex-row sm:justify-between">
      {steps.map((step) => (
        <li key={step.number} className="flex flex-1 flex-col items-center gap-1 text-center">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
            {step.number}
          </span>
          <span className="text-sm text-slate-600">{step.label}</span>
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
    <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row sm:items-end">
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
      <div className="flex gap-2">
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
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openMobileSidebar}
            aria-label="Open subjects menu"
            className="-ml-1 rounded p-1 text-slate-500 hover:bg-slate-100 md:hidden"
          >
            <MenuIcon />
          </button>
          <h1 className="text-2xl font-semibold text-slate-900">Subjects</h1>
        </div>
        {!showForm && hasSubjects && <Button onClick={() => setShowForm(true)}>+ New subject</Button>}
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

      {showForm && hasSubjects && <Card className="mb-6 p-6">{createForm}</Card>}

      {loading && (
        <div className="flex justify-center py-16">
          <Spinner size="lg" className="text-indigo-600" />
        </div>
      )}

      {!loading && error && <ErrorAlert message={error} />}

      {!loading && !error && !hasSubjects && (
        <Card className="p-8">
          <h2 className="mb-6 text-center text-lg font-semibold text-slate-900">Get started</h2>
          <GetStartedSteps />
          <div className="mx-auto max-w-sm text-left">{createForm}</div>
        </Card>
      )}

      {!loading && !error && hasSubjects && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => (
            <SubjectCard key={subject.id} subject={subject} onDeleteRequest={setPendingDelete} />
          ))}
        </div>
      )}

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
