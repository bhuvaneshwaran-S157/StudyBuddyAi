package com.studybuddy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.studybuddy.client.RagServiceClient;
import com.studybuddy.dto.ExtractResult;
import com.studybuddy.dto.IngestResult;
import com.studybuddy.dto.ReembedResult;
import com.studybuddy.entity.NoteChunk;
import com.studybuddy.entity.Subject;
import com.studybuddy.exception.RagServiceException;
import com.studybuddy.repository.NoteChunkRepository;
import com.studybuddy.repository.SubjectRepository;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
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

    @Autowired
    private SubjectRepository subjectRepository;

    @Autowired
    private NoteChunkRepository noteChunkRepository;

    @MockitoBean
    private RagServiceClient ragServiceClient;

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

    // Ingestion (chunk + insert + embed) now happens entirely inside Python,
    // so a mocked RagServiceClient has no real DB side effect. To exercise
    // the read side of the app (listChunks) the same way a real Python call
    // would, the stub inserts the rows itself - standing in for what /ingest
    // would have written.
    private void stubSuccessfulIngest(long subjectId, int chunkCount) {
        Subject subject = subjectRepository.findById(subjectId).orElseThrow();

        Mockito.when(ragServiceClient.ingest(eq(subjectId), anyString()))
                .thenAnswer(invocation -> {
                    for (int i = 0; i < chunkCount; i++) {
                        NoteChunk chunk = new NoteChunk();
                        chunk.setSubject(subject);
                        chunk.setContent("Chunk " + i + " content long enough to be realistic.");
                        noteChunkRepository.save(chunk);
                    }
                    return new IngestResult(chunkCount, chunkCount);
                });
    }

    @Test
    void uploadSavesChunksAndEmbedsThemWhenServiceIsUp() throws Exception {
        String token = signupAndGetToken();
        long subjectId = createSubject(token);
        stubSuccessfulIngest(subjectId, 3);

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
        // Python ever writes (over its own DB connection) - the stub above
        // only inserts rows, so it's correctly still false here.
        mockMvc.perform(get("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].embedded").value(false));
    }

    @Test
    void uploadFailsWith502AndSavesNothingWhenServiceIsDown() throws Exception {
        String token = signupAndGetToken();
        long subjectId = createSubject(token);

        Mockito.when(ragServiceClient.ingest(anyLong(), anyString()))
                .thenThrow(new RagServiceException(
                        "The notes service is unavailable. Your notes were not saved — please try again in a moment."));

        String notes = "Polymorphism is a concept in OOP where one method behaves differently depending on the caller.\n\n"
                + "Inheritance means a subclass acquires the properties and methods of its parent class.";

        mockMvc.perform(post("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"notes\":" + objectMapper.writeValueAsString(notes) + "}"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.containsString("were not saved")));

        // Nothing was ever inserted, because Python owns the insert and it
        // never ran - unlike the old behaviour, there's no partial save here.
        mockMvc.perform(get("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void reembedFillsInNullEmbeddingsAfterServiceRecovers() throws Exception {
        String token = signupAndGetToken();
        long subjectId = createSubject(token);
        Subject subject = subjectRepository.findById(subjectId).orElseThrow();

        NoteChunk chunkA = new NoteChunk();
        chunkA.setSubject(subject);
        chunkA.setContent("Polymorphism is a concept in OOP where one method behaves differently.");
        noteChunkRepository.save(chunkA);

        NoteChunk chunkB = new NoteChunk();
        chunkB.setSubject(subject);
        chunkB.setContent("Inheritance means a subclass acquires the properties of its parent class.");
        noteChunkRepository.save(chunkB);

        Mockito.when(ragServiceClient.reembed(subjectId)).thenReturn(new ReembedResult(2));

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
    void reembedStillFailsGracefullyWhenServiceStaysDown() throws Exception {
        String token = signupAndGetToken();
        long subjectId = createSubject(token);
        Subject subject = subjectRepository.findById(subjectId).orElseThrow();

        NoteChunk chunk = new NoteChunk();
        chunk.setSubject(subject);
        chunk.setContent("Polymorphism is a concept in OOP where one method behaves differently.");
        noteChunkRepository.save(chunk);

        Mockito.when(ragServiceClient.reembed(subjectId))
                .thenThrow(new RagServiceException("Could not reach the notes service"));

        mockMvc.perform(post("/api/subjects/" + subjectId + "/notes/reembed")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.chunksAttempted").value(1))
                .andExpect(jsonPath("$.chunksEmbedded").value(0));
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

        // Chunking now happens in Python - Java only learns "nothing usable
        // came out of it" from the chunksCreated count in the response.
        Mockito.when(ragServiceClient.ingest(eq(subjectId), anyString()))
                .thenReturn(new IngestResult(0, 0));

        mockMvc.perform(post("/api/subjects/" + subjectId + "/notes")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"notes\":\"hi\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void extractingTextFromAFileReturnsExtractedTextForTheOwner() throws Exception {
        String token = signupAndGetToken();
        long subjectId = createSubject(token);

        Mockito.when(ragServiceClient.extractText(any(MultipartFile.class)))
                .thenReturn(new ExtractResult("notes.pdf", 120, 2, "Some extracted text."));

        MockMultipartFile file = new MockMultipartFile(
                "file", "notes.pdf", MediaType.APPLICATION_PDF_VALUE, "dummy pdf bytes".getBytes());

        mockMvc.perform(multipart("/api/subjects/" + subjectId + "/notes/extract")
                        .file(file)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fileName").value("notes.pdf"))
                .andExpect(jsonPath("$.characterCount").value(120))
                .andExpect(jsonPath("$.estimatedChunks").value(2))
                .andExpect(jsonPath("$.text").value("Some extracted text."));
    }

    @Test
    void extractingFromAnotherUsersSubjectReturns403() throws Exception {
        String tokenA = signupAndGetToken();
        long subjectId = createSubject(tokenA);
        String tokenB = signupAndGetToken();

        MockMultipartFile file = new MockMultipartFile(
                "file", "notes.pdf", MediaType.APPLICATION_PDF_VALUE, "dummy pdf bytes".getBytes());

        mockMvc.perform(multipart("/api/subjects/" + subjectId + "/notes/extract")
                        .file(file)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());

        // Ownership is checked before the file is ever forwarded to Python.
        Mockito.verifyNoInteractions(ragServiceClient);
    }

    @Test
    void extractingAnOversizedFileReturns400WithoutCallingTheRagService() throws Exception {
        String token = signupAndGetToken();
        long subjectId = createSubject(token);

        byte[] oversized = new byte[11 * 1024 * 1024];
        MockMultipartFile file = new MockMultipartFile(
                "file", "big.pdf", MediaType.APPLICATION_PDF_VALUE, oversized);

        mockMvc.perform(multipart("/api/subjects/" + subjectId + "/notes/extract")
                        .file(file)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value(containsString("too large")));

        Mockito.verifyNoInteractions(ragServiceClient);
    }
}
