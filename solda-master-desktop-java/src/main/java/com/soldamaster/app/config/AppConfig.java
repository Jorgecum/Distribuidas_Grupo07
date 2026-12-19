package com.soldamaster.app.config;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

/**
 * Preferencias locales del cliente. La URL del backend se puede cambiar desde
 * la pantalla de login y se conserva entre ejecuciones.
 */
public final class AppConfig {
    public static final String DEFAULT_BASE_URL = "http://localhost:8080";

    private static final Path CONFIG_DIR = Path.of(System.getProperty("user.home"), ".solda-master");
    private static final Path CONFIG_FILE = CONFIG_DIR.resolve("config.properties");

    private final Properties properties = new Properties();

    public AppConfig() {
        load();
    }

    private void load() {
        if (!Files.exists(CONFIG_FILE)) {
            properties.setProperty("api.baseUrl", DEFAULT_BASE_URL);
            return;
        }
        try (InputStream in = Files.newInputStream(CONFIG_FILE)) {
            properties.load(in);
        } catch (IOException ignored) {
            properties.setProperty("api.baseUrl", DEFAULT_BASE_URL);
        }
        if (baseUrl().isBlank()) {
            properties.setProperty("api.baseUrl", DEFAULT_BASE_URL);
        }
    }

    public String baseUrl() {
        return properties.getProperty("api.baseUrl", DEFAULT_BASE_URL).trim();
    }

    public void setBaseUrl(String value) {
        String normalized = value == null ? "" : value.trim();
        while (normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        if (normalized.isBlank()) {
            normalized = DEFAULT_BASE_URL;
        }
        properties.setProperty("api.baseUrl", normalized);
        save();
    }

    private void save() {
        try {
            Files.createDirectories(CONFIG_DIR);
            try (OutputStream out = Files.newOutputStream(CONFIG_FILE)) {
                properties.store(out, "Solda Master Desktop");
            }
        } catch (IOException ignored) {
            // La app sigue funcionando aunque no se pueda persistir la preferencia.
        }
    }
}
