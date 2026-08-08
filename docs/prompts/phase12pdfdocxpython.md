# Phase 12 — PDF and Word (.docx) Upload in the Python Service

## Context

I'm building **StudyBuddy AI**, a RAG-based doubt solver. Read `CLAUDE.md` at the repo root first
and follow it strictly.

**Current state (Phases 0–11):**
- Spring Boot on `:8080` — auth, subjects, chat history, Gemini calls, ownership checks, orchestration.
  React talks only to this.
- Python FastAPI on `:8000` — **owns the RAG pipeline**: `POST /ingest` (chunk → embed → insert),
  `POST /reembed`, `POST /search`, `GET /health`. It owns INSERT/UPDATE on `note_chunks`.
- Java calls Python through `RagServiceClient`.
- React + Tailwind v4 on `:5173`, MySQL shared.

**Notes can currently only be pasted as plain text.** This phase adds **PDF and Word (.docx) upload.**

Extraction goes in the **Python service** — it already owns the ingestion pipeline, and `pypdf` /
`python-docx` are simpler to read than the Java equivalents. Spring Boot handles auth, ownership,
and size limits, then forwards the file. It never parses a document itself.

### `CLAUDE.md` will block this — fix it first

`CLAUDE.md` lists "PDF parsing (v1 is plain text only)" under **out of scope**, and instructs you to
push back rather than build things on that list. That was a v1 decision and I'm lifting it now.
Edit the file: remove PDF/docx from out-of-scope, add `pypdf` and `python-docx` to the stack table,
and extend the Python service's job description to include document text extraction.

## Code quality — read before writing anything

I have to explain every line of this out loud in an interview. That outranks elegance and brevity.

- Plain, obvious Python. Readable loops over clever comprehensions.
- Small functions, one job each. Over ~25 lines, split it.
- **No design patterns.** No `Extractor` base class with `PdfExtractor`/`DocxExtractor` subclasses and
  a registry to choose between them. That's the "proper OOP" answer and it's the wrong one here — a
  module with three functions and an `if`/`elif` on the file extension is shorter, clearer, and
  defensible. If you feel the pull toward making it "extensible," resist it.
- Comment the **why** — especially the line-reflow logic in section 3, which is genuinely non-obvious.
- Frontend: plain `useState`, no new libraries.

If an instruction below seems to need more machinery than this, do the simple thing and tell me.

## Task

### 1. Python dependencies

Add to `requirements.txt`: `pypdf`, `python-docx`, `python-multipart`.

`python-multipart` is not optional — FastAPI raises *"Form data requires python-multipart to be
installed"* the moment you declare an `UploadFile` parameter without it. Install it now rather than
debugging that error later.

### 2. Python — `extraction.py` (new)

One module, three small functions plus a dispatcher:

```python
def extract_text(filename: str, file_bytes: bytes) -> str   # if/elif on the extension
def _extract_pdf(file_bytes: bytes) -> str                   # pypdf.PdfReader over a BytesIO
def _extract_docx(file_bytes: bytes) -> str                  # docx.Document, join paragraph texts
def _extract_txt(file_bytes: bytes) -> str                   # decode UTF-8, fall back to latin-1
```

Rules:
- Accept `.pdf`, `.docx`, `.txt` only. Anything else → clear error naming what *is* supported.
- Reject `.doc` (old binary Word) with a specific message: *"Old .doc files aren't supported. Please
  open it in Word and save as .docx."* Supporting it needs another library for a format almost nobody
  sends now.
- Wrap any parser exception in a `FileExtractionError` carrying *"Could not read this file. It may be
  corrupted or password-protected."* Log the real cause. A malformed PDF must never produce a 500.
- **Scanned-PDF detection:** a PDF of photographed pages holds images, not text, so extraction returns
  almost nothing. After extracting from a PDF, if the text is under ~100 characters while the document
  has one or more pages, raise with: *"This PDF appears to be scanned images rather than text.
  StudyBuddy can't read scanned documents yet — try copying the text manually."* Comment why the check
  exists. **Do not add OCR / Tesseract** — large dependency, separate problem, stays a stretch goal.

For `.docx`, `python-docx` gives you real paragraph objects — join them with `\n\n` and you get clean
paragraph breaks for free. That means section 3's reflow work is really only needed for PDFs; say so
in a comment.

