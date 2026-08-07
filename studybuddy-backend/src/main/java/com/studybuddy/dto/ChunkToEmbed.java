package com.studybuddy.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

// Field names must serialize to exactly "id" and "text" - that's the Python
// /embed contract. A mismatch here fails silently as "0 embedded", not an error.
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChunkToEmbed {

    private Long id;
    private String text;
}
