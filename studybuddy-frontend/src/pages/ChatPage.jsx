import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApi } from '../hooks/useApi'
import { listSubjects } from '../api/subjects'
import { askQuestion, getHistory, clearHistory } from '../api/chat'
import Card from '../components/Card'
import Button from '../components/Button'
import ErrorAlert from '../components/ErrorAlert'
import Spinner from '../components/Spinner'
import ConfirmDialog from '../components/ConfirmDialog'
import SubjectNotFoundPanel from '../components/SubjectNotFoundPanel'

const EXAMPLE_QUESTIONS = [
  'What is X?',
  'Explain Y with an example',
  'Summarize the main points',
]

function formatRelativeTime(dateString) {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000)

  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(dateString).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

// Turns "- point one\n- point two" into visually distinct rows instead of
// one run-on blob. Deliberately not a markdown parser - just enough to keep
// line breaks and simple bullets readable without pulling in a library.
function FormattedAnswer({ text }) {
  const lines = text.split('\n')

  return (
    <div className="flex flex-col gap-1">
      {lines.map((line, index) => {
        const trimmed = line.trim()
        if (!trimmed) {
          return null
        }
        const bulletMatch = trimmed.match(/^[-*•]\s+(.*)/)
        if (bulletMatch) {
          return (
            <div key={index} className="flex gap-2 pl-1">
              <span className="text-slate-400">•</span>
              <span>{bulletMatch[1]}</span>
            </div>
          )
        }
        return <p key={index}>{trimmed}</p>
      })}
    </div>
  )
}

function ThinkingIndicator() {
  return (
    <div className="flex items-center gap-1 py-1" aria-label="Thinking">
      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s]" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s]" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
    </div>
  )
}

// History loaded from the server has no usedChunks (they aren't persisted) -
// only answers generated in this session carry them, so the disclosure only
// renders when that data actually exists rather than showing an empty one.
function SourceDisclosure({ usedChunks, scores }) {
  return (
    <details className="mt-2 border-t border-slate-200 pt-2">
      <summary className="cursor-pointer text-xs font-medium text-indigo-600 hover:text-indigo-800">
        Answered from {usedChunks.length} of your notes
      </summary>
      <ul className="mt-2 flex flex-col gap-2">
        {usedChunks.map((chunk, index) => (
          <li key={index} className="rounded-md bg-white p-2 text-xs text-slate-600 shadow-sm">
            <div className="mb-1 font-medium text-slate-500">
              {Math.round((scores?.[index] ?? 0) * 100)}% match
            </div>
            <p>{chunk}</p>
          </li>
        ))}
      </ul>
    </details>
  )
}

function ChatTurn({ turn, onRetry, sending }) {
  const isError = turn.status === 'error'

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2 text-sm text-white">
          <p className="break-words">{turn.question}</p>
        </div>
      </div>

      <div className="flex justify-start">
        <div
          className={`max-w-[80%] rounded-2xl rounded-bl-sm px-4 py-2 text-sm ${
            isError ? 'border border-red-200 bg-red-50 text-red-700' : 'bg-slate-100 text-slate-800'
          }`}
        >
          {turn.status === 'pending' && <ThinkingIndicator />}

          {isError && (
            <div>
              <p>{turn.errorMessage}</p>
              <Button
                variant="secondary"
                onClick={() => onRetry(turn.id, turn.question)}
                disabled={sending}
                className="mt-2"
              >
                Retry
              </Button>
            </div>
          )}

          {turn.status === 'done' && (
            <>
              <FormattedAnswer text={turn.answer} />
              {turn.usedChunks && turn.usedChunks.length > 0 && (
                <SourceDisclosure usedChunks={turn.usedChunks} scores={turn.scores} />
              )}
              <p className="mt-2 text-xs text-slate-400">{formatRelativeTime(turn.createdAt)}</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function HistorySkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4">
      <div className="ml-auto h-9 w-2/3 rounded-2xl bg-slate-200" />
      <div className="h-16 w-3/4 rounded-2xl bg-slate-100" />
      <div className="ml-auto h-9 w-1/2 rounded-2xl bg-slate-200" />
      <div className="h-12 w-2/3 rounded-2xl bg-slate-100" />
    </div>
  )
}

function NoNotesPanel({ subjectId }) {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <Card className="max-w-sm p-8 text-center">
        <h2 className="mb-2 text-lg font-semibold text-slate-900">No notes yet</h2>
        <p className="mb-4 text-sm text-slate-600">
          Upload some notes for this subject before asking questions about them.
        </p>
        <Link
          to={`/subjects/${subjectId}/notes`}
          className="inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Add notes
        </Link>
      </Card>
    </div>
  )
}

