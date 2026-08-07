# Phase 4 — Python Embedding Service (FastAPI)

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver. Read `CLAUDE.md` at the repo root first
and follow it strictly.

The Java backend (Spring Boot, port 8080) handles users, subjects, notes and chat. This phase builds
the **other** service: a small Python FastAPI app on port 8000 whose entire job is (1) turn text into
embedding vectors and (2) find the chunks closest in meaning to a question. It handles no auth, no
users, no chat history. It knows only text and numbers.

**Already done:**
- Phase 0: MySQL DB `studybuddy` with `note_chunks(id, subject_id, content, embedding JSON, created_at)`.
  `embedding` is NULL until this service fills it in.
- Phases 1–3: Spring Boot with auth and subjects.

This is Phase 4 of 10. It's **fully standalone** — nothing here imports or depends on Java. I want to
test it with curl before Spring Boot ever calls it (that happens in Phase 5).

### Database ownership — the rule that matters most

This service reads `note_chunks.id`, `.subject_id`, `.content` and **writes only `note_chunks.embedding`.**
It must never insert or delete rows, and never touch `users`, `subjects`, or `chat_history`.
Spring Boot owns everything else.

## Task

Build in `studybuddy-embedding-service/`, following this file layout:

```
studybuddy-embedding-service/
├── main.py              # FastAPI app, /embed and /search routes
├── embedding_model.py   # loads sentence-transformers model ONCE at startup
├── similarity.py        # cosine similarity with numpy
├── db.py                # read chunks / write embeddings
├── config.py            # env-based settings
├── requirements.txt
├── .env.example
└── README.md            # how to run it
```

### 1. `requirements.txt`

`fastapi`, `uvicorn[standard]`, `sentence-transformers`, `numpy`, `sqlalchemy`, `pymysql`,
`python-dotenv`, `pydantic`. Pin to current stable versions.

### 2. `config.py`

Load from `.env` via `python-dotenv`: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`,
plus `MODEL_NAME` (default `all-MiniLM-L6-v2`) and `TOP_K` (default `3`).
Build the SQLAlchemy URL from those. Fail loudly at startup if a required var is missing —
a clear error beats a mysterious connection failure later.

Also create the real `.env` with my local MySQL credentials (ask me if you don't have them).

### 3. `embedding_model.py`

Load the SentenceTransformer **once at module import**, not per request — loading it per request
would make every call take seconds. Add a comment saying exactly that.

Expose:
- `embed_one(text: str) -> list[float]`
- `embed_many(texts: list[str]) -> list[list[float]]` — use the model's batch encoding, it's much
  faster than looping
- `EMBEDDING_DIM` (384 for MiniLM)

Print a one-line startup log when the model finishes loading, so I can tell the difference between
"still downloading weights" and "hung".

### 4. `db.py`

SQLAlchemy engine + a small session helper. Three functions, raw SQL via `text()` is fine and
arguably clearer here than the ORM:

- `get_chunk_texts(chunk_ids: list[int]) -> list[tuple[int, str]]` — fetch `(id, content)` for the
  given ids
- `save_embedding(chunk_id: int, vector: list[float]) -> None` — `UPDATE note_chunks SET embedding = :v
  WHERE id = :id`, storing `json.dumps(vector)`
- `get_chunks_with_embeddings(subject_id: int) -> list[tuple[int, list[float]]]` — fetch all chunks
  for a subject where `embedding IS NOT NULL`, `json.loads` each one

Always use bound parameters, never string-formatted SQL.

### 5. `similarity.py`

```python
def cosine_similarity(vec_a, vec_b) -> float
```

Implement it with numpy: dot product over the product of norms. Guard against a zero-norm vector
(return 0.0) so an empty or degenerate embedding can't produce a `nan` that poisons the sort.

Add a short comment explaining in plain English what cosine similarity measures — angle between two
vectors, 1.0 = same direction/meaning, 0 = unrelated. I need to be able to say this out loud in an
interview.

Also add `rank_chunks(question_vector, chunks, top_k)` returning the top-k
`{"chunkId": int, "score": float}` sorted descending, scores rounded to 4 decimals.

### 6. `main.py`

FastAPI app with Pydantic request/response models.

**`POST /embed`**

```json
{ "chunks": [ { "id": 101, "text": "Polymorphism is..." }, { "id": 102, "text": "Example: draw()..." } ] }
```
→ `{ "status": "success", "embedded": 2 }`

Behaviour: batch-encode all texts in one call, then write each vector back to its row. If a chunk id
doesn't exist in the DB, skip it and include a `"skipped"` count in the response rather than failing
the whole batch.

**`POST /search`**

```json
{ "subjectId": 5, "question": "What is polymorphism?" }
```
→ `{ "results": [ { "chunkId": 101, "score": 0.87 }, { "chunkId": 102, "score": 0.74 } ] }`

Behaviour: embed the question, load all embedded chunks for that subject, score, return top `TOP_K`.
Accept an optional `topK` in the request to override the default. If the subject has **no embedded
chunks**, return `{"results": []}` with 200 — not an error. Spring Boot will handle that case as
"you haven't uploaded notes yet."

**`GET /health`** → `{"status": "ok", "model": "...", "dim": 384}`. Spring Boot uses this to tell
"Python is down" from "Python errored".

Bind to `127.0.0.1` only — this service must not be reachable from outside the machine. It has no
auth by design, because only Spring Boot on localhost talks to it. Put that reasoning in a comment.

### 7. `README.md`

Setup steps: create venv, install requirements, copy `.env.example` → `.env`, run
`uvicorn main:app --reload --port 8000`. Note that the **first run downloads ~90 MB of model weights**
and takes a few minutes — otherwise I'll think it's frozen.

## Constraints

- No FAISS, Chroma, pgvector, or any vector DB. A numpy loop over a few hundred chunks is the point.
- No LangChain / LlamaIndex. Retrieval logic is written by hand.
- No auth, no user concepts, no chat history in this service — ever.
- Do not INSERT or DELETE rows in `note_chunks`. UPDATE of the `embedding` column only.
- No async DB driver. Plain synchronous SQLAlchemy is easier to read.

## Verify before moving on

Insert two test rows by hand, then exercise the API:

```sql
INSERT INTO users (name,email,password) VALUES ('t','t@t.com','x');
INSERT INTO subjects (user_id,name) VALUES (1,'Test');
INSERT INTO note_chunks (subject_id,content) VALUES
 (1,'Polymorphism means one method can behave differently depending on the object calling it.'),
 (1,'Photosynthesis is how plants convert sunlight into chemical energy.');
```

```bash
curl localhost:8000/health
curl -X POST localhost:8000/embed -H 'Content-Type: application/json' \
  -d '{"chunks":[{"id":1,"text":"Polymorphism means one method can behave differently depending on the object calling it."},{"id":2,"text":"Photosynthesis is how plants convert sunlight into chemical energy."}]}'
curl -X POST localhost:8000/search -H 'Content-Type: application/json' \
  -d '{"subjectId":1,"question":"How does a subclass override behaviour?"}'
```

- [ ] `SELECT id, JSON_LENGTH(embedding) FROM note_chunks;` returns 384 for both rows
- [ ] The search above ranks **chunk 1 above chunk 2** — even though the question shares almost no
      words with it. **This is the proof the app does semantic search, not keyword matching.**
      If this doesn't hold, stop and debug before Phase 5.
- [ ] `/search` on a subject with no embedded chunks returns `{"results": []}`, status 200
- [ ] Second and later requests are fast (model loaded once, not per request)

Then clean up the test rows.

## Commit

`feat(ml): FastAPI embedding service with /embed and /search using sentence-transformers`
