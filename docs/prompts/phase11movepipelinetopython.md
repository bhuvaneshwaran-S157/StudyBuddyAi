# Phase 11 — Move the Ingestion Pipeline into the Python Service (Refactor)

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver. Read `CLAUDE.md` at the repo root first.
Follow it strictly **except** for the boundary change described below, which you will apply to that
file as your first step.

**The app is complete and working (Phases 0–10):**
- Spring Boot on `:8080` — JWT auth, subjects, **chunking**, notes, RAG ask endpoint, Gemini calls
- Python FastAPI on `:8000` — `/embed` and `/search` only
- React + Tailwind v4 on `:5173`
- MySQL shared by both backends

**This phase adds no user-visible features.** It is a pure refactor. When you're done the app must
behave *exactly* as it does now — same endpoints, same responses, same UI. Only the location of the
chunking logic changes. That is the point: a refactor you can verify by "nothing changed" is a safe
refactor.

The PDF/Word upload feature comes in Phase 12, on top of this.

## Why this change

Right now the ingestion pipeline is split across two languages: Spring Boot chunks the text, Python
embeds it. I'm consolidating the whole RAG pipeline — chunk, embed, search — into the Python service.

The interview story changes from *"Python does the one thing Java can't"* to **"Python owns the RAG
pipeline; Java owns the application."** Both are defensible; the second is closer to how production
RAG systems are actually organised, and it keeps chunk size and embedding behaviour in one place,
since those two decisions are coupled — chunk too large and the embedding averages into uselessness.

## Step 1 — Update `CLAUDE.md` first

The current boundary rules are now wrong. Edit them to say:

**Spring Boot owns:** authentication, users, subjects, chat history, LLM/Gemini calls, ownership
checks, and orchestration. It is the only service React talks to.

**Python owns the RAG pipeline:** chunking, embedding generation, and similarity search.

**Database ownership:**

| Table / operation | Owner |
|---|---|
| `users`, `subjects`, `chat_history` | Spring Boot |
| `note_chunks` — INSERT and UPDATE (ingestion) | **Python** |
| `note_chunks` — SELECT (listing) and DELETE (user removes a chunk) | Spring Boot |

That last row is slightly muddy and I'm accepting it deliberately: writes belong to the pipeline,
while reads and user-initiated deletes belong to the app. Write that reasoning into `CLAUDE.md` as a
comment so I don't have to reconstruct it later — and so I can give a straight answer if an
interviewer pokes at it.

Still true and unchanged: **React never calls Python.** **Python never handles auth, users, subjects,
or chat history.** **Spring Boot never generates embeddings.**

## Code quality — read before writing anything

This is a learning project and I have to explain every line out loud in an interview. That outranks
elegance and cleverness.

- Plain, obvious Python and Java. A readable `for` loop beats a comprehension I have to decode.
- Small functions, one job each.
- **No design patterns.** No abstract chunker base class, no strategy objects, no plugin registry.
  A module with two or three functions is the right shape for `chunking.py`.
- No async Python. Keep the synchronous style the service already uses.
- Comment the **why**, not the what.
- Don't "improve" code you're moving. Port the chunking rules exactly as they are, then verify
  identical behaviour. Changing logic and location at the same time makes any regression impossible
  to attribute.

## Task

### 1. Python — `chunking.py` (new)

Port `NoteChunkingService` from Java, rule for rule:

```python
def split_into_chunks(notes: str) -> list[str]
```

1. Split on blank lines (`\n\s*\n`)
2. Trim each piece, drop blanks
3. Drop anything shorter than 30 characters (headings embed to noise)
4. Split anything over 1000 characters further on sentence boundaries, packing sentences up to 1000

Read the existing Java class and match it exactly — including the constants. Port its unit tests too;
the Java tests are your specification.

### 2. Python — `db.py` additions

- `insert_chunks(subject_id: int, texts: list[str]) -> list[int]` — INSERT rows with `embedding` NULL,
  return the new ids
- `get_unembedded_chunks(subject_id: int) -> list[tuple[int, str]]` — rows where `embedding IS NULL`

Keep the existing bound-parameter style. Never build SQL with string formatting.

### 3. Python — new and changed endpoints in `main.py`

**`POST /ingest`** — replaces the Spring Boot chunking flow
```json
{ "subjectId": 5, "text": "full raw notes..." }
```
→ `{ "chunksCreated": 12, "chunksEmbedded": 12 }`

Steps: chunk the text → insert rows → batch-embed all of them → update each row. If zero usable
chunks come out, return `{"chunksCreated": 0, "chunksEmbedded": 0}` with 200 and let Java decide
what to tell the user.

**`POST /reembed`**
```json
{ "subjectId": 5 }
```
→ `{ "chunksEmbedded": 3 }`

Finds this subject's rows with `embedding IS NULL`, embeds them, updates them. This replaces the
Java-side re-embed logic entirely.

**`POST /search`** — unchanged.

