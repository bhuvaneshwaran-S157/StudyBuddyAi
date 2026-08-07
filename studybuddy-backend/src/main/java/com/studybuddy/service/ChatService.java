package com.studybuddy.service;

import com.studybuddy.client.EmbeddingServiceClient;
import com.studybuddy.client.LlmApiClient;
import com.studybuddy.dto.AskResponse;
import com.studybuddy.dto.ChatHistoryResponse;
import com.studybuddy.dto.SearchResult;
import com.studybuddy.entity.ChatHistory;
import com.studybuddy.entity.NoteChunk;
import com.studybuddy.entity.Subject;
import com.studybuddy.repository.ChatHistoryRepository;
import com.studybuddy.repository.NoteChunkRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ChatService {

    private static final int TOP_K = 3;

    private final SubjectService subjectService;
    private final NoteChunkRepository noteChunkRepository;
    private final ChatHistoryRepository chatHistoryRepository;
    private final EmbeddingServiceClient embeddingServiceClient;
    private final LlmApiClient llmApiClient;
    private final PromptBuilder promptBuilder;

    public AskResponse ask(Long subjectId, String question) {
        Subject subject = subjectService.getOwnedSubjectOrThrow(subjectId);

        List<SearchResult> results = embeddingServiceClient.search(subjectId, question, TOP_K);
        if (results.isEmpty()) {
            return new AskResponse(question, noNotesMessage(subjectId), List.of(), List.of());
        }

        Map<Long, String> textById = noteChunkRepository.findAllById(
                        results.stream().map(SearchResult::getChunkId).toList()).stream()
                .collect(Collectors.toMap(NoteChunk::getId, NoteChunk::getContent));

        // findAllById does not preserve order, so the chunks are rebuilt in
        // score order here - the most relevant chunk needs to be first in
        // the prompt, not whatever order the database happened to return.
        List<String> orderedChunks = new ArrayList<>();
        List<Double> scores = new ArrayList<>();
        for (SearchResult result : results) {
            String text = textById.get(result.getChunkId());
            if (text != null) {
                orderedChunks.add(text);
                scores.add(result.getScore());
            }
        }

        String prompt = promptBuilder.build(question, orderedChunks);
        String answer = llmApiClient.generateAnswer(prompt);

        // Only reached once the LLM call has actually succeeded - if search
        // or generation throws, this never runs, so a saved history row is
        // always a real question-and-answer pair, never an error message.
        ChatHistory history = new ChatHistory();
        history.setSubject(subject);
        history.setQuestion(question);
        history.setAnswer(answer);
        chatHistoryRepository.save(history);

        return new AskResponse(question, answer, orderedChunks, scores);
    }

    public List<ChatHistoryResponse> getHistory(Long subjectId) {
        subjectService.getOwnedSubjectOrThrow(subjectId);

        return chatHistoryRepository.findBySubjectIdOrderByCreatedAtAsc(subjectId).stream()
                .map(h -> new ChatHistoryResponse(h.getId(), h.getQuestion(), h.getAnswer(), h.getCreatedAt()))
                .toList();
    }

    // Derived delete queries aren't wrapped in a transaction automatically
    // the way JpaRepository's built-in delete(entity) is - without this,
    // deleteBySubjectId throws TransactionRequiredException.
    @Transactional
    public void clearHistory(Long subjectId) {
        subjectService.getOwnedSubjectOrThrow(subjectId);
        chatHistoryRepository.deleteBySubjectId(subjectId);
    }

    // Distinguishes "you never uploaded notes" from "notes exist but the ML
    // service hasn't embedded them yet" so the user knows whether to upload
    // or just retry embedding.
    private String noNotesMessage(Long subjectId) {
        if (noteChunkRepository.countBySubjectId(subjectId) == 0) {
            return "You haven't uploaded any notes for this subject yet, so I have nothing to answer from.";
        }
        return "Your notes haven't been embedded yet - try re-running embedding for this subject "
                + "(POST /api/subjects/" + subjectId + "/notes/reembed) and ask again.";
    }
}
