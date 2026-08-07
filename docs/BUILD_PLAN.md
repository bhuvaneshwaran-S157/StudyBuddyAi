# StudyBuddy AI — Phase-by-Phase Build Plan for Claude Code

A RAG-based doubt solver: Spring Boot (brain) + Python FastAPI (embedding engine) + MySQL (shared) + React/Tailwind v4 (UI) + Gemini (final answer).

**Decisions locked for this plan**

| Decision | Choice |
|---|---|
| LLM for final answers | Google Gemini (`generateContent` REST API, free tier) |
| Auth | JWT + Spring Security, BCrypt password hashing |
| Embeddings | Local `sentence-transformers` `all-MiniLM-L6-v2` (384 dims), free & offline |
| Vector storage | MySQL `JSON` column, cosine similarity in `numpy` |
| Infra | No Docker, no vector DB — three processes run locally |

---

## How to use these prompts

1. Create an empty folder `studybuddy/` and open Claude Code in it.
2. Copy `CLAUDE.md` into that folder **first**. Every phase depends on it.
3. Run one phase at a time. Paste the whole contents of `prompts/phase-NN-*.md` as your message.
4. **Do not start the next phase until the current phase's "Verify before moving on" block passes.** Each phase ends in a runnable, testable state on purpose — this is what stops the build from collapsing into an unfixable mess at phase 8.
5. If a phase goes sideways, `git reset --hard` back to the phase's commit and re-run the prompt with a note about what went wrong. Every phase ends with a commit for exactly this reason.

**Rule of thumb:** one phase ≈ one Claude Code session. Clear context (`/clear`) between phases. The prompts are written to be self-contained so a fresh session has everything it needs.

---

## Phase map

| # | Phase | What exists at the end | Depends on |
|---|---|---|---|
| 0 | Repo & database setup | Folder structure, MySQL schema created, `CLAUDE.md`, `.gitignore` | — |
| 1 | Spring Boot skeleton | App boots, connects to MySQL, entities + repositories map to all 4 tables, `/api/health` returns 200 | 0 |
| 2 | Auth (JWT + Spring Security) | Signup, login, token issuing/validating, protected routes | 1 |
| 3 | Subjects API | Create / list / delete subjects, scoped to the logged-in user | 2 |
| 4 | Python embedding service | FastAPI running on :8000, `/embed` and `/search` work standalone via curl | 0 |
| 5 | Notes upload + chunking + embedding | Paste notes → chunks in DB → embeddings filled in by Python | 3, 4 |
| 6 | Ask a doubt (search + Gemini) | Full RAG loop: question → top-3 chunks → Gemini answer → saved history | 5 |
| 7 | React scaffold + auth pages | Vite + Tailwind v4 app, login/signup working against real backend | 2 |
| 8 | Subjects + notes pages | Create subjects, paste notes, see chunks | 3, 5, 7 |
| 9 | Chat page | Ask questions, chat bubbles, history loads on open | 6, 8 |
| 10 | Hardening, README, demo | Error handling, loading states, README, interview cheat-sheet | 9 |

**Parallel opportunity:** Phase 4 (Python) only needs Phase 0. If you want a break from Java, do it right after Phase 0.

---

## Ports & processes

| Service | Port | Start command |
|---|---|---|
| MySQL | 3306 | (system service) |
| Spring Boot | 8080 | `./mvnw spring-boot:run` |
| Python FastAPI | 8000 | `uvicorn main:app --reload --port 8000` |
| React (Vite dev) | 5173 | `npm run dev` |

Three terminals. That's the whole "infra story," and it's a deliberate choice you can defend in an interview.

---

## Definition of done for the whole project

- [ ] Sign up → log in → create subject "Java Basics" → paste 5 paragraphs of notes → ask "What is polymorphism?" → get an answer grounded in those notes
- [ ] Asking a question phrased differently from the notes still retrieves the right chunk (proves it's semantic, not keyword)
- [ ] Chat history persists across page reloads
- [ ] A second user cannot see the first user's subjects
- [ ] You can explain every file in the repo and why Python exists in it

---

## Risk notes (read before you start)

- **Phase 4 is the slowest first run.** `sentence-transformers` downloads ~90 MB of model weights on first `SentenceTransformer(...)` call. Budget a few minutes and a stable connection. Don't debug what isn't broken.
- **Two services writing to one database** is the thing most likely to bite you. Spring Boot owns `note_chunks.content`; Python owns `note_chunks.embedding`. Never let them cross. Phase 5's prompt enforces this.
- **Set `spring.jpa.hibernate.ddl-auto=validate`, not `update`.** The schema is created by hand in Phase 0. Letting Hibernate rewrite it is how the `embedding` JSON column silently becomes something Python can't read.
- **Keep your Gemini API key out of git.** Phase 0 sets up `.env` / `application-local.properties` and `.gitignore` before any key exists.
- **Chunk small.** Splitting on `\n\n` is fine, but a 2000-word paragraph produces a useless embedding. Phase 5 adds a hard character cap.
