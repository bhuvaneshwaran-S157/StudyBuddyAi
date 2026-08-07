package com.studybuddy.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class NoteChunkingServiceTest {

    private final NoteChunkingService service = new NoteChunkingService();

    @Test
    void splitsNormalParagraphsOnBlankLines() {
        String notes = "Polymorphism is a concept in OOP where one method behaves differently.\n\n"
                + "Inheritance means a subclass acquires the properties of its parent class.";

        List<String> chunks = service.splitIntoChunks(notes);

        assertThat(chunks).hasSize(2);
        assertThat(chunks.get(0)).isEqualTo("Polymorphism is a concept in OOP where one method behaves differently.");
        assertThat(chunks.get(1)).isEqualTo("Inheritance means a subclass acquires the properties of its parent class.");
    }

    @Test
    void handlesWindowsLineEndings() {
        String notes = "Polymorphism is a concept in OOP where one method behaves differently.\r\n\r\n"
                + "Inheritance means a subclass acquires the properties of its parent class.";

        List<String> chunks = service.splitIntoChunks(notes);

        assertThat(chunks).hasSize(2);
        assertThat(chunks.get(1)).doesNotContain("\r");
    }

    @Test
    void collapsesRepeatedBlankLinesIntoOneSeparator() {
        String notes = "Polymorphism is a concept in OOP where one method behaves differently.\n\n\n\n\n"
                + "Inheritance means a subclass acquires the properties of its parent class.";

        List<String> chunks = service.splitIntoChunks(notes);

        assertThat(chunks).hasSize(2);
    }

    @Test
    void dropsHeadingOnlyLines() {
        String notes = "Chapter 2\n\n"
                + "Polymorphism is a concept in OOP where one method behaves differently depending on the caller.";

        List<String> chunks = service.splitIntoChunks(notes);

        assertThat(chunks).hasSize(1);
        assertThat(chunks.get(0)).startsWith("Polymorphism");
    }

    @Test
    void splitsOneGiantParagraphIntoSentencePackedPieces() {
        String sentence = "This is a test sentence about a topic that keeps repeating for the test. ";
        StringBuilder giant = new StringBuilder();
        for (int i = 0; i < 60; i++) {
            giant.append(sentence);
        }
        String notes = giant.toString().trim();
        assertThat(notes.length()).isGreaterThan(2000);

        List<String> chunks = service.splitIntoChunks(notes);

        assertThat(chunks).hasSizeGreaterThan(1);
        assertThat(chunks).allSatisfy(chunk -> {
            assertThat(chunk.length()).isLessThanOrEqualTo(1000);
            assertThat(chunk.length()).isGreaterThanOrEqualTo(30);
        });
    }

    @Test
    void hardSplitsASingleSentenceLongerThanTheCap() {
        String notes = "a".repeat(2500);

        List<String> chunks = service.splitIntoChunks(notes);

        assertThat(chunks).hasSize(3);
        assertThat(chunks.get(0)).hasSize(1000);
        assertThat(chunks.get(1)).hasSize(1000);
        assertThat(chunks.get(2)).hasSize(500);
    }

    @Test
    void allWhitespaceInputProducesNoChunks() {
        List<String> chunks = service.splitIntoChunks("   \n\t  \n  \n\n   ");

        assertThat(chunks).isEmpty();
    }

    @Test
    void nullInputProducesNoChunks() {
        assertThat(service.splitIntoChunks(null)).isEmpty();
    }
}
