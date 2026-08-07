package com.studybuddy.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class UploadNotesRequest {

    @NotBlank
    @Size(max = 100_000)
    private String notes;
}
