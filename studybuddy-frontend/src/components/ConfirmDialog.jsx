import { useEffect } from 'react'
import Button from './Button'
import { AlertIcon } from './Icons'

// A deliberate extra click before anything destructive - deleting a subject
// cascades to its notes and chat history, and that shouldn't be one misclick
// away.
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  loading = false,
}) {
  // Escape cancels, but only while a request isn't in flight - dismissing the
  // dialog mid-delete would hide the spinner and the error that follows it.
  useEffect(() => {
    if (!open || loading) {
      return undefined
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onCancel()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, loading, onCancel])

  if (!open) {
    return null
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div className="absolute inset-0 animate-fade-in bg-black/50 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        className="relative w-full max-w-md animate-pop rounded-2xl border border-line bg-surface p-6 shadow-pop"
      >
        <div className="flex gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AlertIcon />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold break-words text-fg">{title}</h2>
            <p className="mt-1.5 text-sm text-muted">{message}</p>
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
