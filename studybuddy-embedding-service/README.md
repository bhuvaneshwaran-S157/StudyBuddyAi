# StudyBuddy Embedding Service

A small FastAPI service with exactly two jobs: turn text into embedding vectors
(`/embed`), and find the note chunks closest in meaning to a question
(`/search`). It knows nothing about users, subjects, or chat history - only
text and numbers. Only Spring Boot talks to it, over plain HTTP on localhost.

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
- `POST /embed` - embed a batch of `{id, text}` chunks and store the vectors
- `POST /search` - embed a question and return the top matching chunk ids for a subject
