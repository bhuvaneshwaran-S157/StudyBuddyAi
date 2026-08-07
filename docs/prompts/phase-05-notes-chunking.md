# Phase 5 — Notes Upload, Chunking, and Embedding Integration

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver. Read `CLAUDE.md` at the repo root first
and follow it strictly.

**Already done:**
- Phase 0: MySQL schema. `note_chunks(id, subject_id, content, embedding JSON NULL, created_at)`
- Phase 1: Spring Boot entities + repositories (`NoteChunk.embedding` is mapped as a `String` that
  Java never parses)
- Phase 2: JWT auth, `CurrentUserService`, `GlobalExceptionHandler`
- Phase 3: `SubjectService.getOwnedSubjectOrThrow(subjectId)` — use it, don't rewrite the ownership check
- Phase 4: Python FastAPI service on `http://localhost:8000` with `POST /embed`
  (`{"chunks":[{"id":..,"text":..}]}` → `{"status":"success","embedded":n}`) and `GET /health`

This is Phase 5 of 10, and it's **the first phase where the two backends actually talk to each other.**

Goal: a student pastes plain-text notes for a subject → Spring Boot splits them into chunks and saves
them with `embedding = NULL` → Spring Boot calls Python's `/embed` → Python fills in the vectors.

## Task

### 1. Chunking — `com.studybuddy.service.NoteChunkingService`

One public method: `List<String> splitIntoChunks(String notes)`.

Rules, in this order:
1. Split on blank lines (`\n\s*\n`) — paragraphs are the natural unit of a student's notes
2. Trim each piece, drop anything blank
3. Drop anything shorter than **30 characters** — headings like "Chapter 2" embed to noise and
   pollute search results
4. If a paragraph exceeds **1000 characters**, split it further on sentence boundaries, packing
   sentences into pieces of up to 1000 chars. An overly long chunk produces a vague, averaged-out
   embedding that matches everything and helps with nothing — comment this reasoning in the code.

Unit-test this class properly: normal paragraphs, `\r\n` line endings, repeated blank lines, a
heading-only line, one giant 3000-char paragraph, all-whitespace input.

### 2. HTTP client — `com.studybuddy.client.EmbeddingServiceClient`

Uses `RestClient` (or `RestTemplate`) configured with base URL from
`embedding.service.url=http://localhost:8000` in `application.properties`, plus a
**30-second timeout** (first embed call can be slow while the model warms up).

Methods:
- `EmbedResult embedChunks(List<ChunkToEmbed> chunks)` — POST `/embed`
- `boolean isHealthy()` — GET `/health`, returns false on any exception

Small request/response DTOs in `com.studybuddy.dto` matching the Python contract exactly. The
Java field names must serialize to `id` and `text` — verify this, a mismatch here fails silently
as "0 embedded".

On connection failure or non-2xx, throw a custom `EmbeddingServiceException` with a clear message.
Log the underlying error server-side; never surface a raw stack trace.

### 3. Service — `com.studybuddy.service.NoteService`

`UploadNotesResponse uploadNotes(Long subjectId, String rawNotes)`:

1. `subjectService.getOwnedSubjectOrThrow(subjectId)`
2. `splitIntoChunks(rawNotes)`; if zero usable chunks, 400 with "Notes are too short or empty."
3. Save all chunks with `embedding = null`, in one `saveAll`
4. Call `embeddingServiceClient.embedChunks(...)` with the **saved ids** and their text
5. Return `{ subjectId, chunksCreated, chunksEmbedded, message }`

Failure behaviour — be deliberate here:
- If the Python service is down or errors, the chunks **stay saved with NULL embeddings** and the
  response is 200 with a truthful message like *"Notes saved, but embedding failed — retry embedding
  once the ML service is running."* Losing the student's pasted notes because a sidecar service was
  down would be the worst possible outcome.
- Add `POST /api/subjects/{id}/notes/reembed` that finds this subject's chunks where
  `embedding IS NULL` and re-sends only those. This makes the failure above recoverable in one click.

`List<NoteChunkResponse> listChunks(Long subjectId)` — ownership check, then return
`{ id, content, embedded (boolean), createdAt }`. **Return `embedded` as a boolean, never the raw
vector** — 384 floats per chunk would bloat the payload for zero user value.

`void deleteChunk(Long chunkId)` — ownership check via the chunk's subject.

Add to `NoteChunkRepository`: `List<NoteChunk> findBySubjectIdAndEmbeddingIsNull(Long subjectId)`
and `long countBySubjectIdAndEmbeddingIsNotNull(Long subjectId)`.

### 4. Controller — `com.studybuddy.controller.NoteController`

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/subjects/{id}/notes` | Body `{"notes": "..."}`, `@NotBlank`, max 100,000 chars |
| GET | `/api/subjects/{id}/notes` | List chunks for the subject |
| POST | `/api/subjects/{id}/notes/reembed` | Retry embedding for chunks with NULL embedding |
| DELETE | `/api/notes/{chunkId}` | Delete one chunk |

### 5. Wire up `chunkCount`

`SubjectResponse.chunkCount` from Phase 3 should now reflect real numbers. Add an `embeddedCount`
alongside it so the subjects screen can show "12 chunks, 12 embedded" — that's the signal that a
subject is actually ready to answer questions.

### 6. Tests

- `NoteChunkingServiceTest` — all the edge cases above, pure unit tests, no Spring context
- An integration test with the embedding client **mocked** (`@MockBean`): upload → chunks saved with
  the expected count; client throws → chunks still saved and the response says embedding failed

Don't write a test that requires the real Python service to be running.

## Constraints

- Spring Boot must **never** compute an embedding, parse the `embedding` column, or import any ML
  library. It sends text and ids; Python writes the vectors.
- Spring Boot must not `UPDATE note_chunks.embedding` itself.
- No PDF/file upload — plain text only in v1.
- No async/queue for embedding. A synchronous call is fine at this scale and much easier to explain.

## Verify before moving on

Run MySQL, the Python service (port 8000), and Spring Boot (8080). Then:

```bash
TOKEN=<login token>
SID=<subject id>
curl -X POST localhost:8080/api/subjects/$SID/notes -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"notes":"Polymorphism is a concept in OOP where one method behaves differently depending on the object calling it.\n\nInheritance means a subclass acquires the properties and methods of its parent class.\n\nEncapsulation is the practice of keeping data private and exposing it only through methods."}'

curl localhost:8080/api/subjects/$SID/notes -H "Authorization: Bearer $TOKEN"
```

- [ ] Response reports 3 chunks created and 3 embedded
- [ ] `SELECT id, JSON_LENGTH(embedding) FROM note_chunks WHERE subject_id = <SID>;` → 384 each
- [ ] Now **stop the Python service** and upload again: chunks are still saved, response says
      embedding failed, `embedding` is NULL. Restart Python, call `/notes/reembed`, and the NULLs fill in.
- [ ] Uploading to another user's subject → 403
- [ ] `./mvnw clean test` passes

## Commit

`feat(backend): notes upload with paragraph chunking and Python embedding integration`
