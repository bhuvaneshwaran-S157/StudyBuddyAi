package com.studybuddy.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class NoteChunkResponse {

    private Long id;
    private String content;
    private boolean embedded;
    private LocalDateTime createdAt;
}
