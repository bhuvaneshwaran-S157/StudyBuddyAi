package com.studybuddy.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

// Field names must serialize to exactly "subjectId" and "text" - that's the
// Python /ingest contract.
@Data
@NoArgsConstructor
@AllArgsConstructor
public class IngestApiRequest {

    private Long subjectId;
    private String text;
}
