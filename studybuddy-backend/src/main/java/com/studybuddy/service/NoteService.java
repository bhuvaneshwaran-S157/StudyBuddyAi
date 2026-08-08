package com.studybuddy.service;

import com.studybuddy.client.RagServiceClient;
import com.studybuddy.dto.ExtractResult;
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
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Set;

@Slf4j
@Service
public class NoteService {

    private static final Set<String> ALLOWED_EXTRACT_EXTENSIONS = Set.of(".pdf", ".docx", ".txt");

    private final SubjectService subjectService;
    private final NoteChunkRepository noteChunkRepository;
    private final RagServiceClient ragServiceClient;
    private final int maxFileSizeMb;

    // Explicit constructor (instead of @RequiredArgsConstructor) because
    // Lombok's generated constructors don't reliably copy @Value onto the
    // parameter - writing it out removes any doubt that the property
    // actually gets injected. Same pattern as RagServiceClient.
    public NoteService(SubjectService subjectService,
                        NoteChunkRepository noteChunkRepository,
                        RagServiceClient ragServiceClient,
                        @Value("${notes.upload.max-file-size-mb}") int maxFileSizeMb) {
        this.subjectService = subjectService;
        this.noteChunkRepository = noteChunkRepository;
        this.ragServiceClient = ragServiceClient;
        this.maxFileSizeMb = maxFileSizeMb;
    }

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

    // Stateless from Spring Boot's side too: nothing is saved here. Ownership
    // is checked, the file is validated, and the extracted text is handed
    // straight back to the user to review before they click Upload, which is
    // the existing uploadNotes() path above.
    public ExtractResult extractText(Long subjectId, MultipartFile file) {
        subjectService.getOwnedSubjectOrThrow(subjectId);
        validateFile(file);
        return ragServiceClient.extractText(file);
    }

    private void validateFile(MultipartFile file) {
        if (file.isEmpty()) {
            throw new IllegalArgumentException("The file is empty.");
        }

        long maxFileSizeBytes = maxFileSizeMb * 1024L * 1024L;
        if (file.getSize() > maxFileSizeBytes) {
            throw new IllegalArgumentException("File is too large. Maximum size is 10 MB.");
        }

        String extension = extractExtension(file.getOriginalFilename());
        if (!ALLOWED_EXTRACT_EXTENSIONS.contains(extension)) {
            throw new IllegalArgumentException(
                    "Unsupported file type. StudyBuddy supports .pdf, .docx, and .txt files.");
        }
    }

    private String extractExtension(String filename) {
        if (filename == null || !filename.contains(".")) {
            return "";
        }
        return filename.substring(filename.lastIndexOf('.')).toLowerCase();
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
