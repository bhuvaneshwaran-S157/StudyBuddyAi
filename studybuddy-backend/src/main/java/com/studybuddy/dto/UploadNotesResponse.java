package com.studybuddy.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UploadNotesResponse {

    private Long subjectId;
    private int chunksCreated;
    private int chunksEmbedded;
    private String message;
}
