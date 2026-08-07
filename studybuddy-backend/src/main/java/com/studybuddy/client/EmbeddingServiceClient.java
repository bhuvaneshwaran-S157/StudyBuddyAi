package com.studybuddy.client;

import com.studybuddy.dto.ChunkToEmbed;
import com.studybuddy.dto.EmbedRequest;
import com.studybuddy.dto.EmbedResult;
import com.studybuddy.dto.SearchApiRequest;
import com.studybuddy.dto.SearchApiResponse;
import com.studybuddy.dto.SearchResult;
import com.studybuddy.exception.EmbeddingServiceException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;

@Slf4j
@Component
public class EmbeddingServiceClient {

    private static final int TIMEOUT_MS = 30_000;

    private final RestClient restClient;

    public EmbeddingServiceClient(RestClient.Builder builder,
                                   @Value("${embedding.service.url}") String baseUrl) {
        // The first /embed call after the Python service starts can be slow
        // while the sentence-transformers model warms up, so both timeouts
        // are generous rather than the usual few seconds.
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(TIMEOUT_MS);
        requestFactory.setReadTimeout(TIMEOUT_MS);

        this.restClient = builder
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
    }

    public EmbedResult embedChunks(List<ChunkToEmbed> chunks) {
        try {
            return restClient.post()
                    .uri("/embed")
                    .body(new EmbedRequest(chunks))
                    .retrieve()
                    .body(EmbedResult.class);
        } catch (RestClientException e) {
            log.error("Call to embedding service /embed failed", e);
            throw new EmbeddingServiceException("Could not reach the embedding service");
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
            log.error("Call to embedding service /search failed", e);
            throw new EmbeddingServiceException("Search service unavailable");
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
