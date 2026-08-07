package com.studybuddy.client;

import com.studybuddy.dto.GeminiCandidate;
import com.studybuddy.dto.GeminiRequest;
import com.studybuddy.dto.GeminiResponse;
import com.studybuddy.exception.LlmServiceException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;

@Slf4j
@Component
public class LlmApiClient {

    private static final int TIMEOUT_MS = 30_000;
    private static final String FALLBACK_ANSWER =
            "I'm sorry, I couldn't generate an answer for that question. Please try rephrasing it.";

    private final RestClient restClient;

    public LlmApiClient(RestClient.Builder builder,
                         @Value("${gemini.api.key}") String apiKey,
                         @Value("${gemini.api.url}") String apiUrlTemplate,
                         @Value("${gemini.model}") String model) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(TIMEOUT_MS);
        requestFactory.setReadTimeout(TIMEOUT_MS);

        String url = apiUrlTemplate.replace("{model}", model);

        this.restClient = builder
                .baseUrl(url)
                // Sent as a header, not a ?key= query param, so it can't leak
                // into access logs or browser history.
                .defaultHeader("x-goog-api-key", apiKey)
                .requestFactory(requestFactory)
                .build();
    }

    public String generateAnswer(String prompt) {
        log.debug("Gemini prompt: {}", prompt);

        try {
            GeminiResponse response = restClient.post()
                    .body(GeminiRequest.of(prompt))
                    .retrieve()
                    .body(GeminiResponse.class);

            return extractText(response);
        } catch (HttpClientErrorException.Unauthorized | HttpClientErrorException.Forbidden e) {
            log.error("Gemini authentication failed - gemini.api.key is likely wrong or expired", e);
            throw new LlmServiceException("AI service authentication failed");
        } catch (HttpClientErrorException.TooManyRequests e) {
            throw new LlmServiceException("AI service is busy, please try again in a moment");
        } catch (ResourceAccessException e) {
            log.error("Gemini call timed out or the connection failed", e);
            throw new LlmServiceException("AI service timed out, please try again");
        } catch (RestClientException e) {
            log.error("Call to Gemini failed", e);
            throw new LlmServiceException("AI service is currently unavailable");
        }
    }

    // A blocked or empty response is a normal (if unhelpful) outcome, not a
    // failure - it gets a friendly fallback string instead of throwing, so
    // the caller doesn't have to special-case it.
    private String extractText(GeminiResponse response) {
        if (response == null || isEmpty(response.getCandidates())) {
            return FALLBACK_ANSWER;
        }

        GeminiCandidate candidate = response.getCandidates().get(0);
        if (candidate.getContent() == null || isEmpty(candidate.getContent().getParts())) {
            return FALLBACK_ANSWER;
        }

        String text = candidate.getContent().getParts().get(0).getText();
        return (text == null || text.isBlank()) ? FALLBACK_ANSWER : text.trim();
    }

    private boolean isEmpty(List<?> list) {
        return list == null || list.isEmpty();
    }
}
