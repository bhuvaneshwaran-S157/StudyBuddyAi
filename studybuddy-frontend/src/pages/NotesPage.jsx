import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApi } from '../hooks/useApi'
import { listSubjects } from '../api/subjects'
import { uploadNotes, listChunks, reembed, deleteChunk } from '../api/notes'
import Card from '../components/Card'
import Button from '../components/Button'
import Badge from '../components/Badge'
import ErrorAlert from '../components/ErrorAlert'
import Spinner from '../components/Spinner'
import ConfirmDialog from '../components/ConfirmDialog'
import TrashIcon from '../components/TrashIcon'

const MAX_NOTES_LENGTH = 100_000

// Upload and reembed return differently-shaped responses (chunksCreated vs.
// chunksAttempted), so both are normalized into one banner shape here rather
// than branching on the raw response everywhere it's rendered.
function buildBanner(result, kind) {
  const total = kind === 'upload' ? result.chunksCreated : result.chunksAttempted
  const embedded = result.chunksEmbedded
  const isPartial = embedded < total

  return {
    tone: isPartial ? 'warning' : 'success',
    message: result.message,
    countLabel:
      kind === 'upload'
        ? `${total} chunk${total === 1 ? '' : 's'} created · ${embedded} embedded`
        : `${embedded} of ${total} re-embedded`,
  }
}

