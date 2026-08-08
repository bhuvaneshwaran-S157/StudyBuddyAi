package com.studybuddy.service;

import com.studybuddy.client.RagServiceClient;
import com.studybuddy.dto.IngestResult;
import com.studybuddy.dto.NoteChunkResponse;
import com.studybuddy.dto.ReembedResponse;
import com.studybuddy.dto.ReembedResult;
import com.studybuddy.dto.UploadNotesResponse;
import com.studybuddy.entity.NoteChunk;
import com.studybuddy.entity.Subject;
import com.studybuddy.exception.NotFoundException;
import com.studybuddy.exception.RagServiceException;
import com.studybuddy.repository.NoteChunkRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class NoteService {

    private final SubjectService subjectService;
    private final NoteChunkRepository noteChunkRepository;
    private final RagServiceClient ragServiceClient;

    public UploadNotesResponse uploadNotes(Long subjectId, String rawNotes) {
        subjectService.getOwnedSubjectOrThrow(subjectId);

        // Python owns chunking, embedding, and the insert itself now - if it
        // throws, RagServiceException propagates to GlobalExceptionHandler as
        // a 502 and nothing was saved. That's a deliberate trade against the
        // old "save now, embed later" behaviour: it can no longer save chunks
        // with a down RAG service, but it can no longer silently lose track
        // of an embedding failure either.
        IngestResult result = ragServiceClient.ingest(subjectId, rawNotes);
        if (result.getChunksCreated() == 0) {
            throw new IllegalArgumentException("Notes are too short or empty.");
        }

        return new UploadNotesResponse(subjectId, result.getChunksCreated(), result.getChunksEmbedded(),
                "Notes saved and embedded successfully.");
    }

    public ReembedResponse reembed(Long subjectId) {
        subjectService.getOwnedSubjectOrThrow(subjectId);

        List<NoteChunk> unembedded = noteChunkRepository.findBySubjectIdAndEmbeddingIsNull(subjectId);
        if (unembedded.isEmpty()) {
            return new ReembedResponse(subjectId, 0, 0, "All chunks are already embedded.");
        }

        try {
            ReembedResult result = ragServiceClient.reembed(subjectId);
            return new ReembedResponse(subjectId, unembedded.size(), result.getChunksEmbedded(),
                    "Embedding retried successfully.");
        } catch (RagServiceException e) {
            log.warn("RAG service unavailable while re-embedding chunks for subject {}", subjectId, e);
            return new ReembedResponse(subjectId, unembedded.size(), 0,
                    "Embedding still failing - the RAG service may not be running yet.");
        }
    }

    public List<NoteChunkResponse> listChunks(Long subjectId) {
        subjectService.getOwnedSubjectOrThrow(subjectId);

        return noteChunkRepository.findBySubjectId(subjectId).stream()
                .map(chunk -> new NoteChunkResponse(
                        chunk.getId(), chunk.getContent(), chunk.getEmbedding() != null, chunk.getCreatedAt()))
                .toList();
    }

    public void deleteChunk(Long chunkId) {
        NoteChunk chunk = noteChunkRepository.findById(chunkId)
                .orElseThrow(() -> new NotFoundException("Note chunk not found"));

        // Ownership is checked via the chunk's subject - same 404-vs-403
        // pattern as SubjectService.getOwnedSubjectOrThrow.
        subjectService.getOwnedSubjectOrThrow(chunk.getSubject().getId());

        noteChunkRepository.delete(chunk);
    }
}
