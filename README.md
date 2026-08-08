# StudyBuddy AI

StudyBuddy AI is a RAG-based doubt solver: a student uploads their own notes for a
subject, then asks questions, and the app retrieves the most semantically similar
note chunks and sends them to an LLM so answers are grounded in their own notes.

Notes can be pasted as plain text, or uploaded as a PDF, Word (.docx), or .txt file
(up to 10 MB) - the file is parsed in memory, its text is pulled out for you to review,
and nothing is saved until you click Upload. Scanned/image-only PDFs are detected and
rejected with a clear message rather than silently ingesting a useless chunk - StudyBuddy
has no OCR, so a scan has no extractable text for it to find.

Spring Boot owns authentication, users, subjects, chat history, and the LLM call - it's
the only service React talks to. The Python service (`studybuddy-embedding-service/`)
owns the whole RAG pipeline: document text extraction, chunking notes, generating
embeddings, and similarity search.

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

**"This PDF appears to be scanned images rather than text."**
The PDF has pages but no extractable text layer - it's a set of photographed/scanned
pages, not real text, so there's nothing for pypdf to pull out. StudyBuddy doesn't do
OCR (out of scope on purpose - it's a large dependency and a separate problem). Open
the PDF and copy the text out by hand, or paste it into the textarea directly.

**A PDF uploads but the text looks like one giant blob, or one line per sentence.**
PDF text extraction has no concept of paragraphs - it only knows visual lines, so a
paragraph that wraps across three printed lines comes out as three separate lines with
no marker saying they belong together. StudyBuddy's cleanup step re-joins wrapped lines
back into paragraphs using a simple heuristic (a line that doesn't end in `. ? ! :` and
is followed by a lowercase letter probably continues the same sentence), which is right
most of the time but not infallible on unusual formatting. If it guesses wrong, add
blank lines between paragraphs by hand in the textarea before clicking Upload - the
`estimatedChunks` count shown after extraction is a quick way to tell: a 3-paragraph
document reporting only 1 chunk means the reflow missed something.
