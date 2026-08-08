# PRD 3 — Subject Doubt Solver (RAG-based Chatbot)

## 1. Project Name
**StudyBuddy AI** — An AI chatbot that answers your doubts using YOUR OWN notes.

---

## 2. Problem Statement
When students study a subject (like "Java Basics" or "DBMS"), they read notes/PDFs but
still get stuck on doubts. Googling gives generic answers that don't match what their
teacher actually taught. This project lets a student upload their own notes once, and
then ask questions — the AI answers **using only those notes**, so the answer always
matches what was actually taught.

---

## 3. Goal
Build a real, working RAG (Retrieval Augmented Generation) app where:
1. An admin/student uploads text notes for a subject.
2. The app breaks the notes into small chunks and converts each chunk into a
   **vector embedding** (a list of numbers that represents the meaning of the text).
3. When the student asks a question, the app converts the question into an
   embedding too, finds the chunks whose embeddings are *closest in meaning*
   (not just matching words), and sends those chunks + the question to an LLM
   to generate the final answer.

This is real semantic search — it can match "What does OOP inheritance mean?"
to a note chunk that says "A subclass acquires properties of its parent" even
though barely any words overlap. That's the actual point of RAG, and it's what
makes this project resume-worthy instead of a toy.

---

## 4. Why This Project (Resume Value)
- Uses a real, industry-standard technique (embeddings + vector similarity),
  not a keyword-matching shortcut.
- Combines two backend languages the way real companies often do: Java for the
  main application, Python for the ML/embedding piece — a genuinely common
  pattern, not an artificial addition.
- Full-stack: Spring Boot + MySQL + React + a small Python service.
- Easy to explain in an interview because each piece has one clear job.

---

## 5. Target User
A student preparing for exams who wants quick, syllabus-accurate answers.

---

## 6. Core Features (In Scope)

| # | Feature | Description |
|---|---------|-------------|
| 1 | Subject creation | User creates a "Subject" (e.g., "Java Basics") |
| 2 | Upload notes | User pastes plain text notes, or uploads a PDF/Word/.txt file, for that subject |
| 3 | Auto-chunking | Python service splits notes into small paragraphs |
| 4 | Embedding generation | Python service converts each chunk into a vector (embedding) |
| 5 | Ask a doubt | User types a question for a chosen subject |
| 6 | Semantic retrieval | Python service finds the chunks closest in *meaning* to the question |
| 7 | AI answer | Spring Boot sends question + relevant chunks to an LLM API, gets a clear answer |
| 8 | Chat history | Store and show past questions & answers per subject |
| 9 | Simple auth | Basic login/signup so each user has their own subjects & notes |

---

## 7. Why Python Is Needed Here (and only here)
Java doesn't have mature, easy-to-use libraries for generating text embeddings
locally, or as simple ones for reading PDF/Word text as Python's `pypdf` and
`python-docx`. Python's `sentence-transformers` library gives us a free, offline
embedding model in a few lines of code. So:

- **Spring Boot** — does everything else (auth, database, subjects, notes,
  chat history, calling the LLM API for the final answer, ownership checks).
  This is the "main" application.
- **Python (FastAPI) microservice** — owns the whole RAG pipeline: extracting
  text from uploaded PDF/Word/text files, chunking notes into paragraphs,
  generating embeddings, and comparing embeddings to find the closest
  matches. It's a small, focused helper service, not a second full backend.

This mirrors how real companies split work: business logic in one language,
ML-specific work in Python, talking to each other over a simple REST API.

---

## 8. Out of Scope (To Keep It Beginner-Friendly, Not Toy-Like)
- No OCR / scanned-document support — a PDF with no text layer (a scan) is detected
  and rejected with a clear message instead. PDF and Word (.docx) upload of real,
  text-based documents is supported.
- No Docker (run MySQL + Spring Boot + Python service directly, locally).
- No dedicated vector database (Pinecone/Weaviate) — embeddings are stored in
  MySQL as JSON, and similarity is computed in the Python service using
  `numpy`. This keeps infra simple while still being a real embedding-based
  search (just not indexed at massive scale — which is fine for a student project).
- No real-time streaming answers (answer appears after it's fully generated).

---

## 9. User Stories

1. **As a student**, I want to create a subject, so I can organize my notes.
2. **As a student**, I want to paste my notes, so the AI learns my syllabus.
3. **As a student**, I want to ask a question, so I get an answer based on my notes.
4. **As a student**, I want the search to understand meaning, not just keywords,
   so I get good answers even if I phrase things differently from my notes.
5. **As a student**, I want to see my past questions, so I can revise later.
6. **As a student**, I want to log in, so my subjects/notes stay private to me.

---

## 10. Non-Functional Requirements

| Requirement | Detail |
|---|---|
| Simplicity | Every class/function/endpoint should be small and single-purpose |
| Performance | Answer should return within 5–10 seconds |
| Beginner-readability | No advanced design patterns; plain, commented code |
| Cost | Local embedding model (free) + a low-cost/free-tier LLM API for final answers |

---

## 11. Success Criteria
- User can create a subject, add notes, ask a question, and get a relevant,
  meaning-based answer (not just keyword-matched).
- Code is simple enough that the student (you) can explain every file and why
  Python is used exactly where it is.
- No Docker, no vector database, no unnecessary services — just what's needed.

---

## 12. Tech Stack Summary

| Layer | Technology |
|---|---|
| Frontend | React + Tailwind CSS v4 |
| Main Backend | Spring Boot (Java) — auth, CRUD, chat orchestration, LLM calls |
| ML Microservice | Python (FastAPI) — document text extraction (pypdf, python-docx), chunking, embeddings, vector similarity search |
| Database | MySQL (shared by both services) |
| AI (answer generation) | External LLM API, called from Spring Boot |
| AI (embeddings) | Local model via `sentence-transformers`, called from Python service |
