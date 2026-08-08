# Phase 13 — Subject Navigation and Workspace Layout (Frontend Only)

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver. Read `CLAUDE.md` at the repo root first
and follow it strictly.

**The app is complete and working.** Spring Boot on `:8080`, Python RAG service on `:8000`,
React + Tailwind v4 on `:5173`, MySQL shared.

**This phase changes the frontend only. Do not touch either backend.** Every endpoint you need
already exists and already returns everything required:

| Endpoint | Gives us |
|---|---|
| `GET /api/subjects` | `[{id, name, createdAt, chunkCount, embeddedCount}]` — the sidebar list *and* the readiness indicator |
| `POST /api/subjects` | create from the sidebar |
| `DELETE /api/subjects/{id}` | delete |
| `GET /api/subjects/{id}/notes` | `[{id, content, embedded, createdAt}]` |
| `POST /api/subjects/{id}/notes`, `/notes/extract`, `/notes/reembed`, `DELETE /api/notes/{chunkId}` | notes panel |
| `POST /api/subjects/{id}/ask`, `GET`/`DELETE /api/subjects/{id}/history` | chat |

If you find yourself wanting a new endpoint or a changed response shape, **stop and tell me** — the
answer is to solve it in the frontend, or to leave it out.

## The problem being solved

Today a subject is spread across two sibling routes — `/subjects/:id/notes` and `/subjects/:id/chat` —
and switching subjects means going back to the grid. Two issues:

1. **Notes and chat are given equal weight**, but a student uploads notes once per subject and asks
   questions fifty times. Chat is the 95% activity and should be the subject's home.
2. **Switching subjects costs three clicks** and a full context change.

## The target layout

```
┌──────────────┬────────────────────────────────────────┐
│ StudyBuddy   │  Java Basics             [Notes]  [⋯]  │
│              ├────────────────────────────────────────┤
│ SUBJECTS     │                                        │
│ ● Java    12 │   chat messages                        │
│ ● DBMS     8 │                                        │
│ ○ OS       0 │                                        │
│              │                                        │
│ + New        │                                        │
│              ├────────────────────────────────────────┤
│ Aishwarya    │  [ Ask a doubt…            ]  [Send]   │
│ Logout       │                                        │
└──────────────┴────────────────────────────────────────┘
```

Chat is the subject page. Notes open as a slide-over panel on top of it, dismissible, without losing
the conversation.

The four things the student must always know, and where each is answered:
1. **Which subject am I in?** — highlighted in the sidebar *and* named in the workspace header
2. **How do I get back to my subjects?** — the sidebar is always there; nothing to "go back" to
3. **How do I upload notes?** — the `Notes` button in the header, always visible
4. **Where do I ask a doubt?** — the composer is pinned at the bottom of the page I'm already on

## Code quality — read before writing anything

This is a learning project. I have to explain every line out loud in an interview. That outranks
elegance and cleverness.

- Plain `useState` / `useEffect` / `useContext`. No new state library.
- Small components, one job each.
- **No design patterns**, no render-prop or compound-component machinery, no custom hooks factory.
  A component and a context are enough.
- **No new dependencies.** No UI kit, no headless component library, no animation library. Tailwind
  transition utilities are plenty for the slide-over.
- Keep the visual language from Phase 7 — same accent color, same spacing rhythm, same components
  (`Button`, `Input`, `Card`, `ErrorAlert`, `Spinner`). **Do not introduce a new palette or restyle
  existing components.** This phase is about structure, not a redesign.
- Restraint is the requirement, not a nice-to-have. No gradients, no glassmorphism, no decorative
  animation. If a change doesn't answer one of the four questions above, don't make it.

## Task

### 1. `SubjectsContext` — fetch the list once

`src/context/SubjectsContext.jsx`, same shape as the existing `AuthContext`:

```
{ subjects, loading, error, refreshSubjects(), createSubject(name), deleteSubject(id) }
```

The sidebar renders on every page, so without this you'd refetch `GET /api/subjects` on every
navigation. Fetch once when the provider mounts; call `refreshSubjects()` after anything that changes
counts — creating or deleting a subject, uploading notes, deleting a chunk, re-embedding.

Mount the provider inside the authenticated part of the tree only, so it doesn't fire on the login page.

### 2. `AppLayout` + `Sidebar`

`src/components/AppLayout.jsx` — a React Router layout route: `<Sidebar />` next to an `<Outlet />`.
All authenticated pages render inside it.

`src/components/Sidebar.jsx`, top to bottom:
- **StudyBuddy AI** wordmark, links to `/subjects`
- **SUBJECTS** label
- The subject list. Each row: a readiness dot, the name (truncated with `title` for the full text),
  and the chunk count right-aligned.
  - **green dot** — `chunkCount > 0` and `embeddedCount === chunkCount` (ready)
  - **amber dot** — `embeddedCount > 0` but less than `chunkCount` (partly embedded)
  - **grey outline dot** — `chunkCount === 0` (no notes yet)
  - Give each dot a `title` explaining what it means. A colored dot nobody can decode is decoration.
- The active subject is visually distinct **and** carries `aria-current="page"`
- **+ New subject** — inline input at the bottom of the list, not a modal. Enter submits, Escape
  cancels, empty is rejected, and the server's duplicate-name error shows inline.
- Footer: user's name, Logout

Width around `w-64`, its own scroll region if the list is long, so the New button and Logout stay put.

