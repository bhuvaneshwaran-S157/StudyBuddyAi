import re

MIN_CHUNK_LENGTH = 30
MAX_CHUNK_LENGTH = 1000

_PARAGRAPH_SPLIT = re.compile(r"\n\s*\n")
_SENTENCE_SPLIT = re.compile(r"(?<=[.!?])\s+")


def split_into_chunks(notes: str) -> list[str]:
    if notes is None:
        return []

    normalized = notes.replace("\r\n", "\n")
    paragraphs = _PARAGRAPH_SPLIT.split(normalized)

    chunks = []
    for paragraph in paragraphs:
        trimmed = paragraph.strip()
        if not trimmed:
            continue

        if len(trimmed) > MAX_CHUNK_LENGTH:
            chunks.extend(_split_long_paragraph(trimmed))
        else:
            chunks.append(trimmed)

    # Applied last, uniformly, to both whole paragraphs and split pieces:
    # a short heading like "Chapter 2" (or a small leftover piece from
    # splitting a long paragraph) embeds to noise and pollutes search
    # results, so anything too short to carry meaning is dropped.
    return [chunk for chunk in chunks if len(chunk) >= MIN_CHUNK_LENGTH]


# A chunk over ~1000 chars produces a vague, averaged-out embedding that
# ends up "close" to almost every question and helps rank nothing well -
# so long paragraphs are repacked into smaller pieces along sentence
# boundaries instead of being embedded as one giant blob.
def _split_long_paragraph(paragraph: str) -> list[str]:
    sentences = _SENTENCE_SPLIT.split(paragraph)

    pieces = []
    current = ""

    for sentence in sentences:
        if len(sentence) > MAX_CHUNK_LENGTH:
            # A single sentence longer than the cap (or a paragraph with
            # no sentence punctuation at all) can't be packed - hard-split it.
            if current:
                pieces.append(current.strip())
                current = ""
            pieces.extend(_hard_split(sentence))
            continue

        if current and len(current) + 1 + len(sentence) > MAX_CHUNK_LENGTH:
            pieces.append(current.strip())
            current = ""

        if current:
            current += " "
        current += sentence

    if current:
        pieces.append(current.strip())

    return pieces


def _hard_split(text: str) -> list[str]:
    pieces = []
    start = 0
    while start < len(text):
        end = min(start + MAX_CHUNK_LENGTH, len(text))
        pieces.append(text[start:end].strip())
        start = end
    return pieces
