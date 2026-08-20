import { useEffect, useRef, useState } from 'react'
import { useApi } from '../hooks/useApi'
import { useSubjects } from '../context/SubjectsContext'
import { uploadNotes, listChunks, reembed, deleteChunk, extractFromFile } from '../api/notes'
import Button from './Button'
import IconButton from './IconButton'
import Badge from './Badge'
import ErrorAlert from './ErrorAlert'
import Spinner from './Spinner'
import Skeleton from './Skeleton'
import ConfirmDialog from './ConfirmDialog'
import { CheckIcon, CloseIcon, NotesIcon, RefreshIcon, TrashIcon, UploadIcon } from './Icons'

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

// One shape for the three coloured status boxes in this panel (extract result,
// upload result, retry result) so they can't drift apart visually.
function StatusBanner({ tone, children }) {
  const classes =
    tone === 'warning'
      ? 'border-warning/30 bg-warning-soft text-warning'
      : 'border-success/30 bg-success-soft text-success'

  return <div className={`animate-rise rounded-xl border px-4 py-3 text-sm ${classes}`}>{children}</div>
}

function ChunkItem({ chunk, index, onDeleteRequest }) {
  const [expanded, setExpanded] = useState(false)
  const createdDate = new Date(chunk.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  return (
    <li className="group rounded-xl border border-line bg-surface p-4 transition-colors hover:border-line-strong">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-xs font-medium text-subtle tabular-nums">
            #{index + 1}
          </span>
          <Badge tone={chunk.embedded ? 'green' : 'amber'} dot>
            {chunk.embedded ? 'Embedded' : 'Not embedded'}
          </Badge>
          <span className="text-xs text-subtle">{createdDate}</span>
        </div>
        <IconButton
          label={`Delete chunk ${index + 1}`}
          tone="danger"
          onClick={() => onDeleteRequest(chunk)}
          className="p-1.5 opacity-60 transition-opacity group-hover:opacity-100"
        >
          <TrashIcon className="h-4 w-4" />
        </IconButton>
      </div>
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className={`focus-ring w-full rounded-md text-left text-sm leading-relaxed text-muted ${
          expanded ? '' : 'line-clamp-3'
        }`}
      >
        {chunk.content}
      </button>
      <p className="mt-1.5 text-xs text-subtle">{expanded ? 'Click to collapse' : 'Click to expand'}</p>
    </li>
  )
}

// Slides in over the chat rather than navigating to a separate page - the
// whole point is being able to check your notes and come back without
// losing the conversation underneath. Nothing here touches chat state.
export default function NotesPanel({ subjectId, onClose }) {
  const { refreshSubjects } = useSubjects()
  const panelRef = useRef(null)
  const closeButtonRef = useRef(null)
  const textareaRef = useRef(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    closeButtonRef.current?.focus()
  }, [])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll(
          'button:not(:disabled), [href], input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        )
        if (focusable.length === 0) {
          return
        }
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const {
    data: chunks,
    loading: chunksLoading,
    error: chunksError,
    refetch: refetchChunks,
  } = useApi(() => listChunks(subjectId), [subjectId])

  const [notesText, setNotesText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [banner, setBanner] = useState(null)
  const [retrying, setRetrying] = useState(false)

  const [pendingDeleteChunk, setPendingDeleteChunk] = useState(null)
  const [deletingChunk, setDeletingChunk] = useState(false)
  const [deleteChunkError, setDeleteChunkError] = useState('')

  const [selectedFile, setSelectedFile] = useState(null)
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState('')
  const [extractInfo, setExtractInfo] = useState(null)
  const [dragging, setDragging] = useState(false)

  const charCount = notesText.length
  const overLimit = charCount > MAX_NOTES_LENGTH
  const usedPercent = Math.min(100, Math.round((charCount / MAX_NOTES_LENGTH) * 100))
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
      setSelectedFile(null)
      setExtractInfo(null)
      await refetchChunks()
      await refreshSubjects()
    } catch (err) {
      setUploadError(err.message)
    } finally {
      setUploading(false)
    }
  }

  async function extract(file) {
    setSelectedFile(file)
    setExtracting(true)
    setExtractError('')
    setExtractInfo(null)
    setBanner(null)

    try {
      const result = await extractFromFile(subjectId, file)
      setNotesText(result.text)

      // estimatedChunks <= 1 on a document long enough to obviously have
      // more than one paragraph means the reflow lost the paragraph breaks -
      // the fix is for the student to add blank lines by hand before saving.
      const lostParagraphBreaks = result.estimatedChunks <= 1 && result.characterCount > 2000
      const chunkLabel = `${result.estimatedChunks} chunk${result.estimatedChunks === 1 ? '' : 's'}`
      const message = lostParagraphBreaks
        ? `Extracted ${result.characterCount.toLocaleString()} characters from ${result.fileName} — about ${chunkLabel}. ` +
          'Paragraph breaks may have been lost - add a blank line between paragraphs by hand before uploading.'
        : `Extracted ${result.characterCount.toLocaleString()} characters from ${result.fileName} — about ${chunkLabel}. ` +
          'Check the text below, then click Upload.'

      setExtractInfo({ message, warning: lostParagraphBreaks })
      textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    } catch (err) {
      setExtractError(err.message)
    } finally {
      setExtracting(false)
    }
  }

  async function handleFileChange(event) {
    const file = event.target.files[0]
    if (file) {
      await extract(file)
    }
    event.target.value = ''
  }

  // dragleave also fires when the pointer crosses onto a child element inside
  // the drop zone, which would flicker the highlight off. Only clear it once
  // the pointer has genuinely left the box.
  function handleDragLeave(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setDragging(false)
    }
  }

  // Dropping a file straight onto the box is how people expect uploads to
  // work; the hidden file input stays for keyboard and screen reader users.
  function handleDrop(event) {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file && !extracting) {
      extract(file)
    }
  }

  async function handleRetryEmbedding() {
    setRetrying(true)
    setUploadError('')
    try {
      const result = await reembed(subjectId)
      setBanner(buildBanner(result, 'reembed'))
      await refetchChunks()
      await refreshSubjects()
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
      await refreshSubjects()
    } catch (err) {
      setDeleteChunkError(err.message)
    } finally {
      setDeletingChunk(false)
    }
  }

  const allEmbedded = totalChunks > 0 && embeddedChunks === totalChunks

  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 animate-fade-in bg-black/50 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Notes"
        className="absolute inset-y-0 right-0 flex w-full max-w-2xl animate-slide-in flex-col border-l border-line bg-canvas shadow-pop"
      >
        <div className="flex flex-none items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <NotesIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-fg">Notes</h2>
              <p className="truncate text-xs text-subtle">
                {totalChunks} chunk{totalChunks === 1 ? '' : 's'} · {embeddedChunks} embedded
              </p>
            </div>
          </div>
          <IconButton label="Close notes panel" onClick={onClose} ref={closeButtonRef}>
            <CloseIcon />
          </IconButton>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <section>
            <h3 className="text-sm font-semibold text-fg">Add notes</h3>
            <p className="mt-1 mb-3 text-sm text-muted">
              Separate topics with a blank line — each paragraph becomes one searchable chunk.
            </p>

            <div
              onDragOver={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`mb-4 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                dragging ? 'border-brand bg-brand-soft' : 'border-line bg-surface'
              }`}
            >
              <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-surface-2 text-muted">
                <UploadIcon />
              </span>
              <input
                ref={fileInputRef}
                id="notes-file"
                type="file"
                accept=".pdf,.docx,.txt"
                onChange={handleFileChange}
                disabled={extracting}
                className="sr-only"
              />
              <Button variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={extracting}>
                Choose a file
              </Button>
              <p className="mt-2.5 text-xs text-muted">
                or drop a PDF, Word document, or text file here — we'll pull the text out so you can
                check it before saving.
              </p>
              {selectedFile && (
                <p className="mt-2 text-xs font-medium text-fg">
                  {selectedFile.name} · {Math.max(1, Math.round(selectedFile.size / 1024))} KB
                </p>
              )}
              {extracting && (
                <div className="mt-3 flex items-center justify-center gap-2 text-sm text-muted">
                  <Spinner size="sm" className="text-brand" />
                  Reading your file…
                </div>
              )}
            </div>

            {extractError && (
              <div className="mb-3">
                <ErrorAlert message={extractError} onDismiss={() => setExtractError('')} />
              </div>
            )}

            {extractInfo && (
              <div className="mb-3">
                <StatusBanner tone={extractInfo.warning ? 'warning' : 'success'}>
                  {extractInfo.message}
                </StatusBanner>
              </div>
            )}

            {uploadError && (
              <div className="mb-3">
                <ErrorAlert message={uploadError} onDismiss={() => setUploadError('')} />
              </div>
            )}

            {banner && (
              <div className="mb-3">
                <StatusBanner tone={banner.tone}>
                  <p>{banner.message}</p>
                  <p className="mt-1 font-semibold">{banner.countLabel}</p>
                  {banner.tone === 'warning' && (
                    <Button variant="secondary" size="sm" loading={retrying} onClick={handleRetryEmbedding} className="mt-3">
                      <RefreshIcon className="h-3.5 w-3.5" />
                      Retry embedding
                    </Button>
                  )}
                </StatusBanner>
              </div>
            )}

            <form onSubmit={handleUpload}>
              <label htmlFor="notes" className="sr-only">
                Notes
              </label>
              <textarea
                id="notes"
                ref={textareaRef}
                value={notesText}
                onChange={(event) => setNotesText(event.target.value)}
                disabled={uploading}
                rows={12}
                placeholder="Paste your notes here…"
                className={`w-full resize-y rounded-xl border bg-surface px-3.5 py-3 font-mono text-sm leading-relaxed text-fg placeholder:text-subtle focus:outline-none focus-visible:ring-2 disabled:opacity-60 ${
                  overLimit
                    ? 'border-danger focus-visible:ring-danger/30'
                    : 'border-line focus-visible:border-brand focus-visible:ring-brand/30'
                }`}
              />

              <div className="mt-2 flex items-center gap-3">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <span
                    className={`block h-full rounded-full transition-all ${overLimit ? 'bg-danger' : 'bg-brand'}`}
                    style={{ width: `${usedPercent}%` }}
                  />
                </span>
                <span className={`text-xs tabular-nums ${overLimit ? 'font-medium text-danger' : 'text-subtle'}`}>
                  {charCount.toLocaleString()} / {MAX_NOTES_LENGTH.toLocaleString()}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button type="submit" loading={uploading} disabled={overLimit || !notesText.trim()}>
                  Upload notes
                </Button>
                <span className="text-xs text-subtle">Embedding can take a few seconds.</span>
              </div>
            </form>
          </section>

          <section className="mt-8 border-t border-line pt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">
                Your chunks
                {allEmbedded && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                    <CheckIcon className="h-3.5 w-3.5" />
                    all embedded
                  </span>
                )}
              </h3>
              {totalChunks > 0 && embeddedChunks < totalChunks && (
                <Button variant="secondary" size="sm" loading={retrying} onClick={handleRetryEmbedding}>
                  <RefreshIcon className="h-3.5 w-3.5" />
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
              <div className="flex flex-col gap-3">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            )}

            {!chunksLoading && chunksError && <ErrorAlert message={chunksError} />}

            {!chunksLoading && !chunksError && totalChunks === 0 && (
              <div className="rounded-xl border border-dashed border-line py-10 text-center">
                <p className="text-sm text-muted">No notes uploaded yet.</p>
                <p className="mt-1 text-xs text-subtle">Paste some above to get started.</p>
              </div>
            )}

            {!chunksLoading && !chunksError && totalChunks > 0 && (
              <ul className="flex flex-col gap-3">
                {chunks.map((chunk, index) => (
                  <ChunkItem key={chunk.id} chunk={chunk} index={index} onDeleteRequest={setPendingDeleteChunk} />
                ))}
              </ul>
            )}
          </section>
        </div>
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
