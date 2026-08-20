import { useEffect, useRef, useState } from 'react'
import { askQuestion } from '../api/chat'
import Button from './Button'
import IconButton from './IconButton'
import ErrorAlert from './ErrorAlert'
import Skeleton from './Skeleton'
import Spinner from './Spinner'
import Logo from './Logo'
import { CheckIcon, ChevronDownIcon, CopyIcon, NotesIcon, RefreshIcon, SendIcon, SparkleIcon } from './Icons'

const EXAMPLE_QUESTIONS = [
  'Summarize the main points',
  'Explain this with a simple example',
  'What are the key definitions?',
  'Give me three practice questions',
]

const MAX_COMPOSER_HEIGHT = 180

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
// line breaks, simple bullets and headings readable without pulling in a
// library.
function FormattedAnswer({ text }) {
  const lines = text.split('\n')

  return (
    <div className="flex flex-col gap-1.5 leading-relaxed">
      {lines.map((line, index) => {
        const trimmed = line.trim()
        if (!trimmed) {
          return null
        }

        const bulletMatch = trimmed.match(/^[-*•]\s+(.*)/)
        if (bulletMatch) {
          return (
            <div key={index} className="flex gap-2.5 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
              <span className="min-w-0 flex-1">{bulletMatch[1]}</span>
            </div>
          )
        }

        const numberedMatch = trimmed.match(/^(\d+)[.)]\s+(.*)/)
        if (numberedMatch) {
          return (
            <div key={index} className="flex gap-2.5 pl-1">
              <span className="shrink-0 font-semibold text-brand tabular-nums">{numberedMatch[1]}.</span>
              <span className="min-w-0 flex-1">{numberedMatch[2]}</span>
            </div>
          )
        }

        // A short line ending in a colon reads as a section heading in most
        // LLM answers - giving it weight makes long answers scannable.
        if (trimmed.endsWith(':') && trimmed.length < 60) {
          return (
            <p key={index} className="mt-1 font-semibold text-fg">
              {trimmed}
            </p>
          )
        }

        return <p key={index}>{trimmed}</p>
      })}
    </div>
  )
}

function ThinkingIndicator() {
  return (
    <div className="flex items-center gap-2 py-1" aria-label="Thinking">
      <span className="flex items-center gap-1">
        <span className="h-1.5 w-1.5 animate-blink rounded-full bg-brand" />
        <span className="h-1.5 w-1.5 animate-blink rounded-full bg-brand [animation-delay:0.2s]" />
        <span className="h-1.5 w-1.5 animate-blink rounded-full bg-brand [animation-delay:0.4s]" />
      </span>
      <span className="text-xs text-subtle">Searching your notes…</span>
    </div>
  )
}

function CopyAnswerButton({ text }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard access can be blocked (insecure origin, denied permission).
      // Nothing useful to tell the user here - the answer is still on screen
      // to select by hand.
    }
  }

  return (
    <IconButton label={copied ? 'Copied' : 'Copy answer'} onClick={handleCopy} className="p-1.5">
      {copied ? <CheckIcon className="h-4 w-4 text-success" /> : <CopyIcon className="h-4 w-4" />}
    </IconButton>
  )
}

// History loaded from the server has no usedChunks (they aren't persisted) -
// only answers generated in this session carry them, so the disclosure only
// renders when that data actually exists rather than showing an empty one.
function SourceDisclosure({ usedChunks, scores }) {
  return (
    <details className="group mt-3 border-t border-line pt-3">
      <summary className="focus-ring inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md text-xs font-medium text-brand hover:underline [&::-webkit-details-marker]:hidden">
        <ChevronDownIcon className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
        Answered from {usedChunks.length} of your notes
      </summary>
      <ul className="mt-2.5 flex flex-col gap-2">
        {usedChunks.map((chunk, index) => (
          <li key={index} className="rounded-xl border border-line bg-surface p-3 text-xs text-muted">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="font-semibold text-brand tabular-nums">
                {Math.round((scores?.[index] ?? 0) * 100)}%
              </span>
              <span className="text-subtle">match</span>
              {/* The bar restates the score visually so several sources can be
                  compared at a glance instead of by reading percentages. */}
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
                <span
                  className="block h-full rounded-full bg-brand"
                  style={{ width: `${Math.round((scores?.[index] ?? 0) * 100)}%` }}
                />
              </span>
            </div>
            <p className="leading-relaxed">{chunk}</p>
          </li>
        ))}
      </ul>
    </details>
  )
}

