# Phase 10 — Hardening, Documentation, and Demo Prep

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver. Read `CLAUDE.md` at the repo root first
and follow it strictly.

**Everything is built and working end to end (Phases 0–9):**
Spring Boot backend (`:8080`) with JWT auth, subjects, notes chunking, and the RAG ask endpoint;
Python FastAPI embedding service (`:8000`); React + Tailwind v4 frontend (`:5173`); MySQL shared
between the two backends.

This is Phase 10 of 10 — the phase that turns a working project into one I can **put on a resume and
defend in an interview.** No new features. Fix, verify, document.

## Task

### 1. Audit pass

Walk the whole repo and report findings **before** changing anything, so I can see what was wrong:

- Any secret hardcoded in a committed file (API key, DB password, JWT secret) — check git history too
- Any place Spring Boot touches `note_chunks.embedding`, or Python touches a table it doesn't own
- Any endpoint missing an ownership check (the multi-tenancy hole class of bug)
- Any controller returning an entity instead of a DTO
- Unused imports, dead code, leftover `System.out.println` / `print()` / `console.log`
- `TODO`/`FIXME` comments still in the code
- Inconsistent error response shapes across controllers

Fix everything found. If a fix is risky, tell me instead of doing it silently.

### 2. Cross-user security test

Write one integration test that walks the **entire** attack surface with two users: user B tries to
read, write, and delete every one of user A's subjects, notes, chunks, and chat history. Every
attempt must be 403 or 404 — never 200. This single test is the one I'd want to point at if asked
"how did you handle multi-tenancy?".

### 3. Resilience checks

Verify and fix behaviour for each failure mode. The app should degrade with a clear message, never
a white screen or a stack trace:

| Failure | Expected |
|---|---|
| Python service down | Upload saves notes, warns; ask returns 502 "search service unavailable" |
| Gemini key invalid / quota hit | Clear message; **nothing written to `chat_history`** |
| MySQL down | Backend fails to start with a readable error, not a wall of stack trace |
| Backend down | Frontend shows "can't reach server", not a hang |
| Expired JWT | Frontend clears auth and redirects to login |
| Very long notes (100k chars) | Chunked correctly, no timeout, no OOM |
| Question with quotes / newlines / emoji | No JSON escaping breakage end to end |
| Two subjects, same question | Answers stay scoped to each subject's own notes — **verify this explicitly**, cross-subject leakage would undermine the entire premise |

### 4. Root `README.md`

The thing a recruiter or interviewer actually opens. Include:

- One-paragraph pitch: what it does and why RAG makes it different from "a chatbot"
- Architecture diagram (ASCII is fine) showing React → Spring Boot → {Python, Gemini} + MySQL
- Tech stack table
- **Setup from zero**: prerequisites, `db/schema.sql`, `.env` / `application-local.properties`
  from the `.example` files, getting a Gemini API key, then the three run commands in order
- A "first run takes a few minutes while the embedding model downloads" warning
- API endpoint reference table
- Screenshots section (leave placeholders and tell me which 4 screens to capture)
- **"Why two backends?"** — a short, honest section: Java has no mature local-embedding library,
  Python's `sentence-transformers` does it in three lines, so ML work goes to Python and everything
  else stays in Spring Boot. This is the question you will be asked in every interview.
- **"Why no vector database?"** — a few hundred chunks per subject; a numpy cosine loop is fast
  enough and the real technique is visible instead of hidden behind a library. Note the honest
  limitation: this is O(n) per query and wouldn't scale to millions of chunks.
- Troubleshooting section for the failure modes in section 3
- Known limitations and the stretch goals (PDF upload, FAISS, embedding cache, streaming)

### 5. Service READMEs

Short `README.md` in `studybuddy-backend/`, `studybuddy-embedding-service/`, and
`studybuddy-frontend/` — what this service does, how to run it, how to test it.

### 6. Code comments where they earn their place

Not everywhere — specifically on the parts I'd be asked to explain:
- `similarity.py` — what cosine similarity measures, in one plain sentence
- `NoteChunkingService` — why chunk size matters to retrieval quality
- `PromptBuilder` — why "use ONLY these notes" is the line that makes this RAG
- `JwtAuthFilter` — the request → validate → set context flow
- `EmbeddingServiceClient` — the service boundary and why React never crosses it

### 7. `DEMO.md`

A 3-minute demo script: exact steps, plus **sample notes to paste** (a short "Java OOP Basics" set,
4–5 paragraphs) and **the exact questions to ask**, including the money question — one phrased with
almost no word overlap with the notes, that still retrieves the right chunk. Also list the questions
an interviewer is likely to ask and a one-line answer for each.

### 8. Final full-stack pass

From a clean start (all three services restarted, fresh browser session), walk the entire flow and
confirm it works: signup → create subject → paste notes → ask → history → logout → login → history
still there. Report anything broken rather than quietly patching it at the end.

## Constraints

- **No new features.** No PDF upload, no FAISS, no streaming, no Docker. Those are stretch goals and
  they stay out.
- Don't refactor working code for style alone. Fix real problems.
- Don't add dependencies unless a fix genuinely requires one.
- Keep the beginner-readable style. Don't "professionalize" it into something I can't explain.

## Verify before moving on

- [ ] `./mvnw clean test` passes, including the new cross-user security test
- [ ] `npm run build` passes with no warnings that matter
- [ ] No secrets anywhere in the repo or in git history
- [ ] Every failure mode in section 3 produces a clear message
- [ ] A stranger could clone the repo and get it running from the README alone
- [ ] The full flow works from a cold start

## Commit

`chore: hardening, security tests, documentation, and demo script`
