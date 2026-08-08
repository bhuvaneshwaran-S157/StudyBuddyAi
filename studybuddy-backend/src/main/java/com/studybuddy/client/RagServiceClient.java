package com.studybuddy.client;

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
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;

@Slf4j
@Component
public class RagServiceClient {

    private static final int TIMEOUT_MS = 30_000;

    private final RestClient restClient;

    public RagServiceClient(RestClient.Builder builder,
                             @Value("${rag.service.url}") String baseUrl) {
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

    public boolean isHealthy() {
        try {
            restClient.get().uri("/health").retrieve().toBodilessEntity();
            return true;
        } catch (RestClientException e) {
            return false;
        }
    }
}
