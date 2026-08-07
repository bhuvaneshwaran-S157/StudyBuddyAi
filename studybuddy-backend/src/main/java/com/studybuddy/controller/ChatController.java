package com.studybuddy.controller;

import com.studybuddy.dto.AskRequest;
import com.studybuddy.dto.AskResponse;
import com.studybuddy.dto.ChatHistoryResponse;
import com.studybuddy.service.ChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    @PostMapping("/api/subjects/{id}/ask")
    public ResponseEntity<AskResponse> ask(@PathVariable Long id, @Valid @RequestBody AskRequest request) {
        return ResponseEntity.ok(chatService.ask(id, request.getQuestion()));
    }

    @GetMapping("/api/subjects/{id}/history")
    public ResponseEntity<List<ChatHistoryResponse>> history(@PathVariable Long id) {
        return ResponseEntity.ok(chatService.getHistory(id));
    }

    @DeleteMapping("/api/subjects/{id}/history")
    public ResponseEntity<Void> clearHistory(@PathVariable Long id) {
        chatService.clearHistory(id);
        return ResponseEntity.noContent().build();
    }
}
