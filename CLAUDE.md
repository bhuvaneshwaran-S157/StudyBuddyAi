# StudyBuddy AI — Project Conventions

Read this before every task. These rules override your defaults.

## What this project is

A RAG-based "doubt solver". A student uploads their own notes for a subject, then asks
questions. The app retrieves the most semantically similar note chunks and sends them to an
LLM, so answers are grounded in *their* notes rather than the open internet.

## Architecture (do not deviate)

```
React (5173) ──REST──> Spring Boot (8080) ──REST──> Python FastAPI (8000)
                            │                              │
                            └──────> MySQL (3306) <────────┘
                            │
                            └──REST──> Gemini API
```

- **React never calls the Python service.** Only Spring Boot does.
- **Python never handles auth, users, subjects, or chat history.** It knows only text and numbers.
- **Spring Boot never generates embeddings.** It never calls `sentence-transformers`.
- Only Spring Boot calls Gemini. Python does not call any external API.

Spring Boot owns: authentication, users, subjects, chat history, LLM/Gemini calls, ownership
checks, and orchestration. It is the only service React talks to.

Python owns the RAG pipeline: document text extraction (PDF/DOCX/TXT), chunking,
embedding generation, and similarity search.

## Ownership of the shared database

| Table / operation | Owner |
|---|---|
| `users`, `subjects`, `chat_history` | Spring Boot |
| `note_chunks` — INSERT and UPDATE (ingestion) | Python |
| `note_chunks` — SELECT (listing) and DELETE (user removes a chunk) | Spring Boot |

<!--
That last row is deliberately a bit muddy: writes belong to the ingestion pipeline (Python
chunks, embeds, and inserts in one step), while reads and user-initiated deletes belong to the
app (listing chunks and letting a user remove one are UI/ownership concerns, not pipeline
concerns). It's a defensible split, not an accident — if asked, the answer is "the pipeline
owns producing rows, the app owns presenting and removing them."
-->

Python has no concept of users or ownership — it trusts subjectId as given. Spring Boot
verifies the caller owns the subject *before* ever calling Python.

## Tech stack

| Layer | Choice |
|---|---|
| Java | 21 (LTS) |
| Backend | Spring Boot 3.x (latest stable), Maven, Spring Web, Spring Data JPA, Spring Security, Validation |
| DB | MySQL 8.x, `mysql-connector-j` |
| Auth | JWT via `io.jsonwebtoken:jjwt` (api + impl + jackson), BCrypt hashing |
| Python | 3.11+, FastAPI, uvicorn, sentence-transformers, numpy, SQLAlchemy, pymysql, python-dotenv, pypdf, python-docx, python-multipart |
| Embedding model | `all-MiniLM-L6-v2` — 384 dimensions |
| Frontend | React 18+ via Vite, Tailwind CSS **v4** (`@import "tailwindcss";` in CSS, `@tailwindcss/vite` plugin — **not** the v3 `tailwind.config.js` + `@tailwind base` setup), React Router, axios |
| LLM | Google Gemini REST `generateContent`, model configurable via property, default a current Flash model |

Before adding any dependency not listed here, stop and ask.

## Code style — this is a learning project

The author is a student who must be able to explain **every single file** in an interview.

- Small classes, small functions, one job each.
- Plain, obvious code. No custom annotations, no AOP, no reflection tricks, no generics gymnastics.
- **No design patterns beyond Controller → Service → Repository.** No factories, no strategies, no builders unless Lombok provides it.
- Comment the *why*, not the *what*. One or two lines above anything non-obvious (especially the embedding/cosine-similarity math).
- Prefer 20 lines of readable code over 5 lines of clever code.
- Use Lombok (`@Data`, `@RequiredArgsConstructor`) to cut boilerplate on entities and DTOs.
- Constructor injection only. Never `@Autowired` on fields.

## Explicitly out of scope — do not add these

- Docker / docker-compose
- Vector databases (FAISS, Pinecone, pgvector, Chroma)
- LangChain, Spring AI, or any RAG framework — the retrieval logic is written by hand on purpose
- OCR / scanned-document support (Tesseract or similar) — scanned PDFs are detected and
  rejected with a clear message instead
- Streaming / SSE responses
- Redis, message queues, caching layers
- Redux or any state management library
- Microservices beyond the two that exist

If a task seems to need one of these, say so and propose the simple alternative instead of adding it.

## Secrets

- Never hardcode the Gemini API key, DB password, or JWT secret.
- Spring Boot reads them from `application-local.properties` (gitignored) or environment variables.
- Python reads them from `.env` via `python-dotenv` (gitignored).
- Never print a secret to logs or console.

## Error handling

- Every controller returns a sensible HTTP status: 400 validation, 401 bad/missing token, 403 wrong owner, 404 missing, 502 when Python or Gemini fails.
- Never leak stack traces to the frontend. Return `{ "error": "human readable message" }`.
- When Spring Boot's call to the Python service or Gemini fails, log the real cause server-side and return a clear message to the user.

## Working agreement

- Work only on the phase you were asked to. Do not scaffold ahead.
- After finishing, print the exact commands to run and test what you built.
- End every phase with a git commit using the message given in the phase prompt.
- If something in the prompt conflicts with this file, ask before guessing.
