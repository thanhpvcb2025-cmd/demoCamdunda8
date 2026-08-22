package com.demo.camunda.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.camunda.zeebe.client.ZeebeClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.util.Map;

/**
 * Proxy controller: forward request từ frontend sang Camunda.
 * - Search / get / variables / assign: proxy sang Tasklist REST API (v1)
 * - Complete user task: dùng trực tiếp ZeebeClient (newUserTaskCompleteCommand)
 */
@RestController
@RequestMapping("/api/tasklist")
public class TasklistProxyController {

    private static final Logger log = LoggerFactory.getLogger(TasklistProxyController.class);

    @Value("${camunda.tasklist.base-url:http://localhost:8082}")
    private String tasklistBaseUrl;

    @Value("${camunda.tasklist.auth.client-id:tasklist}")
    private String clientId;

    @Value("${camunda.tasklist.auth.client-secret:Camunda@2025}")
    private String clientSecret;

    @Value("${camunda.tasklist.auth.token-url:}")
    private String tokenUrl;

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper objectMapper = new ObjectMapper();
    private String cachedToken;
    private Instant tokenExpiry = Instant.MIN;

    // ZeebeClient từ Camunda Spring SDK — complete user task (routes qua REST nội bộ)
    private final ZeebeClient zeebeClient;

    public TasklistProxyController(ZeebeClient zeebeClient) {
        this.zeebeClient = zeebeClient;
    }

    /** POST /api/tasklist/tasks/search — Search tasks */
    @PostMapping("/tasks/search")
    public ResponseEntity<String> searchTasks(@RequestBody String body) {
        String targetUrl = tasklistBaseUrl + "/v1/tasks/search";
        log.debug("tasklist_proxy POST {} body={}", targetUrl, body);
        return forwardPost(targetUrl, body);
    }

    /** GET /api/tasklist/tasks/{taskId} — Get single task */
    @GetMapping("/tasks/{taskId}")
    public ResponseEntity<String> getTask(@PathVariable String taskId) {
        String targetUrl = tasklistBaseUrl + "/v1/tasks/" + taskId;
        log.debug("tasklist_proxy GET {}", targetUrl);
        return forwardGet(targetUrl);
    }

    /** POST /api/tasklist/tasks/{taskId}/variables/search — Get task variables */
    @PostMapping("/tasks/{taskId}/variables/search")
    public ResponseEntity<String> getTaskVariables(@PathVariable String taskId,
                                                   @RequestBody(required = false) String body) {
        String targetUrl = tasklistBaseUrl + "/v1/tasks/" + taskId + "/variables/search";
        log.debug("tasklist_proxy POST {} body={}", targetUrl, body);
        return forwardPost(targetUrl, body != null ? body : "{}");
    }

    /** PATCH /api/tasklist/tasks/{taskId}/assign — Assign task */
    @PatchMapping("/tasks/{taskId}/assign")
    public ResponseEntity<String> assignTask(@PathVariable String taskId,
                                             @RequestBody String body) {
        String targetUrl = tasklistBaseUrl + "/v1/tasks/" + taskId + "/assign";
        log.debug("tasklist_proxy PATCH {} body={}", targetUrl, body);
        return forwardPatch(targetUrl, body);
    }

    /** POST/PATCH /api/tasklist/tasks/{taskId}/complete — Complete user task qua ZeebeClient */
    @PostMapping("/tasks/{taskId}/complete")
    public ResponseEntity<String> completeTaskPost(@PathVariable String taskId,
                                                   @RequestBody String body) {
        return completeTask(taskId, body);
    }

