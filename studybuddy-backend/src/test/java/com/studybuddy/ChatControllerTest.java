package com.studybuddy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.studybuddy.client.EmbeddingServiceClient;
import com.studybuddy.client.LlmApiClient;
import com.studybuddy.dto.SearchResult;
import com.studybuddy.entity.NoteChunk;
import com.studybuddy.entity.Subject;
import com.studybuddy.exception.EmbeddingServiceException;
import com.studybuddy.exception.LlmServiceException;
import com.studybuddy.repository.ChatHistoryRepository;
import com.studybuddy.repository.NoteChunkRepository;
import com.studybuddy.repository.SubjectRepository;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ChatControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private SubjectRepository subjectRepository;

    @Autowired
    private NoteChunkRepository noteChunkRepository;

    @Autowired
    private ChatHistoryRepository chatHistoryRepository;

    @MockitoBean
    private EmbeddingServiceClient embeddingServiceClient;

    @MockitoBean
    private LlmApiClient llmApiClient;

    private String signupAndGetToken(String name) throws Exception {
        String email = name.toLowerCase() + "-" + UUID.randomUUID() + "@test.com";
        String body = "{\"name\":\"" + name + "\",\"email\":\"" + email + "\",\"password\":\"secret123\"}";

        String response = mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        return objectMapper.readTree(response).get("token").asText();
    }

    private long createSubject(String token) throws Exception {
        String response = mockMvc.perform(post("/api/subjects")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Java Basics\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        return objectMapper.readTree(response).get("id").asLong();
    }

    private NoteChunk saveEmbeddedChunk(long subjectId, String content) {
        Subject subject = subjectRepository.findById(subjectId).orElseThrow();
        NoteChunk chunk = new NoteChunk();
        chunk.setSubject(subject);
        chunk.setContent(content);
        chunk.setEmbedding("[0.1, 0.2]");
        return noteChunkRepository.save(chunk);
    }

    private void saveUnembeddedChunk(long subjectId, String content) {
        Subject subject = subjectRepository.findById(subjectId).orElseThrow();
        NoteChunk chunk = new NoteChunk();
        chunk.setSubject(subject);
        chunk.setContent(content);
        noteChunkRepository.save(chunk);
    }

    @Test
    void happyPathReturnsAnswerAndSavesHistoryInScoreOrder() throws Exception {
        String token = signupAndGetToken("Alice");
        long subjectId = createSubject(token);

        // Saved low-score chunk first, so its id is lower - findAllById tends
        // to return rows in id order, which is the wrong order here. Python's
        // /search always returns results already sorted by score descending;
        // the service's job is to preserve that order despite findAllById,
        // not to re-sort by score itself.
        NoteChunk chunkLow = saveEmbeddedChunk(subjectId, "Encapsulation hides internal state.");
        NoteChunk chunkHigh = saveEmbeddedChunk(subjectId, "Polymorphism lets one method behave differently.");

        Mockito.when(embeddingServiceClient.search(eq(subjectId), anyString(), eq(3)))
                .thenReturn(List.of(
                        new SearchResult(chunkHigh.getId(), 0.9),
                        new SearchResult(chunkLow.getId(), 0.2)));

        Mockito.when(llmApiClient.generateAnswer(anyString()))
                .thenReturn("Polymorphism means one method, many behaviours.");

        mockMvc.perform(post("/api/subjects/" + subjectId + "/ask")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"What is polymorphism?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer").value("Polymorphism means one method, many behaviours."))
                .andExpect(jsonPath("$.usedChunks[0]").value("Polymorphism lets one method behave differently."))
                .andExpect(jsonPath("$.usedChunks[1]").value("Encapsulation hides internal state."))
                .andExpect(jsonPath("$.scores[0]").value(0.9))
                .andExpect(jsonPath("$.scores[1]").value(0.2));

        assertThat(chatHistoryRepository.findBySubjectIdOrderByCreatedAtAsc(subjectId)).hasSize(1);

        mockMvc.perform(get("/api/subjects/" + subjectId + "/history")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].question").value("What is polymorphism?"));
    }

    @Test
    void emptySearchResultsWithNoNotesUploadedSkipsTheLlmCall() throws Exception {
        String token = signupAndGetToken("Bob");
        long subjectId = createSubject(token);

        Mockito.when(embeddingServiceClient.search(eq(subjectId), anyString(), eq(3)))
                .thenReturn(List.of());

        mockMvc.perform(post("/api/subjects/" + subjectId + "/ask")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"What is polymorphism?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer").value(
                        "You haven't uploaded any notes for this subject yet, so I have nothing to answer from."));

        verify(llmApiClient, never()).generateAnswer(anyString());
        assertThat(chatHistoryRepository.findBySubjectIdOrderByCreatedAtAsc(subjectId)).isEmpty();
    }

    @Test
    void emptySearchResultsWithUnembeddedChunksHintsAtReembed() throws Exception {
        String token = signupAndGetToken("Grace");
        long subjectId = createSubject(token);
        saveUnembeddedChunk(subjectId, "Some content that exists but was never embedded.");

        Mockito.when(embeddingServiceClient.search(eq(subjectId), anyString(), eq(3)))
                .thenReturn(List.of());

        mockMvc.perform(post("/api/subjects/" + subjectId + "/ask")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"Anything?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer").value(containsString("reembed")));

        verify(llmApiClient, never()).generateAnswer(anyString());
    }

    @Test
    void llmFailureReturns502AndSavesNoHistory() throws Exception {
        String token = signupAndGetToken("Carol");
        long subjectId = createSubject(token);
        NoteChunk chunk = saveEmbeddedChunk(subjectId, "Inheritance means a subclass acquires its parent's members.");

        Mockito.when(embeddingServiceClient.search(eq(subjectId), anyString(), eq(3)))
                .thenReturn(List.of(new SearchResult(chunk.getId(), 0.8)));
        Mockito.when(llmApiClient.generateAnswer(anyString()))
                .thenThrow(new LlmServiceException("AI service is currently unavailable"));

        mockMvc.perform(post("/api/subjects/" + subjectId + "/ask")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"What is inheritance?\"}"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.error").value("AI service is currently unavailable"));

        assertThat(chatHistoryRepository.findBySubjectIdOrderByCreatedAtAsc(subjectId)).isEmpty();
    }

    @Test
    void searchServiceFailureReturns502WithDistinctMessage() throws Exception {
        String token = signupAndGetToken("Dave");
        long subjectId = createSubject(token);

        Mockito.when(embeddingServiceClient.search(eq(subjectId), anyString(), eq(3)))
                .thenThrow(new EmbeddingServiceException("Search service unavailable"));

        mockMvc.perform(post("/api/subjects/" + subjectId + "/ask")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"What is inheritance?\"}"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.error").value("Search service unavailable"));

        verify(llmApiClient, never()).generateAnswer(anyString());
    }

    @Test
    void askingOnAnotherUsersSubjectReturns403() throws Exception {
        String tokenA = signupAndGetToken("Erin");
        long subjectId = createSubject(tokenA);
        String tokenB = signupAndGetToken("Frank");

        mockMvc.perform(post("/api/subjects/" + subjectId + "/ask")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"question\":\"Anything?\"}"))
                .andExpect(status().isForbidden());
    }
}
