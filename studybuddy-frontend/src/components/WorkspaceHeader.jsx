import { useEffect, useRef, useState } from 'react'
import Badge from './Badge'
import Button from './Button'
import IconButton from './IconButton'
import { MenuIcon, MoreIcon, NotesIcon, TrashIcon } from './Icons'
import { getReadinessStatus } from '../lib/readiness'

function readinessPill(subject) {
  const status = getReadinessStatus(subject)
  const { chunkCount, embeddedCount } = subject
  const noteWord = chunkCount === 1 ? 'note' : 'notes'

  if (status === 'empty') {
    return { tone: 'default', label: 'No notes yet' }
  }
  if (status === 'ready') {
    return { tone: 'green', label: `${chunkCount} ${noteWord} · ready` }
  }
  return { tone: 'amber', label: `${chunkCount} ${noteWord} · ${chunkCount - embeddedCount} not embedded` }
}

// Destructive actions live behind this menu on purpose - "Delete subject"
// cascades to notes and chat history, so it shouldn't sit next to a button
// clicked every day.
function OverflowMenu({ hasHistory, onClearHistory, onDeleteSubject }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) {
      return undefined
    }

    function handlePointerDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <IconButton
        label="More actions"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={open ? 'bg-surface-2 text-fg' : ''}
      >
        <MoreIcon />
      </IconButton>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-2 w-56 animate-pop overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-pop"
        >
          <button
            type="button"
            role="menuitem"
            disabled={!hasHistory}
            onClick={() => {
              setOpen(false)
              onClearHistory()
            }}
            className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-fg transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
          >
            <TrashIcon className="h-4 w-4 shrink-0 opacity-70" />
            Clear chat history
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onDeleteSubject()
            }}
            className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-danger transition-colors hover:bg-danger-soft"
          >
            <TrashIcon className="h-4 w-4 shrink-0" />
            Delete subject
          </button>
        </div>
      )}
    </div>
  )
}

export default function WorkspaceHeader({
  subject,
  hasHistory,
  onOpenNotes,
  onOpenSidebar,
  onRequestClearHistory,
  onRequestDeleteSubject,
}) {
  const pill = readinessPill(subject)

  return (
    <header className="flex flex-none items-center justify-between gap-3 border-b border-line bg-surface/80 px-3 py-3 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <IconButton label="Open subjects menu" onClick={onOpenSidebar} className="-ml-1 md:hidden">
          <MenuIcon />
        </IconButton>
        {/* Wrapping rather than shrinking: on a narrow screen the readiness
            pill drops under the title instead of squeezing the subject name
            down to an ellipsis. */}
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 truncate text-base font-semibold text-fg sm:text-lg">{subject.name}</h1>
          <Badge tone={pill.tone} dot={pill.tone !== 'default'}>
            {pill.label}
          </Badge>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Button id="notes-panel-trigger" variant="secondary" onClick={onOpenNotes}>
          <NotesIcon className="h-4 w-4" />
          <span className="hidden sm:inline">Notes</span>
        </Button>
        <OverflowMenu
          hasHistory={hasHistory}
          onClearHistory={onRequestClearHistory}
          onDeleteSubject={onRequestDeleteSubject}
        />
      </div>
    </header>
  )
}