function ChatTurn({ turn, onRetry, sending }) {
  const isError = turn.status === 'error'

  return (
    <div className="flex animate-rise flex-col gap-3">
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-sm text-brand-fg shadow-sm sm:max-w-[75%]">
          <p className="break-words whitespace-pre-wrap">{turn.question}</p>
        </div>
      </div>

      <div className="flex justify-start gap-2.5">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-brand to-accent text-white">
          <SparkleIcon className="h-4 w-4" />
        </span>
        <div
          className={`min-w-0 max-w-[85%] rounded-2xl rounded-bl-md border px-4 py-3 text-sm sm:max-w-[75%] ${
            isError ? 'border-danger/30 bg-danger-soft text-danger' : 'border-line bg-surface text-fg shadow-card'
          }`}
        >
          {turn.status === 'pending' && <ThinkingIndicator />}

          {isError && (
            <div>
              <p className="break-words">{turn.errorMessage}</p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onRetry(turn.id, turn.question)}
                disabled={sending}
                className="mt-3"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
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
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-xs text-subtle">{formatRelativeTime(turn.createdAt)}</p>
                <CopyAnswerButton text={turn.answer} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function HistorySkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <Skeleton className="ml-auto h-10 w-2/3 rounded-2xl" />
      <Skeleton className="h-20 w-3/4 rounded-2xl" />
      <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
      <Skeleton className="h-16 w-2/3 rounded-2xl" />
    </div>
  )
}

function NoNotesPanel({ onOpenNotes }) {
  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-8 text-center shadow-card">
        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <NotesIcon className="h-7 w-7" />
        </span>
        <h2 className="text-lg font-semibold text-fg">Nothing to ask about yet</h2>
        <p className="mt-2 text-sm text-muted">
          Add your notes for this subject first — every answer is built from them, so the chat stays
          empty until there's something to search.
        </p>
        <Button onClick={onOpenNotes} className="mt-5">
          <NotesIcon className="h-4 w-4" />
          Add notes
        </Button>
      </div>
    </div>
  )
}

function ExampleQuestions({ onPick }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 p-6 text-center">
      {/* Staggered so the three blocks arrive in reading order rather than
          all at once. */}
      <div className="animate-rise">
        <Logo size="lg" showText={false} />
      </div>
      <div className="animate-rise [animation-delay:80ms]">
        <h2 className="text-xl font-semibold tracking-tight text-fg">Ask anything about your notes</h2>
        <p className="mt-1.5 text-sm text-muted">Answers come only from what you uploaded — nothing else.</p>
      </div>
      <div className="grid w-full max-w-lg animate-rise grid-cols-1 gap-2 [animation-delay:160ms] sm:grid-cols-2">
        {EXAMPLE_QUESTIONS.map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => onPick(question)}
            className="focus-ring rounded-xl border border-line bg-surface px-4 py-3 text-left text-sm text-muted transition-all hover:-translate-y-0.5 hover:border-brand hover:text-fg hover:shadow-card"
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  )
}

// The chat surface itself - message history, composer, empty states. Split
// out of SubjectWorkspace so that file stays about layout/orchestration
// (header, notes panel, delete/clear confirmations) rather than chat details.
export default function ChatPanel({ subjectId, subject, history, historyLoading, historyError, onOpenNotes }) {
  const inputRef = useRef(null)
  const bottomRef = useRef(null)
  const canAsk = subject.embeddedCount > 0

  const [messages, setMessages] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [sending, setSending] = useState(false)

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

  // Grow the composer with its content up to a cap, then let it scroll -
  // a fixed one-line box makes reviewing a long question impossible.
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto'
      inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, MAX_COMPOSER_HEIGHT)}px`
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

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6">
        {!canAsk && <NoNotesPanel onOpenNotes={onOpenNotes} />}

        {canAsk && historyLoading && <HistorySkeleton />}

        {canAsk && !historyLoading && historyError && (
          <div className="mx-auto max-w-3xl">
            <ErrorAlert message={historyError} />
          </div>
        )}

        {canAsk && !historyLoading && !historyError && messages.length === 0 && (
          <ExampleQuestions onPick={handlePickExample} />
        )}

        {canAsk && !historyLoading && !historyError && messages.length > 0 && (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
            {messages.map((turn) => (
              <ChatTurn key={turn.id} turn={turn} onRetry={handleRetry} sending={sending} />
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {canAsk && (
        <div className="flex-none border-t border-line bg-surface/80 px-3 py-3 backdrop-blur-md sm:px-6 sm:py-4">
          <div className="mx-auto w-full max-w-3xl">
            <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface p-2 shadow-card transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25">
              <label htmlFor="chat-composer" className="sr-only">
                Ask a question about your notes
              </label>
              <textarea
                id="chat-composer"
                ref={inputRef}
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                onKeyDown={handleKeyDown}
                disabled={sending}
                rows={1}
                placeholder="Ask a question about your notes…"
                className="max-h-[180px] flex-1 resize-none self-center bg-transparent px-2 py-1.5 text-sm text-fg placeholder:text-subtle focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={!inputValue.trim() || sending}
                aria-label="Send question"
                className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-fg transition-all hover:bg-brand-hover active:scale-95 disabled:pointer-events-none disabled:opacity-40"
              >
                {sending ? <Spinner size="sm" /> : <SendIcon className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-2 hidden px-1 text-xs text-subtle sm:block">
              <kbd className="rounded border border-line bg-surface-2 px-1 py-0.5 font-sans">Enter</kbd> to send ·{' '}
              <kbd className="rounded border border-line bg-surface-2 px-1 py-0.5 font-sans">Shift + Enter</kbd> for a
              new line
            </p>
          </div>
        </div>
      )}
    </>
  )
}
