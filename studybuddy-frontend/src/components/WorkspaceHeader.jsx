import { useEffect, useRef, useState } from 'react'
import Badge from './Badge'
import Button from './Button'
import MenuIcon from './MenuIcon'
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
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More actions"
        className="rounded-md px-2 py-1.5 text-lg leading-none text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        ⋯
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-10 mt-2 w-52 rounded-md border border-slate-200 bg-white py-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            disabled={!hasHistory}
            onClick={() => {
              setOpen(false)
              onClearHistory()
            }}
            className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear chat history
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onDeleteSubject()
            }}
            className="block w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50"
          >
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
    <header className="flex flex-none items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open subjects menu"
          className="-ml-1 shrink-0 rounded p-1 text-slate-500 hover:bg-slate-100 md:hidden"
        >
          <MenuIcon />
        </button>
        <h1 className="truncate text-lg font-semibold text-slate-900">{subject.name}</h1>
        <Badge tone={pill.tone}>{pill.label}</Badge>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button id="notes-panel-trigger" variant="secondary" onClick={onOpenNotes}>
          Notes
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
