import { useState } from 'react'
import { useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import { useApi } from '../hooks/useApi'
import { useSubjects } from '../context/SubjectsContext'
import { getHistory, clearHistory } from '../api/chat'
import ChatPanel from '../components/ChatPanel'
import NotesPanel from '../components/NotesPanel'
import WorkspaceHeader from '../components/WorkspaceHeader'
import ConfirmDialog from '../components/ConfirmDialog'
import ErrorAlert from '../components/ErrorAlert'
import IconButton from '../components/IconButton'
import Spinner from '../components/Spinner'
import SubjectNotFoundPanel from '../components/SubjectNotFoundPanel'
import { MenuIcon } from '../components/Icons'

// The loading / error / not-found states render before the real header exists,
// so they get this stripped-down one - otherwise there'd be no way back to the
// sidebar on a phone.
function FallbackHeader({ onOpenSidebar }) {
  return (
    <header className="flex flex-none items-center gap-2 border-b border-line bg-surface px-3 py-3 md:hidden">
      <IconButton label="Open subjects menu" onClick={onOpenSidebar} className="-ml-1">
        <MenuIcon />
      </IconButton>
    </header>
  )
}

export default function SubjectWorkspace() {
  const { id: subjectId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const { openMobileSidebar } = useOutletContext()
  const navigate = useNavigate()

  const { subjects, loading: subjectsLoading, error: subjectsError, deleteSubject } = useSubjects()
  const subject = subjects?.find((s) => String(s.id) === subjectId)
  const subjectNotFound = !subjectsLoading && !subjectsError && Boolean(subjects) && !subject
  // A primitive, not the subject object itself: refreshSubjects() (e.g.
  // after a notes upload in the panel) gives every subject a new object
  // identity even when nothing relevant to the chat changed. Depending on
  // that identity would re-trigger this fetch and reseed messages below,
  // silently wiping out a question that's still in flight.
  const subjectExists = Boolean(subject)

  // The notes panel's open/closed state lives in the URL, not component
  // state - that's what makes a hard refresh on ?panel=notes reopen it and
  // makes the panel's state shareable via a link.
  const notesOpen = searchParams.get('panel') === 'notes'

  const {
    data: history,
    loading: historyLoading,
    error: historyError,
    refetch: refetchHistory,
  } = useApi(subjectExists ? () => getHistory(subjectId) : null, [subjectId, subjectExists])

  const [pendingClearHistory, setPendingClearHistory] = useState(false)
  const [clearingHistory, setClearingHistory] = useState(false)
  const [clearHistoryError, setClearHistoryError] = useState('')

  const [pendingDeleteSubject, setPendingDeleteSubject] = useState(false)
  const [deletingSubject, setDeletingSubject] = useState(false)
  const [deleteSubjectError, setDeleteSubjectError] = useState('')

  function openNotesPanel() {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('panel', 'notes')
      return next
    })
  }

  function closeNotesPanel() {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('panel')
      return next
    })
    document.getElementById('notes-panel-trigger')?.focus()
  }

  async function handleConfirmClearHistory() {
    setClearingHistory(true)
    setClearHistoryError('')
    try {
      await clearHistory(subjectId)
      setPendingClearHistory(false)
      await refetchHistory()
    } catch (err) {
      setClearHistoryError(err.message)
    } finally {
      setClearingHistory(false)
    }
  }

  async function handleConfirmDeleteSubject() {
    setDeletingSubject(true)
    setDeleteSubjectError('')
    try {
      await deleteSubject(subjectId)
      // Deleting the subject you're viewing shouldn't leave you on a dead
      // page - land back on the overview where the subject no longer appears.
      navigate('/subjects', { replace: true })
    } catch (err) {
      setDeleteSubjectError(err.message)
      setDeletingSubject(false)
    }
  }

  if (subjectsLoading) {
    return (
      <>
        <FallbackHeader onOpenSidebar={openMobileSidebar} />
        <div className="flex flex-1 items-center justify-center">
          <Spinner size="lg" className="text-brand" />
        </div>
      </>
    )
  }

  if (subjectsError) {
    return (
      <>
        <FallbackHeader onOpenSidebar={openMobileSidebar} />
        <div className="mx-auto w-full max-w-2xl px-4 py-8">
          <ErrorAlert message={subjectsError} />
        </div>
      </>
    )
  }

  if (subjectNotFound) {
    return (
      <>
        <FallbackHeader onOpenSidebar={openMobileSidebar} />
        <SubjectNotFoundPanel />
      </>
    )
  }

  return (
    <>
      <WorkspaceHeader
        subject={subject}
        hasHistory={Boolean(history && history.length > 0)}
        onOpenNotes={openNotesPanel}
        onOpenSidebar={openMobileSidebar}
        onRequestClearHistory={() => setPendingClearHistory(true)}
        onRequestDeleteSubject={() => setPendingDeleteSubject(true)}
      />

      {(clearHistoryError || deleteSubjectError) && (
        <div className="flex-none px-3 pt-3 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <ErrorAlert
              message={clearHistoryError || deleteSubjectError}
              onDismiss={() => {
                setClearHistoryError('')
                setDeleteSubjectError('')
              }}
            />
          </div>
        </div>
      )}

      <ChatPanel
        subjectId={subjectId}
        subject={subject}
        history={history}
        historyLoading={historyLoading}
        historyError={historyError}
        onOpenNotes={openNotesPanel}
      />

      {notesOpen && <NotesPanel subjectId={subjectId} onClose={closeNotesPanel} />}

      <ConfirmDialog
        open={pendingClearHistory}
        title="Clear chat history?"
        message="This permanently deletes every question and answer for this subject. This cannot be undone."
        confirmLabel="Clear"
        onConfirm={handleConfirmClearHistory}
        onCancel={() => setPendingClearHistory(false)}
        loading={clearingHistory}
      />

      <ConfirmDialog
        open={pendingDeleteSubject}
        title={`Delete "${subject?.name}"?`}
        message="This permanently deletes the subject along with all of its notes and chat history. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleConfirmDeleteSubject}
        onCancel={() => setPendingDeleteSubject(false)}
        loading={deletingSubject}
      />
    </>
  )
}
