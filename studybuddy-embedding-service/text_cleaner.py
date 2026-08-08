import re

# pypdf (and PDF text extraction in general) emits a newline at the end of
# every visual line, not every paragraph - a single paragraph that wraps
# across three printed lines comes out as three separate lines. chunking.py
# splits on blank lines to find paragraphs, so feeding it raw PDF text either
# produces one giant chunk (if the whole page has no blank lines) or a pile
# of one-line fragments. clean() repairs that before the text ever reaches
# chunking.py.

_SENTENCE_END_CHARS = (".", "?", "!", ":")
_PAGE_NUMBER_LINE = re.compile(r"^\d+$")
_MULTI_BLANK_LINE = re.compile(r"\n\s*\n+")
_SPACES_AND_TABS = re.compile(r"[ \t]+")


def clean(raw_text: str) -> str:
    if not raw_text:
        return ""

    normalized = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    lines = normalized.split("\n")
    merged_lines = _rejoin_wrapped_lines(lines)

    kept_lines = []
    for line in merged_lines:
        line = _SPACES_AND_TABS.sub(" ", line).strip()
        if _PAGE_NUMBER_LINE.match(line):
            continue
        kept_lines.append(line)

    text = "\n".join(kept_lines)
    # A run of two or more newlines (blank lines) is a real paragraph break -
    # normalize it to exactly one blank line so chunking.py's "\n\s*\n" split
    # finds every paragraph reliably, no matter how many blank lines the
    # source document happened to have.
    text = _MULTI_BLANK_LINE.sub("\n\n", text)

    return text.strip()


# Walks the lines once, merging each line backward into the previous one
# whenever they look like the same wrapped sentence rather than two separate
# lines. Blank lines are never merged into or out of - they're what marks a
# real paragraph break.
def _rejoin_wrapped_lines(lines: list[str]) -> list[str]:
    merged = []
    for line in lines:
        if merged and _should_join(merged[-1], line):
            merged[-1] = _join(merged[-1], line)
        else:
            merged.append(line)
    return merged


def _should_join(previous_line: str, line: str) -> bool:
    previous_stripped = previous_line.rstrip()
    stripped = line.strip()
    if not previous_stripped or not stripped:
        return False

    if previous_stripped[-1] in _SENTENCE_END_CHARS:
        # The previous line ends a sentence - that's either the end of a
        # paragraph or a line that just happens to wrap at a sentence
        # boundary. Either way, leaving it alone is the safer call.
        return False

    return stripped[0].islower()


def _join(previous_line: str, line: str) -> str:
    previous_stripped = previous_line.rstrip()
    stripped = line.strip()

    if previous_stripped.endswith("-"):
        # A word hyphenated across the line break, e.g. "poly-" / "morphism" -
        # drop the hyphen and glue the pieces back into one word.
        return previous_stripped[:-1] + stripped

    return previous_stripped + " " + stripped
