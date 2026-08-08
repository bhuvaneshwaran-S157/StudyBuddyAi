from chunking import split_into_chunks


def test_splits_normal_paragraphs_on_blank_lines():
    notes = (
        "Polymorphism is a concept in OOP where one method behaves differently.\n\n"
        "Inheritance means a subclass acquires the properties of its parent class."
    )

    chunks = split_into_chunks(notes)

    assert len(chunks) == 2
    assert chunks[0] == "Polymorphism is a concept in OOP where one method behaves differently."
    assert chunks[1] == "Inheritance means a subclass acquires the properties of its parent class."


def test_handles_windows_line_endings():
    notes = (
        "Polymorphism is a concept in OOP where one method behaves differently.\r\n\r\n"
        "Inheritance means a subclass acquires the properties of its parent class."
    )

    chunks = split_into_chunks(notes)

    assert len(chunks) == 2
    assert "\r" not in chunks[1]


def test_collapses_repeated_blank_lines_into_one_separator():
    notes = (
        "Polymorphism is a concept in OOP where one method behaves differently.\n\n\n\n\n"
        "Inheritance means a subclass acquires the properties of its parent class."
    )

    chunks = split_into_chunks(notes)

    assert len(chunks) == 2


def test_drops_heading_only_lines():
    notes = (
        "Chapter 2\n\n"
        "Polymorphism is a concept in OOP where one method behaves differently depending on the caller."
    )

    chunks = split_into_chunks(notes)

    assert len(chunks) == 1
    assert chunks[0].startswith("Polymorphism")


def test_splits_one_giant_paragraph_into_sentence_packed_pieces():
    sentence = "This is a test sentence about a topic that keeps repeating for the test. "
    notes = (sentence * 60).strip()
    assert len(notes) > 2000

    chunks = split_into_chunks(notes)

    assert len(chunks) > 1
    for chunk in chunks:
        assert len(chunk) <= 1000
        assert len(chunk) >= 30


def test_hard_splits_a_single_sentence_longer_than_the_cap():
    notes = "a" * 2500

    chunks = split_into_chunks(notes)

    assert len(chunks) == 3
    assert len(chunks[0]) == 1000
    assert len(chunks[1]) == 1000
    assert len(chunks[2]) == 500


def test_all_whitespace_input_produces_no_chunks():
    assert split_into_chunks("   \n\t  \n  \n\n   ") == []


def test_none_input_produces_no_chunks():
    assert split_into_chunks(None) == []
