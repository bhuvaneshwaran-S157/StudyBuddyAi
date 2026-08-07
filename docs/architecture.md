# Architecture — StudyBuddy AI (Project 3)

## 1. High-Level Idea
Two backend services, each with one clear job, sharing one MySQL database:

- **Spring Boot** = the "brain" of the app — users, subjects, notes, chat
  history, and talking to the LLM for final answers.
- **Python (FastAPI) microservice** = the "embedding engine" — turns text into
  vectors and finds the closest matches. It does NOT handle users, auth, or
  chat history. It only knows about text and numbers.

React never talks to Python directly — it only talks to Spring Boot. Spring
Boot calls the Python service internally when it needs embeddings or a
similarity search. This keeps the frontend simple and keeps Python's
responsibility narrow and easy to explain.

---

## 2. Diagram (Text Form)

```
┌─────────────────────┐   REST (JSON)    ┌───────────────────────────┐
│   React Frontend     │ ───────────────▶ │      Spring Boot App        │
│  (Tailwind CSS v4)   │ ◀─────────────── │  (main backend, Java)       │
└─────────────────────┘                   └───────────┬─────────┬─────┘
                                                        │         │
                                     internal REST call │         │ external REST call
                                                        ▼         ▼
                                      ┌──────────────────────┐  ┌───────────────────────┐
                                      │  Python ML Service     │  │   External LLM API      │
                                      │  (FastAPI)              │  │  (e.g. Gemini/OpenAI)   │
                                      │  - generate embeddings  │  │  generates final answer │
                                      │  - cosine similarity     │  └───────────────────────┘
                                      │    search                │
                                      └──────────┬───────────────┘
                                                 │
                                                 ▼
                                      ┌───────────────────┐
                                      │   MySQL Database     │
                                      │ users, subjects,      │
                                      │ note_chunks (with      │
                                      │ embedding column),     │
                                      │ chat_history            │
                                      └───────────────────┘
                                                 ▲
                                                 │ Spring Boot also reads/writes here
                                                 │ (users, subjects, chat_history, chunk text)
```

Both Spring Boot and the Python service connect to the **same MySQL database**,
but each only touches the tables/columns relevant to its job:
- Spring Boot: `users`, `subjects`, `chat_history`, and the text part of `note_chunks`.
- Python service: mainly the `embedding` column of `note_chunks` (reads chunk
  text to embed it, writes the resulting vector back).

---

## 3. Why This Split (Beginner Reasoning)

- **Why not do everything in Java?** Because generating good text embeddings
  from scratch in Java is hard — there's no simple, well-documented, free
  library like Python's `sentence-transformers`. Rather than fight the
  language, we use the right tool for this one job.
- **Why not do everything in Python?** Because Spring Boot + MySQL + JPA is
  what you already know and want to build with, and auth/CRUD/chat-history are
  simple, well-trodden ground in Java. No reason to rewrite the whole app in Python.
- **Why not a vector database?** For a student project with a few hundred
  chunks per subject, a simple `numpy` cosine-similarity loop in the Python
  service is fast enough and MUCH easier to understand than learning FAISS,
  Pinecone, or pgvector. It's a real, working version of the same idea — just
  not built for millions of rows.
- **Why no Docker?** Two services (Spring Boot + Python) can each be run with
  one command in two terminals. Docker would add a layer of concepts
  (containers, networking, compose files) that don't help you understand RAG.

---

## 4. Components

### 4.1 Frontend (React + Tailwind v4)
- `LoginPage` — login/signup form
- `SubjectListPage` — list of subjects, create new subject
- `NotesUploadPage` — textarea to paste notes
- `ChatPage` — question input + chat bubble history

### 4.2 Spring Boot (Main Backend)
- `controller/` — REST endpoints for frontend (auth, subjects, notes, chat)
- `service/` — business logic, including calling the Python service and the LLM API
- `repository/` — Spring Data JPA repositories for MySQL
- `entity/` — Java classes matching database tables
- `client/` — small classes that call the Python service and the LLM API over HTTP

### 4.3 Python ML Microservice (FastAPI)
- `main.py` — FastAPI app with two endpoints: `/embed` and `/search`
- `embedding_model.py` — loads the `sentence-transformers` model once at startup
- `db.py` — small helper to read/write the `note_chunks` table directly (using SQLAlchemy or `pymysql`)
- `similarity.py` — cosine similarity logic using `numpy`

### 4.4 MySQL Database
Shared database — see `system_design.md` for full schema.

### 4.5 External LLM API
Called only by Spring Boot, only for the final "write a clear answer" step —
not for embeddings.

---

## 5. Data Flow

### 5.1 Uploading Notes
1. Student pastes notes → React sends text to Spring Boot.
2. Spring Boot splits text into paragraph chunks, saves each as a row in
   `note_chunks` (embedding column empty for now).
3. Spring Boot calls Python service's `POST /embed` with the list of new chunk
   texts + their IDs.
4. Python service generates an embedding vector for each chunk and updates the
   `embedding` column for those rows directly in MySQL.

### 5.2 Asking a Question
1. Student types a question → React sends it to Spring Boot.
2. Spring Boot calls Python service's `POST /search` with the question text and subject ID.
3. Python service:
   - Generates an embedding for the question.
   - Loads all chunk embeddings for that subject from MySQL.
   - Computes cosine similarity between the question embedding and each chunk embedding.
   - Returns the top 3 chunk IDs + scores.
4. Spring Boot fetches the actual text of those top 3 chunks from MySQL.
5. Spring Boot builds a prompt (question + those chunks) and calls the external LLM API.
6. Spring Boot saves the question + answer in `chat_history`.
7. Spring Boot returns the answer to React, which displays it in the chat UI.

---

## 6. What Makes This "Real" but Still Beginner-Friendly
- Uses actual vector embeddings and cosine similarity — the real RAG technique,
  not a keyword-matching shortcut.
- Python is used for exactly one well-scoped reason (embeddings), which is
  easy to justify and explain — not "Python because AI."
- Still avoids unnecessary complexity: no Docker, no vector database, no
  microservices beyond the two that are actually needed.
- Every service has ONE job, which makes debugging and explaining much easier
  than one giant tangled app.

---

## 7. Stretch Goals (Not Required)
- Swap the manual `numpy` similarity loop for FAISS once comfortable with the basics.
- Support PDF upload (extract text, then same chunking pipeline).
- Cache embeddings so re-uploading identical notes doesn't recompute them.
- Add streaming answers (typing effect) from the LLM API.
