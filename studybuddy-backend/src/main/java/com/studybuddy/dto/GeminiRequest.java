package com.studybuddy.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class GeminiRequest {

    private List<GeminiContent> contents;

    public static GeminiRequest of(String prompt) {
        GeminiPart part = new GeminiPart(prompt);
        GeminiContent content = new GeminiContent(List.of(part));
        return new GeminiRequest(List.of(content));
    }
}
