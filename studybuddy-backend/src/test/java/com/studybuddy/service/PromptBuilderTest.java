package com.studybuddy.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PromptBuilderTest {

    private final PromptBuilder promptBuilder = new PromptBuilder();

    @Test
    void includesQuestionAndAllChunksAndTheGroundingRules() {
        String prompt = promptBuilder.build("What is polymorphism?",
                List.of("Chunk one text.", "Chunk two text.", "Chunk three text."));

        assertThat(prompt).contains("What is polymorphism?");
        assertThat(prompt).contains("Chunk one text.");
        assertThat(prompt).contains("Chunk two text.");
        assertThat(prompt).contains("Chunk three text.");
        assertThat(prompt).contains("ONLY the notes below");
        assertThat(prompt).contains("Do not use outside knowledge");
    }

    @Test
    void numbersEachChunk() {
        String prompt = promptBuilder.build("Q?", List.of("First.", "Second."));

        assertThat(prompt).contains("[1] First.");
        assertThat(prompt).contains("[2] Second.");
    }
}
