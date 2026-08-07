package com.studybuddy;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SubjectControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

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

    @Test
    void createThenListShowsNewSubjectWithZeroChunks() throws Exception {
        String token = signupAndGetToken("Alice");

        mockMvc.perform(post("/api/subjects")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Java Basics\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Java Basics"))
                .andExpect(jsonPath("$.chunkCount").value(0));

        mockMvc.perform(get("/api/subjects").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Java Basics"))
                .andExpect(jsonPath("$[0].chunkCount").value(0));
    }

    @Test
    void userCannotSeeAnotherUsersSubjects() throws Exception {
        String tokenA = signupAndGetToken("Alice");
        String tokenB = signupAndGetToken("Bob");

        mockMvc.perform(post("/api/subjects")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"DBMS\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/subjects").header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void deletingAnotherUsersSubjectIsForbiddenAndUnknownIdIsNotFound() throws Exception {
        String tokenA = signupAndGetToken("Alice");
        String tokenB = signupAndGetToken("Bob");

        String response = mockMvc.perform(post("/api/subjects")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Operating Systems\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        long subjectId = objectMapper.readTree(response).get("id").asLong();

        mockMvc.perform(delete("/api/subjects/" + subjectId).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/subjects/999999999").header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNotFound());
    }

    @Test
    void listWithoutTokenReturns401() throws Exception {
        mockMvc.perform(get("/api/subjects"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createWithBlankNameReturns400() throws Exception {
        String token = signupAndGetToken("Alice");

        mockMvc.perform(post("/api/subjects")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\"}"))
                .andExpect(status().isBadRequest());
    }
}