function ExampleQuestions({ onPick }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="text-sm text-slate-500">Ask anything about your notes. For example:</p>
      <div className="flex flex-col gap-2">
        {EXAMPLE_QUESTIONS.map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => onPick(question)}
            className="rounded-full border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function ChatPage() {
  const { id: subjectId } = useParams()
  const inputRef = useRef(null)
  const bottomRef = useRef(null)

  const { data: subjects, loading: subjectsLoading, error: subjectsError } = useApi(listSubjects, [])
  const subject = subjects?.find((s) => String(s.id) === subjectId)
  const subjectNotFound = !subjectsLoading && !subjectsError && Boolean(subjects) && !subject
  const canAsk = Boolean(subject) && subject.embeddedCount > 0

  const {
    data: history,
    loading: historyLoading,
    error: historyError,
    refetch: refetchHistory,
  } = useApi(subject ? () => getHistory(subjectId) : null, [subject, subjectId])

  const [messages, setMessages] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [sending, setSending] = useState(false)

  const [pendingClear, setPendingClear] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [clearError, setClearError] = useState('')

  // Server history is the source of truth for what's already been asked -
  // reseed local turns whenever it (re)loads, e.g. on mount or after
  // clearing history.
  useEffect(() => {
    if (history) {
      setMessages(
        history.map((item) => ({
          id: `history-${item.id}`,
          question: item.question,
          answer: item.answer,
          createdAt: item.createdAt,
          status: 'done',
          usedChunks: null,
          scores: null,
        })),
      )
    }
  }, [history])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto'
      inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 160)}px`
    }
  }, [inputValue])

  async function runAsk(turnId, question) {
    setSending(true)
    try {
      const result = await askQuestion(subjectId, question)
      setMessages((prev) =>
        prev.map((m) =>
          m.id === turnId
            ? { ...m, answer: result.answer, usedChunks: result.usedChunks, scores: result.scores, status: 'done' }
            : m,
        ),
      )
    } catch (err) {
      setMessages((prev) => prev.map((m) => (m.id === turnId ? { ...m, status: 'error', errorMessage: err.message } : m)))
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  function handleSend() {
    const trimmed = inputValue.trim()
    if (!trimmed || sending) {
      return
    }

    const turnId = `local-${Date.now()}`
    // The question bubble appears immediately - the user needs instant
    // confirmation their question landed, they shouldn't stare at a blank
    // composer while the LLM call is in flight.
    setMessages((prev) => [
      ...prev,
      { id: turnId, question: trimmed, createdAt: new Date().toISOString(), status: 'pending' },
    ])
    setInputValue('')
    runAsk(turnId, trimmed)
  }

  function handleRetry(turnId, question) {
    setMessages((prev) => prev.map((m) => (m.id === turnId ? { ...m, status: 'pending', errorMessage: null } : m)))
    runAsk(turnId, question)
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSend()
    }
  }

  function handlePickExample(question) {
    setInputValue(question)
    inputRef.current?.focus()
  }

  async function handleConfirmClear() {
    setClearing(true)
    setClearError('')
    try {
      await clearHistory(subjectId)
      setPendingClear(false)
      await refetchHistory()
    } catch (err) {
      setClearError(err.message)
    } finally {
      setClearing(false)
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
    <div className="flex h-[calc(100vh-65px)] flex-col">
      <header className="flex flex-none items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <Link to="/subjects" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
            ← Subjects
          </Link>
          <h1 className="truncate text-lg font-semibold text-slate-900">{subject.name}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Link
            to={`/subjects/${subjectId}/notes`}
            className="text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            Notes
          </Link>
          <Button variant="secondary" onClick={() => setPendingClear(true)} disabled={messages.length === 0}>
            Clear history
          </Button>
        </div>
      </header>

      {clearError && (
        <div className="flex-none px-4 pt-3 sm:px-6">
          <ErrorAlert message={clearError} onDismiss={() => setClearError('')} />
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        {!canAsk && <NoNotesPanel subjectId={subjectId} />}

        {canAsk && historyLoading && <HistorySkeleton />}

        {canAsk && !historyLoading && historyError && <ErrorAlert message={historyError} />}

        {canAsk && !historyLoading && !historyError && messages.length === 0 && (
          <ExampleQuestions onPick={handlePickExample} />
        )}

        {canAsk && !historyLoading && !historyError && messages.length > 0 && (
          <div className="flex flex-col gap-4">
            {messages.map((turn) => (
              <ChatTurn key={turn.id} turn={turn} onRetry={handleRetry} sending={sending} />
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {canAsk && (
        <div className="flex-none border-t border-slate-200 bg-white p-4 sm:px-6">
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              onKeyDown={handleKeyDown}
              disabled={sending}
              rows={1}
              placeholder="Ask a question about your notes..."
              className="max-h-40 flex-1 resize-none overflow-y-auto rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:bg-slate-50"
            />
            <Button onClick={handleSend} loading={sending} disabled={!inputValue.trim()}>
              Send
            </Button>
          </div>
          <p className="mt-1 text-xs text-slate-400">Enter to send · Shift+Enter for a new line</p>
        </div>
      )}

      <ConfirmDialog
        open={pendingClear}
        title="Clear chat history?"
        message="This permanently deletes every question and answer for this subject. This cannot be undone."
        confirmLabel="Clear"
        onConfirm={handleConfirmClear}
        onCancel={() => setPendingClear(false)}
        loading={clearing}
      />
    </div>
  )
}