### 3. Python — `text_cleaner.py` (new). This is the important part of this phase.

**Read this carefully; it's the part most likely to be done badly and the failure is silent.**

`pypdf` emits a newline at the end of every *visual* line, not every paragraph. A PDF paragraph
extracts looking like this:

```
Polymorphism is a concept in OOP where one
method can behave differently depending on
the object that calls it.
```

`chunking.py` splits on **blank lines** to find paragraphs. Feed it the text above and it produces
either one enormous chunk or a pile of fragments. And because the pipeline still "succeeds" — chunks
save, embeddings generate, no error anywhere — retrieval quality quietly collapses with nothing to
point at. This is the biggest risk in the phase.

Write `def clean(raw_text: str) -> str` that:
1. Normalizes `\r\n` and `\r` to `\n`
2. **Rejoins wrapped lines:** loop over the lines; if a line doesn't end in `.` `?` `!` or `:` and the
   next line starts with a lowercase letter, join them with a single space. That's the whole
   heuristic — simple, readable, right most of the time.
3. Repairs words hyphenated across a break (`poly-\nmorphism` → `polymorphism`)
4. Treats two or more consecutive newlines as a real paragraph break, normalized to exactly `\n\n`
5. Collapses runs of spaces and tabs, trims each line, drops lines that are only a page number

**Test this module hard.** It's pure string logic — no FastAPI, no DB, no fixtures — so the tests are
cheap and they are the proof the feature works. Cover: a wrapped paragraph rejoining, real paragraph
breaks surviving, hyphen repair, `\r\n` input, page numbers dropped, empty input.

### 4. Python — `POST /extract` in `main.py`

Takes a `multipart/form-data` upload under the part name `file`. Returns:

```json
{ "fileName": "notes.pdf", "characterCount": 4812, "estimatedChunks": 14, "text": "..." }
```

- **Stateless — it touches no database table at all.** Extract, clean, count, return. This is worth a
  comment: the endpoint gains Python a job without gaining it any new table ownership, so the database
  rules in `CLAUDE.md` are untouched.
- `estimatedChunks` = `len(split_into_chunks(cleaned_text))`, reusing `chunking.py`. It's a live
  signal of whether extraction worked — 1 chunk from a 20-page PDF means the reflow failed, and I'll
  see it immediately instead of three phases later.
- Defensive size check even though Java checks first.
- Map `FileExtractionError` to a 400 with its message.

### 5. Java — forward the file, don't parse it

Add to `RagServiceClient`:

```java
ExtractResult extractText(MultipartFile file)   // POST multipart to Python /extract
```

**The multipart-forwarding gotcha:** to forward an upload from Spring to FastAPI you build a
`MultiValueMap` with a `ByteArrayResource` — and you must override `getFilename()` on that resource
to return the original filename. If you don't, the outgoing request has no filename, FastAPI can't
bind the `UploadFile`, and you get a confusing 422 that looks like a Python bug. Handle it and comment
why.

Add to `NoteController`:

| Method | Path | Consumes | Returns |
|---|---|---|---|
| POST | `/api/subjects/{id}/notes/extract` | `multipart/form-data`, part `file` | the `ExtractResult` |

It does: `subjectService.getOwnedSubjectOrThrow(id)` → validate → forward → return. Nothing is saved.

Java-side validation **before** forwarding — fail fast rather than shipping 10 MB across the wire for
a file that's going to be rejected:
- empty file → 400 "The file is empty."
- over 10 MB → 400 "File is too large. Maximum size is 10 MB."
- extension not `.pdf`/`.docx`/`.txt` → 400 listing what's supported

In `application.properties`:
```
spring.servlet.multipart.max-file-size=10MB
spring.servlet.multipart.max-request-size=10MB
notes.upload.max-file-size-mb=10
```

Map `MaxUploadSizeExceededException` in `GlobalExceptionHandler` → 400 with the size message. Keep the
existing `{"error": "message"}` shape.

### 6. Frontend — `NotesPage`

The paste textarea stays exactly as it is. Add a file input **above** it.

The flow is deliberately extract-then-review rather than one-shot upload: the file's text lands in the
existing textarea, I check and fix it, then click the Upload button that's already there — which calls
the existing `POST /api/subjects/{id}/notes`. PDF extraction is messy enough that reviewing before it
becomes permanent chunks is worth one extra click, and it means the ingest path needs **zero** changes.

