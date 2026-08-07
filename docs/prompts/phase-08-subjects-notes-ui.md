# Phase 8 — Subjects & Notes Upload UI

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver. Read `CLAUDE.md` at the repo root first
and follow it strictly.

**Already done:**
- Backend on `:8080` with JWT auth. All endpoints below need `Authorization: Bearer <token>`,
  and errors return `{"error": "message"}`.
- Phase 7: React + Tailwind v4 app in `studybuddy-frontend/` with `AuthContext`, the axios instance
  in `src/api/client.js` (token interceptor + error normalization), `ProtectedRoute`, `Navbar`, and
  the shared `Button` / `Input` / `Card` / `ErrorAlert` / `Spinner` components. Reuse all of it.

**Endpoints for this phase:**

| Method | Path | Notes |
|---|---|---|
| POST | `/api/subjects` | `{"name":"Java Basics"}` → 201 `{id, name, createdAt, chunkCount, embeddedCount}` |
| GET | `/api/subjects` | → array of the above |
| DELETE | `/api/subjects/{id}` | → 204 |
| POST | `/api/subjects/{id}/notes` | `{"notes":"..."}` → `{subjectId, chunksCreated, chunksEmbedded, message}` |
| GET | `/api/subjects/{id}/notes` | → `[{id, content, embedded, createdAt}]` |
| POST | `/api/subjects/{id}/notes/reembed` | retry embedding for chunks with no embedding |
| DELETE | `/api/notes/{chunkId}` | → 204 |

This is Phase 8 of 10. Goal: **create subjects and load them with notes.** Chat is Phase 9.

## Task

### 1. API modules

`src/api/subjects.js` — `listSubjects`, `createSubject`, `deleteSubject`
`src/api/notes.js` — `uploadNotes`, `listChunks`, `reembed`, `deleteChunk`

Thin wrappers over the shared axios client. No fetch logic inside components.

### 2. `SubjectsPage` — route `/subjects`

Replaces the Phase 7 placeholder.

- Responsive grid of subject cards. Each card shows: name, created date, and a **readiness line**
  driven by `chunkCount` / `embeddedCount`:
  - `0 chunks` → "No notes yet" in muted text
  - all embedded → "12 chunks · ready" with a green dot
  - partially embedded → "12 chunks · 4 not embedded" with an amber dot
- Each card has two actions: **Add notes** (→ `/subjects/:id/notes`) and **Ask** (→ `/subjects/:id/chat`,
  which lands on the Phase 9 page — leave a placeholder route for now). Disable **Ask** with a tooltip
  when `embeddedCount === 0`; letting me ask questions against an empty subject just produces a
  confusing empty answer.
- A "New subject" inline form or small modal: one text input + create button, validated non-empty,
  shows the server's duplicate-name error.
- Delete via a trash icon with a **confirm step** — deletion cascades to notes and chat history, so
  it must not be a single misclick. Say that in the confirm text.
- Empty state: a friendly panel explaining the flow in one line — "Create a subject, paste your
  notes, then ask questions about them" — with the create form right there.
- Loading state: skeleton cards or a centered spinner while fetching.

### 3. `NotesPage` — route `/subjects/:id/notes`

Two-part layout (side-by-side on desktop, stacked on mobile):

**Left — paste notes:**
- Large monospace-friendly textarea, generous height
- Live character count, warning past 100,000 (the backend cap)
- Helper text: *"Separate topics with a blank line — each paragraph becomes one searchable chunk."*
  This one sentence changes output quality more than anything else in the UI.
- Upload button with a loading state and a note that embedding may take a few seconds
- On success: a green summary from the response (`chunksCreated` / `chunksEmbedded`), textarea
  clears, chunk list refreshes
- If the response says embedding failed, show an **amber** banner with a **"Retry embedding"** button
  wired to `/notes/reembed` — the backend deliberately keeps the notes in that case, so the UI should
  make recovery a single click rather than making me re-paste

**Right — existing chunks:**
- Numbered list of chunks, each with its text (clamped to ~3 lines, click to expand), an
  embedded/not-embedded badge, and a delete button with confirm
- Header showing "N chunks · M embedded" plus the "Retry embedding" button whenever M < N
- Empty state when there are no chunks yet

Include a back link to `/subjects` and show the subject name in the heading (fetch the subject or
pass it via router state — if fetched, handle a hard refresh on this URL correctly).

### 4. Cross-cutting

- Add a tiny `useApi`-style hook or a consistent `{loading, error, data}` pattern so every page
  handles the three states the same way. Pick one approach and use it everywhere.
- A 403 or 404 on a subject id (e.g. someone else's subject, or one I just deleted) should show a
  clean "Subject not found" panel with a link back — not a blank screen.
- Keep the visual language from Phase 7. No new color palette.

## Constraints

- No file/PDF upload input. Plain text paste only in v1.
- No rich text editor — a plain `<textarea>`.
- No optimistic UI updates; refetch after mutations. Simpler and always correct.
- Don't render the raw embedding vectors anywhere. The backend only sends an `embedded` boolean, and
  that's all the UI should ever need.
- No new dependencies beyond what Phase 7 installed, except a lightweight icon set if you want icons.

## Verify before moving on

Backend, Python service, and frontend all running:

- [ ] Create "Java Basics" → appears in the grid with "No notes yet", **Ask** disabled
- [ ] Open Add notes, paste 3 paragraphs separated by blank lines, upload → success summary shows
      3 chunks created, 3 embedded
- [ ] The chunk list shows exactly 3 chunks, all badged as embedded
- [ ] Back on `/subjects`, the card now reads "3 chunks · ready" and **Ask** is enabled
- [ ] Delete one chunk → count updates everywhere
- [ ] **Stop the Python service**, upload more notes → amber "embedding failed" banner, chunks still
      listed as not-embedded. Restart Python, click **Retry embedding** → badges turn green.
- [ ] Delete a subject → confirm dialog appears → subject and its notes are gone
- [ ] Hard-refresh directly on `/subjects/1/notes` → the page loads correctly, not blank
- [ ] Works at mobile width without horizontal scrolling
- [ ] `npm run build` succeeds

## Commit

`feat(frontend): subjects grid and notes upload with chunk list and re-embed recovery`
