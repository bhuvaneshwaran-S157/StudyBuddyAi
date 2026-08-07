package com.studybuddy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.studybuddy.client.EmbeddingServiceClient;
import com.studybuddy.dto.ChunkToEmbed;
import com.studybuddy.dto.EmbedResult;
import com.studybuddy.exception.EmbeddingServiceException;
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

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.anyList;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class NoteControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private EmbeddingServiceClient embeddingServiceClient;

    private String signupAndGetToken() throws Exception {
        String email = "note-test-" + UUID.randomUUID() + "@test.com";
        String body = "{\"name\":\"Alice\",\"email\":\"" + email + "\",\"password\":\"secret123\"}";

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

    private void stubSuccessfulEmbedding() {
        Mockito.when(embeddingServiceClient.embedChunks(anyList()))
                .thenAnswer(invocation -> {
                    List<ChunkToEmbed> chunks = invocation.getArgument(0);
                    return new EmbedResult("success", chunks.size(), 0);
                });
    }

    @Test
    void uploadSavesChunksAndEmbedsThemWhenServiceIsUp() throws Exception {
        String token = signupAndGetToken();
        long subjectId = createSubject(token);
        stubSuccessfulEmbedding();

        String notes = "Polymorphism is a concept in OOP where one method behaves differently depending on the caller.\n\n"
                + "Inheritance means a subclass acquires the properties and methods of its parent class.\n\n"
                + "Encapsulation is the practice of keeping data private and exposing it only through methods.";

        mockMvc.perform(post("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"notes\":" + objectMapper.writeValueAsString(notes) + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.chunksCreated").value(3))
                .andExpect(jsonPath("$.chunksEmbedded").value(3));

        // The "embedded" flag reflects the real embedding column, which only
        // Python ever writes (over its own DB connection) - mocking the
        // client's return count has no DB side effect, so it's correctly
        // still false here even though the mock reported success.
        mockMvc.perform(get("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].embedded").value(false));
    }

    @Test
    void uploadSavesChunksEvenWhenEmbeddingServiceFails() throws Exception {
        String token = signupAndGetToken();
        long subjectId = createSubject(token);

        Mockito.when(embeddingServiceClient.embedChunks(anyList()))
                .thenThrow(new EmbeddingServiceException("Could not reach the embedding service"));

        String notes = "Polymorphism is a concept in OOP where one method behaves differently depending on the caller.\n\n"
                + "Inheritance means a subclass acquires the properties and methods of its parent class.";

        mockMvc.perform(post("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"notes\":" + objectMapper.writeValueAsString(notes) + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.chunksCreated").value(2))
                .andExpect(jsonPath("$.chunksEmbedded").value(0))
                .andExpect(jsonPath("$.message").value(containsString("embedding failed")));

        mockMvc.perform(get("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].embedded").value(false));
    }

    @Test
    void reembedFillsInNullEmbeddingsAfterServiceRecovers() throws Exception {
        String token = signupAndGetToken();
        long subjectId = createSubject(token);

        Mockito.when(embeddingServiceClient.embedChunks(anyList()))
                .thenThrow(new EmbeddingServiceException("down"));

        String notes = "Polymorphism is a concept in OOP where one method behaves differently depending on the caller.\n\n"
                + "Inheritance means a subclass acquires the properties and methods of its parent class.";

        mockMvc.perform(post("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"notes\":" + objectMapper.writeValueAsString(notes) + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.chunksEmbedded").value(0));

        Mockito.reset(embeddingServiceClient);
        stubSuccessfulEmbedding();

        mockMvc.perform(post("/api/subjects/" + subjectId + "/notes/reembed")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.chunksAttempted").value(2))
                .andExpect(jsonPath("$.chunksEmbedded").value(2));

        // Same caveat as above: the mock reporting success doesn't write the
        // DB's embedding column (only the real Python service does that), so
        // both chunks correctly still show embedded=false here.
        mockMvc.perform(get("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].embedded").value(false))
                .andExpect(jsonPath("$[1].embedded").value(false));
    }

    @Test
    void uploadingToAnotherUsersSubjectReturns403() throws Exception {
        String tokenA = signupAndGetToken();
        long subjectId = createSubject(tokenA);
        String tokenB = signupAndGetToken();

        mockMvc.perform(post("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"notes\":\"Some notes long enough to pass the minimum chunk length check easily.\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void blankNotesReturns400() throws Exception {
        String token = signupAndGetToken();
        long subjectId = createSubject(token);

        mockMvc.perform(post("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"notes\":\"\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void notesThatProduceNoUsableChunksReturns400() throws Exception {
        String token = signupAndGetToken();
        long subjectId = createSubject(token);

        mockMvc.perform(post("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"notes\":\"hi\"}"))
                .andExpect(status().isBadRequest());
    }
}
