package com.studybuddy.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.studybuddy.dto.ExtractResult;
import com.studybuddy.dto.IngestApiRequest;
import com.studybuddy.dto.IngestResult;
import com.studybuddy.dto.ReembedApiRequest;
import com.studybuddy.dto.ReembedResult;
import com.studybuddy.dto.SearchApiRequest;
import com.studybuddy.dto.SearchApiResponse;
import com.studybuddy.dto.SearchResult;
import com.studybuddy.exception.RagServiceException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@Slf4j
@Component
public class RagServiceClient {

    private static final int TIMEOUT_MS = 30_000;

    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public RagServiceClient(RestClient.Builder builder,
                             @Value("${rag.service.url}") String baseUrl,
                             ObjectMapper objectMapper) {
        // Chunking + embedding a full notes upload can take a few seconds,
        // and the first call after the Python service starts is slower still
        // while the sentence-transformers model warms up - both timeouts are
        // generous rather than the usual few seconds.
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(TIMEOUT_MS);
        requestFactory.setReadTimeout(TIMEOUT_MS);

        this.restClient = builder
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
        this.objectMapper = objectMapper;
    }

    public IngestResult ingest(Long subjectId, String text) {
        try {
            return restClient.post()
                    .uri("/ingest")
                    .body(new IngestApiRequest(subjectId, text))
                    .retrieve()
                    .body(IngestResult.class);
        } catch (RestClientException e) {
            log.error("Call to RAG service /ingest failed", e);
            throw new RagServiceException(
                    "The notes service is unavailable. Your notes were not saved — please try again in a moment.");
        }
    }

    public ReembedResult reembed(Long subjectId) {
        try {
            return restClient.post()
                    .uri("/reembed")
                    .body(new ReembedApiRequest(subjectId))
                    .retrieve()
                    .body(ReembedResult.class);
        } catch (RestClientException e) {
            log.error("Call to RAG service /reembed failed", e);
            throw new RagServiceException("Could not reach the notes service");
        }
    }

    public List<SearchResult> search(Long subjectId, String question, int topK) {
        try {
            SearchApiResponse response = restClient.post()
                    .uri("/search")
                    .body(new SearchApiRequest(subjectId, question, topK))
                    .retrieve()
                    .body(SearchApiResponse.class);

            return response != null && response.getResults() != null ? response.getResults() : List.of();
        } catch (RestClientException e) {
            log.error("Call to RAG service /search failed", e);
            throw new RagServiceException("Search service unavailable");
        }
    }

    public ExtractResult extractText(MultipartFile file) {
        ByteArrayResource fileResource;
        try {
            byte[] fileBytes = file.getBytes();
            fileResource = new ByteArrayResource(fileBytes) {
                // ByteArrayResource has no filename by default. Without this
                // override, the outgoing multipart part has no filename,
                // FastAPI can't bind it to its UploadFile parameter, and the
                // call fails with a confusing 422 that looks like a bug on
                // the Python side rather than a missing filename here.
                @Override
                public String getFilename() {
                    return file.getOriginalFilename();
                }
            };
        } catch (IOException e) {
            throw new RagServiceException("Could not read the uploaded file");
        }

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", fileResource);

        try {
            return restClient.post()
                    .uri("/extract")
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(ExtractResult.class);
        } catch (HttpClientErrorException e) {
            // Python already validated the file itself and rejected it
            // (wrong type, scanned PDF, corrupted file, etc). That's a 400
            // the user needs to see verbatim, not a generic "service
            // unavailable" 502 - so it's mapped to IllegalArgumentException,
            // which GlobalExceptionHandler already turns into a 400.
            throw new IllegalArgumentException(extractErrorMessage(e));
        } catch (RestClientException e) {
            log.error("Call to RAG service /extract failed", e);
            throw new RagServiceException(
                    "The notes service is unavailable. Could not extract text right now — please try again in a moment.");
        }
    }

    private String extractErrorMessage(HttpClientErrorException e) {
        try {
            JsonNode body = objectMapper.readTree(e.getResponseBodyAsString());
            JsonNode error = body.get("error");
            return error != null ? error.asText() : "The uploaded file could not be processed.";
        } catch (Exception parseError) {
            return "The uploaded file could not be processed.";
        }
    }

    public boolean isHealthy() {
        try {
            restClient.get().uri("/health").retrieve().toBodilessEntity();
            return true;
        } catch (RestClientException e) {
            return false;
        }
    }
}
