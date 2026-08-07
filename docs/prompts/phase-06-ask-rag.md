# Phase 6 — Ask a Doubt: Semantic Search + Gemini + Chat History

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver. Read `CLAUDE.md` at the repo root first
and follow it strictly.

**Already done:**
- Phases 0–3: MySQL schema, Spring Boot skeleton, JWT auth, subjects API
  (`SubjectService.getOwnedSubjectOrThrow`)
- Phase 4: Python service on `:8000` with `POST /search`
  (`{"subjectId":5,"question":"..."}` → `{"results":[{"chunkId":101,"score":0.87}, ...]}`)
- Phase 5: notes upload → chunks in `note_chunks` with embeddings filled in by Python;
  `EmbeddingServiceClient` already exists with base URL config and timeouts

This is Phase 6 of 10 — **the payoff phase.** Everything before this was plumbing. Here the full RAG
loop closes: question → semantic search → retrieved chunks → grounded LLM answer → saved history.

## Task

### 1. Extend `EmbeddingServiceClient`

Add `List<SearchResult> search(Long subjectId, String question, int topK)` calling `POST /search`.
`SearchResult` = `{ chunkId, score }`. Same error handling as Phase 5: connection failure or non-2xx
throws `EmbeddingServiceException`.

### 2. Gemini client — `com.studybuddy.client.LlmApiClient`

Config in `application.properties` (values in the gitignored `application-local.properties`):
- `gemini.api.key`
- `gemini.model` — default to a current Gemini Flash model
- `gemini.api.url` — the `generateContent` endpoint, model name interpolated

**Check the current Gemini REST request/response shape in Google's docs before writing this** —
don't guess the JSON structure from memory. Send the key via the `x-goog-api-key` header rather than
a URL query param so it can't leak into logs.

One method: `String generateAnswer(String prompt)`. It builds the request body, POSTs, and pulls the
answer text out of the response. Handle these explicitly with clear messages:
- 401/403 → "AI service authentication failed" (log that the key is likely wrong)
- 429 → "AI service is busy, please try again in a moment"
- empty/blocked/safety-filtered response → a friendly fallback, not a `NullPointerException`
- timeout → 30 seconds, then a clear message

Never log the API key. Log the prompt only at DEBUG level.

### 3. Prompt building — `com.studybuddy.service.PromptBuilder`

A separate, tiny class, because **the prompt is the actual product** and I want it in one obvious
place I can point at and tune.

`String build(String question, List<String> chunks)` producing roughly:

```
You are a study assistant. Answer the student's question using ONLY the notes below.

Rules:
- If the notes do not contain the answer, say "I couldn't find this in your notes" and stop.
- Do not use outside knowledge.
- Explain simply, as if to a student revising for an exam.
- Keep the answer under 200 words.

NOTES:
[1] <chunk 1>
[2] <chunk 2>
[3] <chunk 3>

QUESTION: <question>

ANSWER:
```

The "ONLY / don't use outside knowledge" instruction is the entire reason this is RAG and not just a
chatbot with extra steps — comment that in the class.

### 4. Orchestration — `com.studybuddy.service.ChatService`

`AskResponse ask(Long subjectId, String question)`:

1. `subjectService.getOwnedSubjectOrThrow(subjectId)`
2. `embeddingServiceClient.search(subjectId, question, 3)`
3. **If results are empty** → return early with a helpful answer instead of calling the LLM:
   *"You haven't uploaded any notes for this subject yet, so I have nothing to answer from."*
   (Distinguish "no chunks at all" from "chunks exist but none are embedded" and say so —
   the second means run re-embed.)
4. Fetch the chunk texts for those ids via `NoteChunkRepository.findAllById`, then
   **reorder them to match the score ordering** — `findAllById` does not preserve order, and the
   most relevant chunk should be first in the prompt
5. Build the prompt, call `llmApiClient.generateAnswer(...)`
6. Save `ChatHistory(subjectId, question, answer)`
7. Return `AskResponse { question, answer, usedChunks (the chunk texts), scores }`

Returning `usedChunks` is deliberate: the UI shows which notes the answer came from, which is what
makes the whole thing trustworthy and demoable.

Also: `List<ChatHistoryResponse> getHistory(Long subjectId)` — ownership check, oldest first so the
UI can render it as a conversation.

**Failure policy:** if the LLM call fails, do **not** save to `chat_history` — a saved row with an
error string in it would corrupt the student's revision log. Return 502 with a clear message.
If the Python search fails, also 502, with a message distinguishing "search service unavailable"
from "AI service unavailable" so I can debug from the UI alone.

### 5. Controller — `com.studybuddy.controller.ChatController`

| Method | Path | Body / Returns |
|---|---|---|
| POST | `/api/subjects/{id}/ask` | `{"question": "..."}` (`@NotBlank`, max 1000 chars) → `AskResponse` |
| GET | `/api/subjects/{id}/history` | → `List<ChatHistoryResponse>` `{id, question, answer, createdAt}` |
| DELETE | `/api/subjects/{id}/history` | clear history for this subject → 204 |

### 6. Tests

Integration test with **both** `EmbeddingServiceClient` and `LlmApiClient` mocked:
- happy path → answer returned, one `chat_history` row written, `usedChunks` populated in
  score order
- empty search results → early-return message, **no LLM call made** (verify with Mockito `never()`)
- LLM throws → 502 **and no `chat_history` row created**
- another user's subject → 403

Plus a `PromptBuilderTest` asserting the question and all chunks appear in the output.

## Constraints

- No LangChain, no Spring AI, no RAG framework. Hand-written retrieval is the point of the project.
- No streaming/SSE — the answer arrives complete.
- No conversation memory: each question is answered independently against the notes. Multi-turn
  context is a stretch goal, not v1.
- `topK` stays at 3. Don't make it configurable per request yet.
- Spring Boot still never computes embeddings, and still never reads the `embedding` column.

## Verify before moving on

All three processes running (MySQL, Python :8000, Spring Boot :8080), with notes uploaded from
Phase 5.

```bash
TOKEN=<login token>; SID=<subject with notes>
curl -X POST localhost:8080/api/subjects/$SID/ask -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"question":"What is polymorphism?"}'

curl localhost:8080/api/subjects/$SID/history -H "Authorization: Bearer $TOKEN"
```

- [ ] The answer is grounded in my notes and `usedChunks` shows the right paragraphs
- [ ] **The semantic test:** ask something phrased with none of the notes' words — e.g. if a note says
      *"a subclass acquires the properties of its parent"*, ask *"how does one class reuse another
      class's features?"* — and the right chunk is still retrieved. This is the demo moment of the
      whole project.
- [ ] Ask something genuinely not in the notes → the model says it couldn't find it, rather than
      inventing an answer
- [ ] Asking on a subject with no notes → helpful message, and no Gemini call in the logs
- [ ] History returns both questions in order
- [ ] Kill the Python service → ask → 502 with "search service unavailable", nothing written to
      `chat_history`
- [ ] `./mvnw clean test` passes

## Commit

`feat(backend): RAG ask endpoint with semantic search, Gemini answers, and chat history`