    @PatchMapping("/tasks/{taskId}/complete")
    @SuppressWarnings("unchecked")
    public ResponseEntity<String> completeTask(@PathVariable String taskId,
                                               @RequestBody String body) {
        log.debug("zeebe_complete_task userTaskKey={} body={}", taskId, body);

        try {
            long userTaskKey = Long.parseLong(taskId);

            // Parse body { "variables": { ... } } → Map
            Map<String, Object> parsed = objectMapper.readValue(body, Map.class);
            Object varsObj = parsed.get("variables");
            Map<String, Object> variables = varsObj instanceof Map
                    ? (Map<String, Object>) varsObj
                    : Map.of();

            // ZeebeClient tự route qua REST nội bộ + lo auth theo config
            zeebeClient.newUserTaskCompleteCommand(userTaskKey)
                    .variables(variables)
                    .send()
                    .join();

            log.info("zeebe_complete_done userTaskKey={} variables={}", userTaskKey, variables);
            return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON)
                    .body("{\"status\":\"completed\"}");
        } catch (Exception ex) {
            log.error("zeebe_complete_failed userTaskKey={} error={}", taskId, ex.getMessage(), ex);
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body("{\"error\":\"" + ex.getMessage() + "\"}");
        }
    }

    // ─── Forward helpers (Tasklist REST API) ────────────────────────────────

    private ResponseEntity<String> forwardGet(String targetUrl) {
        try {
            HttpEntity<Void> entity = new HttpEntity<>(buildHeaders());
            ResponseEntity<String> response = restTemplate.exchange(
                    targetUrl, HttpMethod.GET, entity, String.class);
            return ResponseEntity.status(response.getStatusCode())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(response.getBody());
        } catch (Exception ex) {
            log.error("tasklist_proxy_failed GET {} error={}", targetUrl, ex.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body("{\"error\":\"" + ex.getMessage() + "\"}");
        }
    }

    private ResponseEntity<String> forwardPost(String targetUrl, String body) {
        try {
            HttpEntity<String> entity = new HttpEntity<>(body, buildHeaders());
            ResponseEntity<String> response = restTemplate.exchange(
                    targetUrl, HttpMethod.POST, entity, String.class);
            return ResponseEntity.status(response.getStatusCode())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(response.getBody());
        } catch (Exception ex) {
            log.error("tasklist_proxy_failed POST {} error={}", targetUrl, ex.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body("{\"error\":\"" + ex.getMessage() + "\"}");
        }
    }

    private ResponseEntity<String> forwardPatch(String targetUrl, String body) {
        try {
            HttpEntity<String> entity = new HttpEntity<>(body, buildHeaders());
            ResponseEntity<String> response = restTemplate.exchange(
                    targetUrl, HttpMethod.PATCH, entity, String.class);
            return ResponseEntity.status(response.getStatusCode())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(response.getBody());
        } catch (Exception ex) {
            log.error("tasklist_proxy_failed PATCH {} error={}", targetUrl, ex.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body("{\"error\":\"" + ex.getMessage() + "\"}");
        }
    }

    private HttpHeaders buildHeaders() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(getAccessToken());
        return headers;
    }

    /** Lấy OAuth token cho Tasklist API. Local mode (token-url rỗng) → skip. */
    @SuppressWarnings("unchecked")
    private synchronized String getAccessToken() {
        if (tokenUrl == null || tokenUrl.isBlank()) {
            return "";
        }
        if (cachedToken != null && Instant.now().isBefore(tokenExpiry)) {
            return cachedToken;
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "client_credentials");
        form.add("client_id", clientId);
        form.add("client_secret", clientSecret);

        HttpEntity<MultiValueMap<String, String>> request = new HttpEntity<>(form, headers);

        try {
            ResponseEntity<Map> response = restTemplate.postForEntity(tokenUrl, request, Map.class);
            Map<String, Object> respBody = response.getBody();
            if (respBody != null) {
                cachedToken = (String) respBody.get("access_token");
                int expiresIn = (Integer) respBody.getOrDefault("expires_in", 300);
                tokenExpiry = Instant.now().plusSeconds(expiresIn - 30);
                log.info("tasklist_token_acquired expiresIn={}s", expiresIn);
            }
        } catch (Exception ex) {
            log.error("tasklist_token_failed error={}", ex.getMessage());
            throw new RuntimeException("Failed to obtain Tasklist access token", ex);
        }

        return cachedToken;
    }
}
