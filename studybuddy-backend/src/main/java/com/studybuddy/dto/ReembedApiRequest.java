package com.studybuddy.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

// Field name must serialize to exactly "subjectId" - that's the Python
// /reembed contract.
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ReembedApiRequest {

    private Long subjectId;
}
