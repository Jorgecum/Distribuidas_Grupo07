package com.soldamaster.app.api;

/** Error uniforme del cliente. */
public class ApiException extends RuntimeException {
    private final int status;
    private final String path;
    private final boolean sessionExpired;

    public ApiException(String message, int status, String path) {
        this(message, status, path, false);
    }

    public ApiException(String message, int status, String path, boolean sessionExpired) {
        super(message);
        this.status = status;
        this.path = path;
        this.sessionExpired = sessionExpired;
    }

    public int status() {
        return status;
    }

    public String path() {
        return path;
    }

    public boolean isSessionExpired() {
        return sessionExpired;
    }

    public boolean isConnectionError() {
        return status == 0;
    }
}
