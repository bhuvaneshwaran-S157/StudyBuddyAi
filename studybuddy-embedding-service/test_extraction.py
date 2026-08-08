from io import BytesIO

import pytest
from docx import Document
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from extraction import FileExtractionError, extract_text


# pypdf has no public "draw text onto a page" API - that's what reportlab is
# for, and it's not in this project's dependencies. This hand-builds a
# minimal one-page PDF content stream instead, so these tests don't need to
# commit a binary fixture or add a dependency just to create one.
def _make_pdf_bytes(lines: list[str]) -> bytes:
    writer = PdfWriter()
    page = writer.add_blank_page(width=612, height=792)

    font = DictionaryObject()
    font.update({
        NameObject("/Type"): NameObject("/Font"),
        NameObject("/Subtype"): NameObject("/Type1"),
        NameObject("/BaseFont"): NameObject("/Helvetica"),
    })
    font_ref = writer._add_object(font)

    font_dict = DictionaryObject()
    font_dict[NameObject("/F1")] = font_ref
    resources = DictionaryObject()
    resources[NameObject("/Font")] = font_dict
    page[NameObject("/Resources")] = resources

    content_lines = []
    y = 750
    for line in lines:
        escaped = line.replace("\\", r"\\").replace("(", r"\(").replace(")", r"\)")
        content_lines.append(f"BT /F1 12 Tf 50 {y} Td ({escaped}) Tj ET")
        y -= 16

    stream = DecodedStreamObject()
    stream.set_data("\n".join(content_lines).encode("latin-1"))
    stream_ref = writer._add_object(stream)
    page[NameObject("/Contents")] = stream_ref

    buffer = BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


def _make_blank_pdf_bytes() -> bytes:
    # A page with no content stream at all - stands in for a scanned page,
    # which has pixels but no extractable text layer.
    writer = PdfWriter()
    writer.add_blank_page(width=612, height=792)
    buffer = BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


def _make_docx_bytes(paragraphs: list[str]) -> bytes:
    document = Document()
    for paragraph in paragraphs:
        document.add_paragraph(paragraph)
    buffer = BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def test_extracts_text_from_a_two_paragraph_pdf():
    pdf_bytes = _make_pdf_bytes([
        "Polymorphism is a concept in OOP where one",
        "method behaves differently depending on the caller.",
        "Inheritance means a subclass acquires the properties",
        "and methods of its parent class.",
    ])

    text = extract_text("notes.pdf", pdf_bytes)

    assert "Polymorphism is a concept in OOP where one" in text
    assert "Inheritance means a subclass acquires the properties" in text


def test_extracts_text_from_a_two_paragraph_docx():
    docx_bytes = _make_docx_bytes([
        "Polymorphism is a concept in OOP where one method behaves differently.",
        "Inheritance means a subclass acquires the properties of its parent class.",
    ])

    text = extract_text("notes.docx", docx_bytes)

    assert text == (
        "Polymorphism is a concept in OOP where one method behaves differently.\n\n"
        "Inheritance means a subclass acquires the properties of its parent class."
    )


def test_extracts_text_from_a_txt_file():
    text = extract_text("notes.txt", "Plain text notes here.".encode("utf-8"))

    assert text == "Plain text notes here."


def test_empty_file_produces_empty_text():
    assert extract_text("notes.txt", b"") == ""


def test_doc_file_is_rejected_with_a_specific_message():
    with pytest.raises(FileExtractionError, match="save as .docx"):
        extract_text("notes.doc", b"whatever binary content")


def test_unsupported_extension_is_rejected():
    with pytest.raises(FileExtractionError, match="Unsupported file type"):
        extract_text("notes.pptx", b"whatever binary content")


def test_jpg_renamed_to_pdf_is_rejected_cleanly_not_with_a_500():
    fake_pdf = b"\xff\xd8\xff\xe0 this is actually jpeg bytes, not a pdf"

    with pytest.raises(FileExtractionError, match="corrupted or password-protected"):
        extract_text("photo.pdf", fake_pdf)


def test_scanned_pdf_with_no_text_layer_is_rejected():
    blank_pdf = _make_blank_pdf_bytes()

    with pytest.raises(FileExtractionError, match="scanned images"):
        extract_text("scanned.pdf", blank_pdf)
