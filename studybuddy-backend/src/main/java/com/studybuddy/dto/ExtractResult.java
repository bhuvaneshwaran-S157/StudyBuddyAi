package com.studybuddy.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ExtractResult {

    private String fileName;
    private int characterCount;
    private int estimatedChunks;
    private String text;
}