**Mobile:** hidden below `md`. A hamburger in the workspace header opens it as an overlay drawer with
a scrim; selecting a subject closes it. Close on Escape too.

### 3. Route restructure

| Route | Renders |
|---|---|
| `/subjects` | Overview — the existing grid, still useful for managing and deleting. Sidebar visible. |
| `/subjects/:id` | **SubjectWorkspace** — chat, with the notes panel available |
| `/subjects/:id?panel=notes` | same page, notes panel open |
| `/subjects/:id/chat` | **redirect** → `/subjects/:id` |
| `/subjects/:id/notes` | **redirect** → `/subjects/:id?panel=notes` |

Keep the old paths as redirects so existing bookmarks and any links in your docs still work.

Putting the panel in a query param (via `useSearchParams`) rather than component state means a hard
refresh reopens it and the URL is shareable — a few lines of code for real robustness.

### 4. `SubjectWorkspace` — `src/pages/SubjectWorkspace.jsx`

**Header:** hamburger (mobile only) · subject name as an `<h1>` · readiness pill reading
`12 notes · ready` or `12 notes · 4 not embedded` · **Notes** button · an overflow `⋯` menu holding
*Clear chat history* and *Delete subject*, both with confirm steps.

Destructive actions go in the overflow menu deliberately. "Delete subject" cascades to notes and
history — it should not sit next to a button you click every day.

**Body:** the chat from Phase 9, unchanged in behaviour — bubbles, thinking indicator, error bubble
with Retry, the *"Answered from N of your notes"* disclosure, Enter to send, Shift+Enter for newline.
**Reuse the existing components; don't rewrite the chat.** Extract it to
`src/components/ChatPanel.jsx` if that keeps the workspace file readable, but don't change how it works.

**Empty states:**
- Subject has no notes → hide the composer, show a short panel: *"Add your notes first, then you can
  ask questions about them"* with a button that opens the notes panel
- Notes exist but no history → the example-question chips from Phase 9

### 5. Notes slide-over panel

`src/components/NotesPanel.jsx` — slides in from the right over the chat, roughly `max-w-2xl`, scrim
behind it, closes on the X, on scrim click, and on Escape.

Content is the existing `NotesPage` body, moved as-is: the file upload zone, the paste textarea with
its character count and helper text, the extract preview flow, and the chunk list with
embedded/not-embedded badges, delete, and Retry embedding.

**The chat underneath must keep its state while the panel is open and after it closes.** Being able to
read a question, open your notes to check what you actually wrote, and come back without losing the
thread is the entire reason this is a panel and not a page.

After a successful upload, call `refreshSubjects()` so the sidebar dot and count update immediately.

Delete the old `NotesPage.jsx` route component once its content has moved.

### 6. `/subjects` overview

Keep the existing grid — it's the natural place to manage subjects and to land after login. Update it
so cards link to `/subjects/:id`, and keep the disabled-Ask behaviour for subjects with
`embeddedCount === 0`. It now reads from `SubjectsContext` instead of fetching for itself.

**First-run empty state** (no subjects at all): three numbered steps — *1. Create a subject ·
2. Add your notes · 3. Ask anything* — with the create form right there. A new user should never see
an empty screen with no instruction.

### 7. Details that matter

- Deleting the subject you're currently viewing → navigate to `/subjects`, don't leave a dead page
- A subject id that 403s or 404s → the clean "Subject not found" panel with a link back, sidebar still visible
- Hard refresh on `/subjects/5?panel=notes` → loads correctly with the panel open
- Sidebar is keyboard navigable; the slide-over traps focus while open and returns focus to the
  Notes button on close
- No layout shift when switching subjects — the sidebar must not remount or refetch

## Constraints

- **Zero backend changes.** No new endpoints, no changed response shapes, nothing in
  `studybuddy-backend/` or `studybuddy-embedding-service/`.
- No new npm dependencies.
- Don't restyle existing shared components or change the color palette.
- Don't change chat or notes *behaviour* — this phase moves things, it doesn't alter how they work.
- No keyboard-shortcut palette, no command menu, no drag-to-reorder, no collapsible sidebar toggle
  on desktop. Out of scope.

## Verify before moving on

- [ ] `git diff --stat` shows changes **only** under `studybuddy-frontend/`
- [ ] Switching subjects is **one click** from anywhere, and the chat for the new subject loads
- [ ] The sidebar doesn't refetch `GET /api/subjects` on every navigation — confirm in the Network tab
- [ ] Readiness dots are correct for a ready subject, a partly-embedded one, and an empty one
- [ ] Upload notes in the panel → the sidebar count and dot update without a manual refresh
- [ ] Ask a question, open Notes, close it → **the conversation is still there**
- [ ] Old URLs `/subjects/5/chat` and `/subjects/5/notes` redirect correctly
- [ ] Hard refresh on `/subjects/5?panel=notes` opens with the panel showing
- [ ] Delete the subject you're viewing → lands on `/subjects`, no dead page
- [ ] New user with zero subjects sees the three-step first-run state
- [ ] Mobile: hamburger opens the drawer, picking a subject closes it, composer stays reachable
- [ ] Escape closes the panel and the mobile drawer; focus returns sensibly
- [ ] Tab through the sidebar — the active subject is announced as current
- [ ] `npm run build` passes

## Commit

`feat(frontend): sidebar subject navigation and consolidated subject workspace`
