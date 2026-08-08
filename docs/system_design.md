# System Design — StudyBuddy AI (Project 3)

## 1. Database Schema (MySQL — shared by Spring Boot & Python service)

### Table: `users`
| Column | Type | Notes |
|---|---|---|
| id | BIGINT (PK, auto increment) | |
| name | VARCHAR(100) | |
| email | VARCHAR(150) | unique |
| password | VARCHAR(255) | stored hashed, never plain text |
| created_at | DATETIME | |

### Table: `subjects`
| Column | Type | Notes |
|---|---|---|
| id | BIGINT (PK, auto increment) | |
| user_id | BIGINT (FK → users.id) | owner of this subject |
| name | VARCHAR(100) | e.g. "Java Basics" |
| created_at | DATETIME | |

### Table: `note_chunks`
| Column | Type | Notes |
|---|---|---|
| id | BIGINT (PK, auto increment) | |
| subject_id | BIGINT (FK → subjects.id) | |
| content | TEXT | one small paragraph of notes |
| embedding | JSON (or LONGTEXT storing JSON) | list of numbers, e.g. `[0.021, -0.113, ...]` — written by Python service |
| created_at | DATETIME | |

> **Note on `embedding` column:** MySQL doesn't have a native vector type, so
> we store the embedding as a JSON array of floats (usually 384 numbers, since
> we're using a small `sentence-transformers` model). This is simple, works
> fine at student-project scale, and is easy to inspect by eye in a DB client.

### Table: `chat_history`
| Column | Type | Notes |
|---|---|---|
| id | BIGINT (PK, auto increment) | |
| subject_id | BIGINT (FK → subjects.id) | |
| question | TEXT | what the student asked |
| answer | TEXT | what the AI answered |
| created_at | DATETIME | |

**Relationships:**
```
users (1) ──── (many) subjects (1) ──── (many) note_chunks (has embedding)
                                  (1) ──── (many) chat_history
```

---

## 2. Spring Boot — REST API Endpoints (Frontend-facing)

### Auth
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/signup` | Create a new user |
| POST | `/api/auth/login` | Log in, returns a token |

### Subjects
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/subjects` | Create a new subject |
| GET | `/api/subjects` | List subjects for logged-in user |
| DELETE | `/api/subjects/{id}` | Delete a subject |

### Notes
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/subjects/{id}/notes` | Upload notes text (forwarded to Python, which chunks + embeds + inserts) |
| GET | `/api/subjects/{id}/notes` | View all chunks for a subject |
| POST | `/api/subjects/{id}/notes/reembed` | Retry embedding for chunks with a NULL embedding |
| DELETE | `/api/notes/{chunkId}` | Delete a single chunk |

### Chat / Doubts
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/subjects/{id}/ask` | Ask a question, get an AI answer |
| GET | `/api/subjects/{id}/history` | Get past Q&A for a subject |

---

## 3. Python Service — Internal API (Spring Boot-facing only, not exposed to frontend)

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/ingest` | Takes `{subjectId, text}`, chunks the raw notes, inserts each chunk, generates embeddings, saves them to MySQL |
| POST | `/reembed` | Takes `{subjectId}`, finds that subject's chunks with a NULL embedding, embeds and saves them |
| POST | `/search` | Takes `{subjectId, question}`, returns top matching `{chunkId, score}` list |

Spring Boot verifies the caller owns the subject before calling any of these -
Python has no concept of users and trusts the `subjectId` it's given.

### Example: `POST /ingest`
Request:
```json
{ "subjectId": 5, "text": "Polymorphism is a concept in OOP where...\n\nExample: draw() method in Shape, Circle, Square..." }
```
Response:
```json
{ "chunksCreated": 2, "chunksEmbedded": 2 }
```

### Example: `POST /reembed`
Request:
```json
{ "subjectId": 5 }
```
Response:
```json
{ "chunksEmbedded": 2 }
```

### Example: `POST /search`
Request:
```json
{ "subjectId": 5, "question": "What is polymorphism?" }
```
Response:
```json
{
  "results": [
    { "chunkId": 101, "score": 0.87 },
    { "chunkId": 102, "score": 0.74 },
    { "chunkId": 88,  "score": 0.61 }
  ]
}
```

---

## 4. Example End-to-End Request/Response (Frontend View)

**POST `/api/subjects/5/ask`**

Request:
```json
{ "question": "What is polymorphism?" }
```

Response:
```json
{
  "question": "What is polymorphism?",
  "answer": "Polymorphism means one method can behave differently depending on the object calling it. For example, a Shape class's draw() method behaves differently for a Circle and a Square.",
  "usedChunks": [
    "Polymorphism is a concept in OOP where...",
    "Example: draw() method in Shape, Circle, Square..."
  ]
}
```

---

## 5. Folder Structure

### 5.1 Spring Boot (`studybuddy-backend/`)
```
src/main/java/com/studybuddy/
│
├── controller/
│   ├── AuthController.java
│   ├── SubjectController.java
│   ├── NoteController.java
│   └── ChatController.java
│
├── service/
│   ├── AuthService.java
│   ├── SubjectService.java
│   ├── NoteService.java           // thin orchestrator: ownership check + calls Python
│   ├── ChatService.java           // orchestrates search + LLM call
│
├── client/
│   ├── RagServiceClient.java       // calls Python /ingest, /reembed, /search
│   └── LlmApiClient.java           // calls the external LLM API
│
├── repository/
│   ├── UserRepository.java
│   ├── SubjectRepository.java
│   ├── NoteChunkRepository.java
│   └── ChatHistoryRepository.java
│
├── entity/
│   ├── User.java
│   ├── Subject.java
│   ├── NoteChunk.java
│   └── ChatHistory.java
│
├── dto/
│   ├── AskRequest.java
│   ├── AskResponse.java
│   └── ...
│
└── StudyBuddyApplication.java
```

### 5.2 Python RAG Service (`studybuddy-embedding-service/`)
The folder name is historical - the service started as embedding-only and grew to
own chunking and search too.
```
studybuddy-embedding-service/
│
├── main.py              // FastAPI app, defines /ingest, /reembed, and /search routes
├── chunking.py           // splits raw notes into paragraph-sized chunks
├── embedding_model.py   // loads sentence-transformers model once
├── similarity.py        // cosine similarity function using numpy
├── db.py                // reads/writes note_chunks table (SQLAlchemy/pymysql)
├── requirements.txt
└── config.py             // DB connection string, model name, etc.
```

---

## 6. Core Logic Explained Simply

### 6.1 Chunking Notes (Python — `chunking.py`)
Spring Boot no longer chunks anything - it just checks ownership and forwards the raw
text to Python's `/ingest`, which owns the whole pipeline:
```python
# Beginner-style pseudocode
def split_into_chunks(notes):
    paragraphs = re.split(r"\n\s*\n", notes.replace("\r\n", "\n"))
    chunks = [p.strip() for p in paragraphs if p.strip()]
    return [c for c in chunks if len(c) >= 30]  # drop headings / noise
```

### 6.2 Generating Embeddings (Python — `main.py` + `embedding_model.py`)
```python
# Beginner-style pseudocode
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("all-MiniLM-L6-v2")  # small, free, local model

@app.post("/ingest")
def ingest(request: IngestRequest):
    pieces = split_into_chunks(request.text)
    ids = insert_chunks(request.subjectId, pieces)   # INSERT, embedding NULL
    for chunk_id, piece in zip(ids, pieces):
        vector = model.encode(piece).tolist()          # list of ~384 numbers
        save_embedding_to_db(chunk_id, vector)
    return {"chunksCreated": len(ids), "chunksEmbedded": len(ids)}
```

### 6.3 Semantic Search (Python — `similarity.py`)
```python
# Beginner-style pseudocode
import numpy as np

def cosine_similarity(vec_a, vec_b):
    a = np.array(vec_a)
    b = np.array(vec_b)
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))

