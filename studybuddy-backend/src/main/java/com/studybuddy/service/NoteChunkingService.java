package com.studybuddy.service;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class NoteChunkingService {

    private static final int MIN_CHUNK_LENGTH = 30;
    private static final int MAX_CHUNK_LENGTH = 1000;

    public List<String> splitIntoChunks(String notes) {
        if (notes == null) {
            return List.of();
        }

        String normalized = notes.replace("\r\n", "\n");
        String[] paragraphs = normalized.split("\n\\s*\n");

        List<String> chunks = new ArrayList<>();
        for (String paragraph : paragraphs) {
            String trimmed = paragraph.trim();
            if (trimmed.isEmpty()) {
                continue;
            }

            if (trimmed.length() > MAX_CHUNK_LENGTH) {
                chunks.addAll(splitLongParagraph(trimmed));
            } else {
                chunks.add(trimmed);
            }
        }

        // Applied last, uniformly, to both whole paragraphs and split pieces:
        // a short heading like "Chapter 2" (or a small leftover piece from
        // splitting a long paragraph) embeds to noise and pollutes search
        // results, so anything too short to carry meaning is dropped.
        return chunks.stream()
                .filter(chunk -> chunk.length() >= MIN_CHUNK_LENGTH)
                .toList();
    }

    // A chunk over ~1000 chars produces a vague, averaged-out embedding that
    // ends up "close" to almost every question and helps rank nothing well -
    // so long paragraphs are repacked into smaller pieces along sentence
    // boundaries instead of being embedded as one giant blob.
    private List<String> splitLongParagraph(String paragraph) {
        String[] sentences = paragraph.split("(?<=[.!?])\\s+");

        List<String> pieces = new ArrayList<>();
        StringBuilder current = new StringBuilder();

        for (String sentence : sentences) {
            if (sentence.length() > MAX_CHUNK_LENGTH) {
                // A single sentence longer than the cap (or a paragraph with
                // no sentence punctuation at all) can't be packed - hard-split it.
                if (!current.isEmpty()) {
                    pieces.add(current.toString().trim());
                    current = new StringBuilder();
                }
                pieces.addAll(hardSplit(sentence));
                continue;
            }

            if (!current.isEmpty() && current.length() + 1 + sentence.length() > MAX_CHUNK_LENGTH) {
                pieces.add(current.toString().trim());
                current = new StringBuilder();
            }

            if (!current.isEmpty()) {
                current.append(' ');
            }
            current.append(sentence);
        }

        if (!current.isEmpty()) {
            pieces.add(current.toString().trim());
        }

        return pieces;
    }

    private List<String> hardSplit(String text) {
        List<String> pieces = new ArrayList<>();
        int start = 0;
        while (start < text.length()) {
            int end = Math.min(start + MAX_CHUNK_LENGTH, text.length());
            pieces.add(text.substring(start, end).trim());
            start = end;
        }
        return pieces;
    }
}
