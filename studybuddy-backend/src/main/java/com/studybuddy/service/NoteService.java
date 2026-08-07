package com.studybuddy.service;

import com.studybuddy.client.EmbeddingServiceClient;
import com.studybuddy.dto.ChunkToEmbed;
import com.studybuddy.dto.EmbedResult;
import com.studybuddy.dto.NoteChunkResponse;
import com.studybuddy.dto.ReembedResponse;
import com.studybuddy.dto.UploadNotesResponse;
import com.studybuddy.entity.NoteChunk;
import com.studybuddy.entity.Subject;
import com.studybuddy.exception.EmbeddingServiceException;
import com.studybuddy.exception.NotFoundException;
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
    private final NoteChunkingService noteChunkingService;
    private final EmbeddingServiceClient embeddingServiceClient;

    public UploadNotesResponse uploadNotes(Long subjectId, String rawNotes) {
        Subject subject = subjectService.getOwnedSubjectOrThrow(subjectId);

        List<String> pieces = noteChunkingService.splitIntoChunks(rawNotes);
        if (pieces.isEmpty()) {
            throw new IllegalArgumentException("Notes are too short or empty.");
        }

        List<NoteChunk> chunks = pieces.stream()
                .map(text -> {
                    NoteChunk chunk = new NoteChunk();
                    chunk.setSubject(subject);
                    chunk.setContent(text);
                    return chunk;
                })
                .toList();

        List<NoteChunk> saved = noteChunkRepository.saveAll(chunks);
        List<ChunkToEmbed> toEmbed = saved.stream()
                .map(chunk -> new ChunkToEmbed(chunk.getId(), chunk.getContent()))
                .toList();

        // If the Python service is down or errors, the chunks stay saved with
        // NULL embeddings rather than being lost - losing the student's pasted
        // notes because a sidecar service happened to be down would be far
        // worse than a temporarily un-embedded chunk. /notes/reembed makes
        // this recoverable in one click once the ML service is back.
        try {
            EmbedResult result = embeddingServiceClient.embedChunks(toEmbed);
            return new UploadNotesResponse(subjectId, saved.size(), result.getEmbedded(),
                    "Notes saved and embedded successfully.");
        } catch (EmbeddingServiceException e) {
            log.warn("Embedding service unavailable while embedding new chunks for subject {}", subjectId, e);
            return new UploadNotesResponse(subjectId, saved.size(), 0,
                    "Notes saved, but embedding failed - retry embedding once the ML service is running.");
        }
    }

    public ReembedResponse reembed(Long subjectId) {
        subjectService.getOwnedSubjectOrThrow(subjectId);

        List<NoteChunk> unembedded = noteChunkRepository.findBySubjectIdAndEmbeddingIsNull(subjectId);
        if (unembedded.isEmpty()) {
            return new ReembedResponse(subjectId, 0, 0, "All chunks are already embedded.");
        }

        List<ChunkToEmbed> toEmbed = unembedded.stream()
                .map(chunk -> new ChunkToEmbed(chunk.getId(), chunk.getContent()))
                .toList();

        try {
            EmbedResult result = embeddingServiceClient.embedChunks(toEmbed);
            return new ReembedResponse(subjectId, unembedded.size(), result.getEmbedded(),
                    "Embedding retried successfully.");
        } catch (EmbeddingServiceException e) {
            log.warn("Embedding service unavailable while re-embedding chunks for subject {}", subjectId, e);
            return new ReembedResponse(subjectId, unembedded.size(), 0,
                    "Embedding still failing - the ML service may not be running yet.");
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
