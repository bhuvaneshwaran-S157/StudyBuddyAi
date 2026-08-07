# Phase 9 — Chat UI (Ask a Doubt)

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver. Read `CLAUDE.md` at the repo root first
and follow it strictly.

**Already done:**
- Backend on `:8080`, JWT-protected, errors as `{"error": "message"}`
- Phase 7: React + Tailwind v4 app, `AuthContext`, shared axios client, shared UI components
- Phase 8: `SubjectsPage` and `NotesPage`, `src/api/subjects.js` and `src/api/notes.js`

**Endpoints for this phase:**

| Method | Path | Notes |
|---|---|---|
| POST | `/api/subjects/{id}/ask` | `{"question":"..."}` → `{question, answer, usedChunks: [...], scores: [...]}`. Takes 3–10s. |
| GET | `/api/subjects/{id}/history` | → `[{id, question, answer, createdAt}]`, oldest first |
| DELETE | `/api/subjects/{id}/history` | → 204 |

This is Phase 9 of 10 — the screen the whole project exists for.

## Task

### 1. `src/api/chat.js`

`askQuestion(subjectId, question)`, `getHistory(subjectId)`, `clearHistory(subjectId)`.
Give `askQuestion` a **60-second timeout** — it's the one call that legitimately takes several
seconds, and the default axios timeout behaviour shouldn't kill it mid-answer.

### 2. `ChatPage` — route `/subjects/:id/chat`

Replaces the Phase 8 placeholder route.

**Layout:** fixed header, scrollable message area, input pinned to the bottom. The message area
scrolls, not the whole page — a chat where the composer scrolls off screen is unusable.

**Header:** subject name, a "Notes" link back to `/subjects/:id/notes`, a back link to `/subjects`,
and a "Clear history" button with a confirm step.

**On mount:** load history and render it as alternating bubbles — question right-aligned (accent
background), answer left-aligned (light background). Auto-scroll to the newest message.

**Composer:** textarea that grows to a max height, send button, and these key bindings —
`Enter` sends, `Shift+Enter` newline. Disabled while a request is in flight.

**Asking flow:**
1. On send, immediately append the question bubble optimistically (this is the one place optimistic
   UI is right — the user needs instant feedback that their question landed)
2. Show a "Thinking…" answer bubble with an animated indicator while waiting
3. On success, replace it with the real answer
4. On failure, replace it with a **red error bubble** carrying the backend's message, plus a
   **"Retry"** button that resends the same question. The backend deliberately doesn't save failed
   answers to history, so a retry is clean.
5. Re-enable and refocus the input either way

**Source chunks — do this properly, it's the most important detail on the page:**

Under each answer, a collapsed disclosure reading *"Answered from 3 of your notes"*. Expanding shows
each chunk from `usedChunks` with its similarity score as a percentage. This is what makes the app
trustworthy rather than a black box, and it's what I'll click during a demo to show the retrieval is
real. Don't bury it and don't skip it.

Note: history loaded from the server has no `usedChunks` (they aren't persisted), so only show the
disclosure for answers received in the current session. Handle that difference cleanly rather than
rendering an empty expander.

**Empty state:** if the subject has no notes yet, don't show the composer at all — show a panel
saying so with a button to `/subjects/:id/notes`. If there are notes but no history, show 3–4
clickable example questions ("What is X?", "Explain Y with an example", "Summarize the main points")
that fill the composer on click. A blank chat box with a blinking cursor is a bad first impression.

### 3. Polish

- Render answers with line breaks preserved; if the model returns markdown-ish bullets, at least
  don't render them as one blob. A tiny hand-rolled formatter is fine — don't add a markdown library
  unless it's genuinely needed, and if you do, sanitize the output.
- Timestamps on messages (relative, e.g. "2 min ago")
- Loading skeleton while history fetches
- 403/404 on the subject → clean "Subject not found" panel with a link back
- Works at mobile width: composer stays reachable, bubbles wrap properly

### 4. Wire up navigation

The **Ask** button on the subjects card (Phase 8) now routes here for real. Confirm it's still
disabled when `embeddedCount === 0`.

## Constraints

- No streaming/typing effect — the backend returns the full answer at once. Faking a typing animation
  over an already-complete string is dishonest UI.
- No websockets. Plain HTTP request/response.
- No markdown library unless truly necessary (and sanitize if you add one).
- No new state management library — `useState`/`useEffect` in the page component.
- Don't call the Python service directly. React talks only to Spring Boot.

## Verify before moving on

All three services running, with a subject that has embedded notes:

- [ ] Ask "What is polymorphism?" → question bubble appears instantly, thinking indicator shows,
      answer arrives within ~10s
- [ ] Expand "Answered from N of your notes" → the actual chunks and their scores are shown
- [ ] **The semantic demo:** ask a question that shares almost no words with the notes but means the
      same thing — the right chunk is retrieved and the answer is correct. This is the moment worth
      screen-recording for your portfolio.
- [ ] Ask something not in the notes → the answer says it couldn't find it (no hallucinated content)
- [ ] Refresh the page → the full history reloads in order
- [ ] Clear history → confirm → the chat empties, and the example-question empty state returns
- [ ] Stop the Python service → ask → red error bubble with a clear message and a working Retry
- [ ] `Shift+Enter` adds a newline, `Enter` sends
- [ ] Open a subject with no notes → composer hidden, prompt to add notes instead
- [ ] `npm run build` succeeds

## Commit

`feat(frontend): chat page with RAG answers, source chunk disclosure, and history`
