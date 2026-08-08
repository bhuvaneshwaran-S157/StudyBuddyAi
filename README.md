# StudyBuddy AI

StudyBuddy AI is a RAG-based doubt solver: a student uploads their own notes for a
subject, then asks questions, and the app retrieves the most semantically similar
note chunks and sends them to an LLM so answers are grounded in their own notes.

Spring Boot owns authentication, users, subjects, chat history, and the LLM call - it's
the only service React talks to. The Python service (`studybuddy-embedding-service/`)
owns the whole RAG pipeline: chunking notes, generating embeddings, and similarity
search.

See [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md) for the phase-by-phase build plan.

## Troubleshooting

**"The notes service is unavailable. Your notes were not saved" on upload.**
The Python service (`studybuddy-embedding-service/`) owns chunking, embedding, and
inserting note rows in one step - if it's down or unreachable, the upload fails and
*nothing* is saved. This is a deliberate trade-off from Phase 11: the old behaviour
saved chunks with a NULL embedding and let you retry embedding later, but that's no
longer possible once Python owns the insert itself. The upside is a clear, immediate
failure instead of a silently half-finished upload. Start the Python service and
try the upload again - your pasted text is preserved in the textarea, so nothing
is lost while you do.
