import logging
from io import BytesIO

from docx import Document
from pypdf import PdfReader

logger = logging.getLogger(__name__)

# Below this many characters, a PDF that does have pages is almost certainly
# a scan (photographed pages held as images, not a text layer) rather than a
# real text extraction failure - see the check in _extract_pdf.
MIN_TEXT_CHARS_FOR_A_REAL_PDF = 100


class FileExtractionError(Exception):
    pass


def extract_text(filename: str, file_bytes: bytes) -> str:
    extension = _extension(filename)

    if extension == ".doc":
        raise FileExtractionError(
            "Old .doc files aren't supported. Please open it in Word and save as .docx."
        )

    if extension not in (".pdf", ".docx", ".txt"):
        raise FileExtractionError(
            "Unsupported file type. StudyBuddy supports .pdf, .docx, and .txt files."
        )

    try:
        if extension == ".pdf":
            return _extract_pdf(file_bytes)
        elif extension == ".docx":
            return _extract_docx(file_bytes)
        else:
            return _extract_txt(file_bytes)
    except FileExtractionError:
        raise
    except Exception as e:
        # pypdf and python-docx raise all sorts of library-specific errors
        # for a corrupted or password-protected file - none of that is
        # useful to a student, and none of it should ever become a 500.
        logger.error("Failed to extract text from '%s': %s", filename, e)
        raise FileExtractionError(
            "Could not read this file. It may be corrupted or password-protected."
        ) from e


def _extension(filename: str) -> str:
    if not filename or "." not in filename:
        return ""
    dot_index = filename.rfind(".")
    return filename[dot_index:].lower()


def _extract_pdf(file_bytes: bytes) -> str:
    reader = PdfReader(BytesIO(file_bytes))

    page_texts = []
    for page in reader.pages:
        page_texts.append(page.extract_text() or "")
    raw_text = "\n\n".join(page_texts)

    # A scanned PDF (photographed pages) has pages but no text layer, so
    # pypdf extracts almost nothing from it even though the file looks fine.
    # Left unchecked, that near-empty text would silently save and embed as
    # a single useless chunk with no error anywhere.
    if len(reader.pages) > 0 and len(raw_text.strip()) < MIN_TEXT_CHARS_FOR_A_REAL_PDF:
        raise FileExtractionError(
            "This PDF appears to be scanned images rather than text. StudyBuddy can't "
            "read scanned documents yet - try copying the text manually."
        )

    return raw_text


def _extract_docx(file_bytes: bytes) -> str:
    # python-docx paragraphs are real paragraph objects, not visual lines, so
    # joining them with a blank line gives clean paragraph breaks for free -
    # none of text_cleaner's line-reflow logic is needed here, only for PDFs.
    document = Document(BytesIO(file_bytes))

    paragraph_texts = []
    for paragraph in document.paragraphs:
        paragraph_texts.append(paragraph.text)
    return "\n\n".join(paragraph_texts)


def _extract_txt(file_bytes: bytes) -> str:
    try:
        return file_bytes.decode("utf-8")
    except UnicodeDecodeError:
        return file_bytes.decode("latin-1")
