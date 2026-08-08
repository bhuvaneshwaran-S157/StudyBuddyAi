package com.studybuddy.controller;

import com.studybuddy.dto.ExtractResult;
import com.studybuddy.dto.NoteChunkResponse;
import com.studybuddy.dto.ReembedResponse;
import com.studybuddy.dto.UploadNotesRequest;
import com.studybuddy.dto.UploadNotesResponse;
import com.studybuddy.service.NoteService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class NoteController {

    private final NoteService noteService;

    @PostMapping("/api/subjects/{id}/notes")
    public ResponseEntity<UploadNotesResponse> upload(@PathVariable Long id,
                                                        @Valid @RequestBody UploadNotesRequest request) {
        return ResponseEntity.ok(noteService.uploadNotes(id, request.getNotes()));
    }

    @GetMapping("/api/subjects/{id}/notes")
    public ResponseEntity<List<NoteChunkResponse>> list(@PathVariable Long id) {
        return ResponseEntity.ok(noteService.listChunks(id));
    }

    @PostMapping(value = "/api/subjects/{id}/notes/extract", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ExtractResult> extract(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(noteService.extractText(id, file));
    }

    @PostMapping("/api/subjects/{id}/notes/reembed")
    public ResponseEntity<ReembedResponse> reembed(@PathVariable Long id) {
        return ResponseEntity.ok(noteService.reembed(id));
    }

    @DeleteMapping("/api/notes/{chunkId}")
    public ResponseEntity<Void> deleteChunk(@PathVariable Long chunkId) {
        noteService.deleteChunk(chunkId);
        return ResponseEntity.noContent().build();
    }
}