function ChunkItem({ chunk, index, onDeleteRequest }) {
  const [expanded, setExpanded] = useState(false)
  const createdDate = new Date(chunk.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  return (
    <li className="rounded-lg border border-slate-200 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-400">#{index + 1}</span>
          <Badge tone={chunk.embedded ? 'green' : 'amber'}>
            {chunk.embedded ? 'Embedded' : 'Not embedded'}
          </Badge>
          <span className="text-xs text-slate-400">{createdDate}</span>
        </div>
        <button
          type="button"
          onClick={() => onDeleteRequest(chunk)}
          aria-label={`Delete chunk ${index + 1}`}
          className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          <TrashIcon />
        </button>
      </div>
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className={`text-left text-sm text-slate-700 ${expanded ? '' : 'line-clamp-3'}`}
      >
        {chunk.content}
      </button>
    </li>
  )
}

function SubjectNotFoundPanel() {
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

export default function NotesPage() {
  const { id: subjectId } = useParams()

  const { data: subjects, loading: subjectsLoading, error: subjectsError } = useApi(listSubjects, [])
  const subject = subjects?.find((s) => String(s.id) === subjectId)
  const subjectNotFound = !subjectsLoading && !subjectsError && Boolean(subjects) && !subject

  const {
    data: chunks,
    loading: chunksLoading,
    error: chunksError,
    refetch: refetchChunks,
  } = useApi(subject ? () => listChunks(subjectId) : null, [subject, subjectId])

  const [notesText, setNotesText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [banner, setBanner] = useState(null)
  const [retrying, setRetrying] = useState(false)

  const [pendingDeleteChunk, setPendingDeleteChunk] = useState(null)
  const [deletingChunk, setDeletingChunk] = useState(false)
  const [deleteChunkError, setDeleteChunkError] = useState('')

  const charCount = notesText.length
  const overLimit = charCount > MAX_NOTES_LENGTH
  const totalChunks = chunks?.length ?? 0
  const embeddedChunks = chunks?.filter((chunk) => chunk.embedded).length ?? 0

  async function handleUpload(event) {
    event.preventDefault()
    setUploadError('')
    setBanner(null)

    if (!notesText.trim()) {
      setUploadError('Paste some notes before uploading.')
      return
    }
    if (overLimit) {
      setUploadError(`Notes are too long (max ${MAX_NOTES_LENGTH.toLocaleString()} characters).`)
      return
    }

    setUploading(true)
    try {
      const result = await uploadNotes(subjectId, notesText)
      setBanner(buildBanner(result, 'upload'))
      setNotesText('')
      await refetchChunks()
    } catch (err) {
      setUploadError(err.message)
    } finally {
      setUploading(false)
    }
  }

  async function handleRetryEmbedding() {
    setRetrying(true)
    setUploadError('')
    try {
      const result = await reembed(subjectId)
      setBanner(buildBanner(result, 'reembed'))
      await refetchChunks()
    } catch (err) {
      setUploadError(err.message)
    } finally {
      setRetrying(false)
    }
  }

  async function handleConfirmDeleteChunk() {
    setDeletingChunk(true)
    setDeleteChunkError('')
    try {
      await deleteChunk(pendingDeleteChunk.id)
      setPendingDeleteChunk(null)
      await refetchChunks()
    } catch (err) {
      setDeleteChunkError(err.message)
    } finally {
      setDeletingChunk(false)
    }
  }

  if (subjectsLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" className="text-indigo-600" />
      </div>
    )
  }

  if (subjectsError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <ErrorAlert message={subjectsError} />
      </div>
    )
  }

  if (subjectNotFound) {
    return <SubjectNotFoundPanel />
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <Link to="/subjects" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
          ← Back to subjects
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">{subject.name}</h1>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: paste notes */}
        <Card className="p-6">
          <h2 className="mb-1 text-lg font-semibold text-slate-900">Add notes</h2>
          <p className="mb-3 text-sm text-slate-500">
            Separate topics with a blank line — each paragraph becomes one searchable chunk.
          </p>

          {uploadError && (
            <div className="mb-3">
              <ErrorAlert message={uploadError} onDismiss={() => setUploadError('')} />
            </div>
          )}

          {banner && (
            <div
              className={`mb-3 rounded-md border px-4 py-3 text-sm ${
                banner.tone === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-green-200 bg-green-50 text-green-800'
              }`}
            >
              <p>{banner.message}</p>
              <p className="mt-1 font-medium">{banner.countLabel}</p>
              {banner.tone === 'warning' && (
                <Button variant="secondary" loading={retrying} onClick={handleRetryEmbedding} className="mt-3">
                  Retry embedding
                </Button>
              )}
            </div>
          )}

          <form onSubmit={handleUpload}>
            <label htmlFor="notes" className="sr-only">
              Notes
            </label>
            <textarea
              id="notes"
              value={notesText}
              onChange={(event) => setNotesText(event.target.value)}
              disabled={uploading}
              rows={16}
              placeholder="Paste your notes here..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 shadow-sm focus:outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500"
            />
            <div className={`mt-1 text-right text-xs ${overLimit ? 'font-medium text-red-600' : 'text-slate-400'}`}>
              {charCount.toLocaleString()} / {MAX_NOTES_LENGTH.toLocaleString()} characters
            </div>

            <div className="mt-3 flex items-center gap-3">
              <Button type="submit" loading={uploading} disabled={overLimit}>
                Upload notes
              </Button>
              <span className="text-xs text-slate-500">Embedding can take a few seconds.</span>
            </div>
          </form>
        </Card>

        {/* Right: existing chunks */}
        <Card className="p-6">
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <h2 className="text-sm font-medium text-slate-700">
              {totalChunks} chunk{totalChunks === 1 ? '' : 's'} · {embeddedChunks} embedded
            </h2>
            {totalChunks > 0 && embeddedChunks < totalChunks && (
              <Button variant="secondary" loading={retrying} onClick={handleRetryEmbedding}>
                Retry embedding
              </Button>
            )}
          </div>

          {deleteChunkError && (
            <div className="mb-3">
              <ErrorAlert message={deleteChunkError} onDismiss={() => setDeleteChunkError('')} />
            </div>
          )}

          {chunksLoading && (
            <div className="flex justify-center py-8">
              <Spinner className="text-indigo-600" />
            </div>
          )}

          {!chunksLoading && chunksError && <ErrorAlert message={chunksError} />}

          {!chunksLoading && !chunksError && totalChunks === 0 && (
            <p className="py-8 text-center text-sm text-slate-500">
              No notes uploaded yet. Paste some on the left to get started.
            </p>
          )}

          {!chunksLoading && !chunksError && totalChunks > 0 && (
            <ul className="flex flex-col gap-3">
              {chunks.map((chunk, index) => (
                <ChunkItem
                  key={chunk.id}
                  chunk={chunk}
                  index={index}
                  onDeleteRequest={setPendingDeleteChunk}
                />
              ))}
            </ul>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDeleteChunk)}
        title="Delete this chunk?"
        message="This permanently removes this piece of your notes from the subject. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleConfirmDeleteChunk}
        onCancel={() => setPendingDeleteChunk(null)}
        loading={deletingChunk}
      />
    </div>
  )
}
