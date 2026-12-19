package com.soldamaster.app.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.soldamaster.app.config.AppConfig;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Cliente HTTP para la API REST de Solda Master.
 * La API nueva exige JWT en todas las rutas salvo /auth/login.
 */
public final class ApiClient {
    private static final Duration TIMEOUT = Duration.ofSeconds(20);
    private static final Duration PROBE_TIMEOUT = Duration.ofSeconds(8);

    private final AppConfig config;
    private final HttpClient http;
    private final ObjectMapper mapper;
    private final AtomicBoolean expiredNotified = new AtomicBoolean(false);

    private String token;
    private Runnable sessionExpiredHandler;

    public ApiClient(AppConfig config) {
        this(config, null);
    }

    public ApiClient(AppConfig config, String token) {
        this.config = config;
        this.token = token;
        this.http = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(8))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
        this.mapper = new ObjectMapper()
                .registerModule(new JavaTimeModule())
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }

    public String baseUrl() {
        return config.baseUrl();
    }

    public ObjectMapper mapper() {
        return mapper;
    }

    public void setToken(String token) {
        this.token = token;
        expiredNotified.set(false);
    }

    public void setSessionExpiredHandler(Runnable handler) {
        this.sessionExpiredHandler = handler;
    }

    public <T> T get(String path, Map<String, ?> query, TypeReference<T> type) {
        return send("GET", path, query, null, type);
    }

    public <T> T post(String path, Object body, TypeReference<T> type) {
        return send("POST", path, Map.of(), body, type);
    }

    public <T> T put(String path, Object body, TypeReference<T> type) {
        return send("PUT", path, Map.of(), body, type);
    }

    public <T> T patch(String path, Object body, TypeReference<T> type) {
        return send("PATCH", path, Map.of(), body, type);
    }

    private <T> T send(String method, String path, Map<String, ?> query, Object body, TypeReference<T> type) {
        boolean loginRequest = path != null && path.startsWith("/auth/login");
        URI uri = buildUri(path, query);
        HttpRequest.Builder builder = HttpRequest.newBuilder(uri)
                .timeout(TIMEOUT)
                .header("Accept", "application/json");
        if (!loginRequest && token != null && !token.isBlank()) {
            builder.header("Authorization", "Bearer " + token);
        }
        if (body != null) {
            try {
                String json = mapper.writeValueAsString(body);
                builder.header("Content-Type", "application/json")
                        .method(method, HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8));
            } catch (IOException e) {
                throw new ApiException("No se pudo preparar la solicitud.", 0, path);
            }
        } else {
            builder.method(method, HttpRequest.BodyPublishers.noBody());
        }

        HttpResponse<String> response;
        try {
            response = http.send(builder.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        } catch (java.net.http.HttpTimeoutException e) {
            throw new ApiException("Tiempo de espera agotado. Comprueba la conexión con el servidor.", 0, path);
        } catch (IOException e) {
            throw new ApiException("No se pudo conectar con el servidor. Verifica la URL y la red.", 0, path);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException("La operación fue interrumpida.", 0, path);
        }

        int status = response.statusCode();
        if (status >= 200 && status < 300) {
            if (type == null || response.body() == null || response.body().isBlank()) {
                return null;
            }
            try {
                return mapper.readValue(response.body(), type);
            } catch (IOException e) {
                throw new ApiException("El servidor devolvió una respuesta inesperada.", status, path);
            }
        }

        if (status == 401 || status == 403) {
            if (loginRequest) {
                throw new ApiException("Usuario o contraseña incorrectos.", status, path);
            }
            if (!tokenStillValid()) {
                notifySessionExpired();
                throw new ApiException(
                        "Tu sesión expiró o no es válida. Inicia sesión de nuevo.",
                        status, path, true);
            }
            // 403 con token válido: el backend enmascara errores de negocio.
            throw new ApiException(
                    "No se pudo completar la operación. Revisa los datos e inténtalo de nuevo.",
                    status, path);
        }

        String serverMessage = extractMessage(response.body());
        if (status >= 500) {
            throw new ApiException(
                    serverMessage != null ? serverMessage : "El servidor no pudo completar la operación. Inténtalo de nuevo.",
                    status, path);
        }
        if (status == 404) {
            throw new ApiException(
                    serverMessage != null ? serverMessage : "No se encontró el recurso solicitado.",
                    status, path);
        }
        throw new ApiException(
                serverMessage != null ? serverMessage : "Revisa los datos enviados e inténtalo de nuevo.",
                status, path);
    }

    private String extractMessage(String body) {
        if (body == null || body.isBlank()) {
            return null;
        }
        try {
            var node = mapper.readTree(body);
            if (node.hasNonNull("message")) {
                String msg = node.get("message").asText();
                return msg.isBlank() ? null : msg;
            }
        } catch (IOException ignored) {
        }
        return null;
    }

    /**
     * Muchos errores de negocio vuelven como 403 porque el error dispatch pasa
     * otra vez por Spring Security. Se comprueba el token contra un endpoint
     * autenticado antes de decidir si la sesión expiró.
     */
    private boolean tokenStillValid() {
        if (token == null || token.isBlank()) {
            return false;
        }
        try {
            HttpRequest probe = HttpRequest.newBuilder(URI.create(config.baseUrl() + "/categoria"))
                    .timeout(PROBE_TIMEOUT)
                    .header("Authorization", "Bearer " + token)
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<Void> response = http.send(probe, HttpResponse.BodyHandlers.discarding());
            int status = response.statusCode();
            return status != 401 && status != 403;
        } catch (IOException e) {
            return false;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    private void notifySessionExpired() {
        if (expiredNotified.compareAndSet(false, true) && sessionExpiredHandler != null) {
            sessionExpiredHandler.run();
        }
    }

    private URI buildUri(String path, Map<String, ?> query) {
        StringBuilder url = new StringBuilder(config.baseUrl());
        if (!path.startsWith("/")) {
            url.append('/');
        }
        url.append(path);

        Map<String, String> params = new LinkedHashMap<>();
        if (query != null) {
            query.forEach((key, value) -> {
                if (value == null) {
                    return;
                }
                String text = String.valueOf(value);
                if (text.isBlank()) {
                    return;
                }
                params.put(key, text);
            });
        }
        if (!params.isEmpty()) {
            url.append('?');
            boolean first = true;
            for (Map.Entry<String, String> entry : params.entrySet()) {
                if (!first) {
                    url.append('&');
                }
                first = false;
                url.append(URLEncoder.encode(entry.getKey(), StandardCharsets.UTF_8))
                        .append('=')
                        .append(URLEncoder.encode(entry.getValue(), StandardCharsets.UTF_8));
            }
        }
        return URI.create(url.toString());
    }
}
