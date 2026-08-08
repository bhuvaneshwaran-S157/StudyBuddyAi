# StudyBuddy Embedding Service

A small FastAPI service that owns the whole RAG pipeline: splitting raw notes into
chunks (`/ingest`), generating embedding vectors for them, filling in any that failed
to embed (`/reembed`), and finding the note chunks closest in meaning to a question
(`/search`). It knows nothing about users, subjects, or chat history - only text and
numbers. Only Spring Boot talks to it, over plain HTTP on localhost.

The folder name is historical - it started as an embedding-only service in an earlier
phase and grew to own chunking and search too. Renaming the folder would churn every
path in every doc for no real benefit, so the name stayed.

## Setup

```bash
# from studybuddy-embedding-service/
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

pip install -r requirements.txt

copy .env.example .env       # Windows
# cp .env.example .env       # macOS/Linux
# then fill in your local MySQL credentials
```

## Run

```bash
uvicorn main:app --reload --port 8000 --host 127.0.0.1
```

**First run downloads the model weights (~90 MB) and can take a few minutes** -
if it looks stuck the first time, it's probably still downloading, not frozen.
You'll see a "Loading embedding model..." log line, followed by a "loaded"
line once it's ready. Every run after that is fast, since the model is cached
locally.

## Endpoints

- `GET /health` - `{"status": "ok", "model": "...", "dim": 384}`
- `POST /ingest` - `{subjectId, text}` → chunk the raw notes, insert each chunk as a
  `note_chunks` row, embed them, and store the vectors. Returns
  `{chunksCreated, chunksEmbedded}`.
- `POST /reembed` - `{subjectId}` → find that subject's chunks with a NULL embedding,
  embed them, and store the vectors. Returns `{chunksEmbedded}`.
- `POST /search` - embed a question and return the top matching chunk ids for a subject

`subjectId` ownership is verified by Spring Boot before it ever calls this service -
Python has no concept of users, so every endpoint here trusts the subjectId it's given.
