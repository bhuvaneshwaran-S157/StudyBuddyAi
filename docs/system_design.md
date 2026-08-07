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
| POST | `/api/subjects/{id}/notes` | Upload notes text (chunks + triggers embedding) |
| GET | `/api/subjects/{id}/notes` | View all chunks for a subject |

### Chat / Doubts
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/subjects/{id}/ask` | Ask a question, get an AI answer |
| GET | `/api/subjects/{id}/history` | Get past Q&A for a subject |

---

## 3. Python Service — Internal API (Spring Boot-facing only, not exposed to frontend)

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/embed` | Takes a list of `{chunkId, text}`, generates embeddings, saves them to MySQL |
| POST | `/search` | Takes `{subjectId, question}`, returns top matching `{chunkId, score}` list |

### Example: `POST /embed`
Request:
```json
{
  "chunks": [
    { "id": 101, "text": "Polymorphism is a concept in OOP where..." },
    { "id": 102, "text": "Example: draw() method in Shape, Circle, Square..." }
  ]
}
```
Response:
```json
{ "status": "success", "embedded": 2 }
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
│   ├── NoteChunkingService.java   // splits notes into chunks
│   ├── ChatService.java           // orchestrates search + LLM call
│
├── client/
│   ├── EmbeddingServiceClient.java // calls Python /embed and /search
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

### 5.2 Python ML Service (`studybuddy-embedding-service/`)
```
studybuddy-embedding-service/
│
├── main.py              // FastAPI app, defines /embed and /search routes
├── embedding_model.py   // loads sentence-transformers model once
├── similarity.py        // cosine similarity function using numpy
├── db.py                // reads/writes note_chunks table (SQLAlchemy/pymysql)
├── requirements.txt
└── config.py             // DB connection string, model name, etc.
```

---

## 6. Core Logic Explained Simply

### 6.1 Chunking Notes (Spring Boot — `NoteChunkingService`)
```java
// Beginner-style pseudocode
String[] paragraphs = fullNotes.split("\n\n");
for (String paragraph : paragraphs) {
    if (!paragraph.isBlank()) {
        saveChunk(subjectId, paragraph.trim()); // embedding column left empty
    }
}
// After saving, call Python service to embed the new chunks
embeddingServiceClient.embedChunks(newChunkIds, newChunkTexts);
```

### 6.2 Generating Embeddings (Python — `main.py` + `embedding_model.py`)
```python
# Beginner-style pseudocode
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("all-MiniLM-L6-v2")  # small, free, local model

@app.post("/embed")
def embed_chunks(request: EmbedRequest):
    for chunk in request.chunks:
        vector = model.encode(chunk.text).tolist()  # list of ~384 numbers
        save_embedding_to_db(chunk.id, vector)
    return {"status": "success", "embedded": len(request.chunks)}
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
EmbeddingServiceClient calls Python POST /search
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
chunks, and chat history. When notes are uploaded, I call a small Python
FastAPI service that generates sentence embeddings using
`sentence-transformers` and stores them back in MySQL. When a user asks a
question, that same service embeds the question and finds the closest note
chunks using cosine similarity — real semantic search, not keyword matching.
Spring Boot then sends the question plus those chunks to an LLM API to
generate the final grounded answer. I split it this way because Python has
the best tools for embeddings, while Java/Spring Boot was the right fit for
the rest of the app — not because I wanted to use Python everywhere."
