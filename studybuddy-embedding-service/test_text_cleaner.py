from text_cleaner import clean


def test_rejoins_a_wrapped_paragraph_into_one_line():
    raw = (
        "Polymorphism is a concept in OOP where one\n"
        "method can behave differently depending on\n"
        "the object that calls it."
    )

    assert clean(raw) == (
        "Polymorphism is a concept in OOP where one method can behave "
        "differently depending on the object that calls it."
    )


def test_real_paragraph_breaks_survive():
    raw = "First paragraph ends here.\n\nSecond paragraph starts here."

    assert clean(raw) == "First paragraph ends here.\n\nSecond paragraph starts here."


def test_repairs_a_word_hyphenated_across_a_line_break():
    raw = "This is poly-\nmorphism explained simply."

    assert clean(raw) == "This is polymorphism explained simply."


def test_handles_windows_and_old_mac_line_endings():
    raw = "First line here.\r\nSecond line here.\r\rThird paragraph starts here."

    cleaned = clean(raw)

    assert "\r" not in cleaned
    assert "Third paragraph starts here." in cleaned


def test_drops_lines_that_are_only_a_page_number():
    raw = "Notes about OOP concepts.\n\n12\n\nInheritance is explained next."

    assert clean(raw) == "Notes about OOP concepts.\n\nInheritance is explained next."


def test_collapses_repeated_blank_lines_into_one_separator():
    raw = "First paragraph.\n\n\n\n\nSecond paragraph."

    assert clean(raw) == "First paragraph.\n\nSecond paragraph."


def test_collapses_runs_of_spaces_and_tabs_and_trims_each_line():
    raw = "Word1    word2\t\tword3   \n\n   Second   paragraph.   "

    assert clean(raw) == "Word1 word2 word3\n\nSecond paragraph."


def test_empty_input_produces_empty_string():
    assert clean("") == ""
    assert clean(None) == ""