- Dashed-border zone with a "Choose file" button, accepting `.pdf`, `.docx`, `.txt`. Plain file input
  is fine; only add drag-and-drop if it stays simple.
- Helper text: *"Upload a PDF, Word document, or text file — we'll pull the text out so you can check
  it before saving."*
- On selection: show name and size, disable the input, show "Reading your file…" with a spinner, POST
  as `FormData`. **60-second timeout** — a large PDF takes a while.
- On success: put the text in the textarea, show a green note above it — *"Extracted 4,812 characters
  from notes.pdf — about 14 chunks. Check the text below, then click Upload."* Scroll it into view.
- On failure: red `ErrorAlert` with the backend's message as-is. Those messages are already written to
  be human-readable; don't wrap them in generic text.
- **Warn when `estimatedChunks <= 1` but `characterCount > 2000`** — that combination means paragraph
  breaks were lost, and the fix is for me to add blank lines by hand before saving. Say that.

Add `extractFromFile(subjectId, file)` to `src/api/notes.js`. The shared axios client sets a JSON
content type by default — for `FormData` you must let the browser set the multipart boundary itself,
so don't override that header. Check it; it's a classic silent failure.

### 7. Tests

- `test_text_cleaner.py` — the cases in section 3. Highest-value test file here.
- `test_extraction.py` — generate small PDF and docx fixtures **in the test setup** using `pypdf` and
  `python-docx` rather than committing binaries, so I can see how they were made. Cover: two-paragraph
  PDF, two-paragraph docx, txt, empty file, `.doc` rejected, a `.jpg` renamed to `.pdf` rejected
  cleanly with no 500.
- Java integration test on `/notes/extract` with `RagServiceClient` mocked: happy path, another user's
  subject → 403, oversized file → 400.

### 8. Docs

Root `README.md` — add PDF/docx to features, the 10 MB cap, and why scanned PDFs aren't supported.
`docs/prd3.md` — "No PDF parsing" moves from out-of-scope to in-scope.
`DEMO.md` — add a PDF upload step; it demos better than pasting text.

## Constraints

- Spring Boot must **never** parse a document. No PDFBox, no POI, no Tika in the Java project.
- No OCR, no Tesseract, no scanned-PDF support. Detect and reject clearly.
- Three formats only: `.pdf`, `.docx`, `.txt`. No `.doc`, `.pptx`, `.odt`, images, or archives.
- No cloud or disk storage. The file is parsed in memory and discarded; only extracted text is saved.
  Never write an uploaded file to disk.
- No background jobs or async processing. Synchronous is fine at 10 MB.
- Don't change `chunking.py`, `/ingest`, or `/search`. If you think you must, stop and tell me why.
- No new frontend dependencies.

## Verify before moving on

All three services running. Make a real test PDF (2–3 paragraphs on Java OOP) and a `.docx` with the
same content.

- [ ] Upload the PDF → text appears in the textarea with **paragraph breaks intact** — not one blob,
      not one line per visual line. This is the whole phase; check it properly.
- [ ] `estimatedChunks` roughly matches the paragraph count in the source document
- [ ] Click Upload → chunks save and embed exactly as pasted text always did
- [ ] Ask a question about content that came from the PDF → the right chunk is retrieved and the
      answer is correct. **End-to-end proof extraction is good enough for retrieval.**
- [ ] Upload the `.docx` → same result. Paragraph breaks should be cleaner than the PDF's.
- [ ] Upload the `.txt` → same result
- [ ] Upload a scanned/image-only PDF → clear "appears to be scanned" message, nothing saved
- [ ] Upload a `.doc` → the "save as .docx" message
- [ ] Upload a `.jpg` renamed to `.pdf` → clean 400, no 500, no stack trace
- [ ] Upload over 10 MB → clear size message, rejected by Java without reaching Python
- [ ] Upload to another user's subject → 403
- [ ] Paste-text upload still works unchanged
- [ ] Stop Python → try to extract → clear 502, textarea content preserved
- [ ] `pytest` passes, `./mvnw clean test` passes, `npm run build` passes
- [ ] `grep -ri "pdfbox\|poi" studybuddy-backend/` returns nothing

## Commit

`feat: PDF and Word upload with text extraction in the Python RAG service`