@app.post("/search")
def search(request: SearchRequest):
    question_vector = model.encode(request.question).tolist()
    all_chunks = get_chunks_with_embeddings(request.subjectId)

    scored = []
    for chunk in all_chunks:
        score = cosine_similarity(question_vector, chunk.embedding)
        scored.append({"chunkId": chunk.id, "score": score})

    scored.sort(key=lambda x: x["score"], reverse=True)
    return {"results": scored[:3]}
```

### 6.4 Calling the LLM for the Final Answer (Spring Boot — `LlmApiClient`)
```java
// Beginner-style pseudocode
String prompt = "Use these notes to answer the question:\n"
                 + chunksText + "\nQuestion: " + question;
String answer = restTemplate.postForObject(llmApiUrl, requestBody, String.class);
return answer;
```

---

## 7. Sequence of a Single "Ask a Doubt" Request

```
Student types question in React
        │
        ▼
Frontend calls POST /api/subjects/{id}/ask (Spring Boot)
        │
        ▼
ChatController → ChatService
        │
        ▼
RagServiceClient calls Python POST /search
        │                          │
        │                          ▼
        │           Python: embed question → compare to
        │           all chunk embeddings for subject → return top 3
        │◀─────────────────────────┘
        ▼
Spring Boot fetches top 3 chunk texts from MySQL
        │
        ▼
LlmApiClient builds prompt, calls external LLM API
        │
        ▼
LLM API returns generated answer
        │
        ▼
ChatController saves question+answer in chat_history
        │
        ▼
Response sent back to React → shown in chat bubble
```

---

## 8. Frontend Pages (React + Tailwind v4)

| Page | Route | Purpose |
|---|---|---|
| Login/Signup | `/login`, `/signup` | Basic auth forms |
| Subjects | `/subjects` | List + create subjects |
| Upload Notes | `/subjects/:id/notes` | Textarea to paste notes |
| Chat | `/subjects/:id/chat` | Ask questions, see chat history |

Simple functional components with `useState`/`useEffect` + `fetch`/`axios` —
no Redux needed at this scale.

---

## 9. What to Say in an Interview (Quick Summary)
"I built a RAG-based doubt solver with a two-service backend. Spring Boot
handles auth, data, and orchestration — MySQL stores users, subjects, note
chunks, and chat history. Python owns the whole RAG pipeline: when notes are
uploaded, Spring Boot checks ownership and forwards the raw text to a FastAPI
service that chunks it, generates sentence embeddings using
`sentence-transformers`, and stores both in MySQL. When a user asks a
question, that same service embeds the question and finds the closest note
chunks using cosine similarity — real semantic search, not keyword matching.
Spring Boot then sends the question plus those chunks to an LLM API to
generate the final grounded answer. I split it this way because chunk size and
embedding behaviour are coupled decisions best kept in one place, and Python
has the best tools for both, while Java/Spring Boot was the right fit for
auth, ownership, and orchestration — not because I wanted to use Python
everywhere."