**`POST /embed`** — **delete it.** It took chunk ids and texts from Java, which no longer happens.
Its work is now inside `/ingest` and `/reembed`. Leaving a dead endpoint around is exactly the kind
of thing I'd get asked about and couldn't justify.

**`GET /health`** — unchanged.

Validate that `subjectId` is a positive integer. Python does **not** check ownership — Spring Boot
has already done that before calling, and Python has no concept of users. Comment that so it's clear
it's a deliberate boundary, not an oversight.

### 4. Java — delete and rewire

**Delete:**
- `NoteChunkingService.java` and `NoteChunkingServiceTest.java`
- The embed-related methods on the client

**Rename** `EmbeddingServiceClient` → `RagServiceClient`. The name is now wrong and the rename is
small and contained. New methods:
- `IngestResult ingest(Long subjectId, String text)` → `POST /ingest`
- `ReembedResult reembed(Long subjectId)` → `POST /reembed`
- `List<SearchResult> search(...)` — unchanged
- `boolean isHealthy()` — unchanged

Keep the 30-second timeout and the `EmbeddingServiceException` handling. Rename the exception to
`RagServiceException` to match.

**Rewrite `NoteService.uploadNotes(subjectId, rawNotes)`** as a thin orchestrator:
1. `subjectService.getOwnedSubjectOrThrow(subjectId)`
2. `ragServiceClient.ingest(subjectId, rawNotes)`
3. If it returns 0 chunks created → 400 "Notes are too short or empty."
4. Return the same `UploadNotesResponse` shape as before

**`listChunks` and `deleteChunk` stay in Java, unchanged** — reads and user-initiated deletes remain
Java's job per the updated boundary.

### 5. The failure-behaviour regression — handle it explicitly

Today, if Python is down, the notes still save with NULL embeddings and `/reembed` recovers them.
**After this refactor that's no longer possible** — Python owns the insert, so if Python is down,
nothing saves at all.

I'm accepting that trade, but it must fail well:
- Java returns **502** with: *"The notes service is unavailable. Your notes were not saved — please
  try again in a moment."* Say plainly that nothing was saved, so I don't assume it worked.
- **The frontend must not clear the textarea on failure.** Losing a long paste because a sidecar
  service was restarting is the worst outcome in this app. Check `NotesPage` — it currently clears on
  success; make sure that only happens on success.

Note this trade-off in the root `README.md` troubleshooting section.

### 6. Tests

**Python:** port the Java chunking tests to pytest (add `pytest` to `requirements.txt`) — normal
paragraphs, `\r\n`, repeated blank lines, heading-only line, one 3000-char paragraph, whitespace-only
input. Plus a test that `/ingest` on text producing no usable chunks returns zeros rather than erroring.

**Java:** update the existing notes integration test to mock `RagServiceClient` instead of the old
client. Same assertions as before — the response contract hasn't changed. The client throwing should
now produce a 502 with nothing saved.

### 7. Docs

Update `README.md`, `studybuddy-backend/README.md`, and
`studybuddy-embedding-service/README.md` for the new split. The Python service is no longer just an
"embedding service" — describe it as the RAG pipeline service. Leave the **folder name alone**;
renaming it would churn every path in every doc for no real benefit, but say in its README that the
name is historical.

Also update `docs/architecture.md` §5.1 and `docs/system_design.md` §6.1, both of which currently say
Spring Boot does the chunking.

## Constraints

- **No new user-facing features.** No PDF, no docx, no UI changes beyond the textarea-clearing fix.
- Don't change the chunking rules or constants while moving them. Port exactly.
- Don't change any Spring Boot endpoint's path, request shape, or response shape.
- Python still has no auth, no user concepts, no chat history, and never calls an external API.
- No async Python, no ORM models in the Python service — keep the existing `text()` SQL style.
- No new dependencies beyond `pytest`.

## Verify before moving on

The whole point is that nothing observable changed. With all three services running:

- [ ] Paste the same 3-paragraph notes as before → 3 chunks created, 3 embedded, identical response
- [ ] `SELECT id, JSON_LENGTH(embedding) FROM note_chunks;` → 384 each, as before
- [ ] Ask a question → same retrieval quality, same answer behaviour
- [ ] **The semantic test still passes:** a question sharing almost no words with a note still
      retrieves the right chunk
- [ ] Chunk list, chunk delete, subject delete cascade — all unchanged in the UI
- [ ] Stop Python → upload → **502 with a clear "not saved" message, and the textarea keeps my text**
- [ ] Restart Python → upload again → works
- [ ] Upload with Python running but a subject that already has notes → new chunks append correctly
- [ ] Another user's subject → still 403 (ownership check still runs in Java before any Python call)
- [ ] `./mvnw clean test` passes
- [ ] `pytest` passes in `studybuddy-embedding-service/`
- [ ] `npm run build` passes
- [ ] `grep -r "NoteChunkingService" .` returns nothing outside git history
- [ ] No `/embed` route remains in `main.py`

## Commit

`refactor: move chunking into the Python service so it owns the full RAG pipeline`
