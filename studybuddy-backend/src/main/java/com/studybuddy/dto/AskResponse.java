package com.studybuddy.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AskResponse {

    private String question;
    private String answer;
    private List<String> usedChunks;
    private List<Double> scores;
}
