package com.studybuddy.service;

import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class PromptBuilder {

    private static final String TEMPLATE = """
            You are a study assistant. Answer the student's question using ONLY the notes below.

            Rules:
            - If the notes do not contain the answer, say "I couldn't find this in your notes" and stop.
            - Do not use outside knowledge.
            - Explain simply, as if to a student revising for an exam.
            - Keep the answer under 200 words.

            NOTES:
            %s

            QUESTION: %s

            ANSWER:
            """;

    // The "ONLY the notes below" / "Do not use outside knowledge" rules are
    // the entire reason this is RAG and not just a chatbot with extra steps -
    // they force every answer to be grounded in what the student actually
    // uploaded instead of the model's general training knowledge.
    public String build(String question, List<String> chunks) {
        StringBuilder notes = new StringBuilder();
        for (int i = 0; i < chunks.size(); i++) {
            if (i > 0) {
                notes.append("\n");
            }
            notes.append("[").append(i + 1).append("] ").append(chunks.get(i));
        }

        return TEMPLATE.formatted(notes, question);
    }
}
