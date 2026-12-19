package com.soldamaster.app.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

/** Forma real de Spring Data Page&lt;T&gt;. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record PageResponse<T>(
        List<T> content,
        long totalElements,
        int totalPages,
        int size,
        int number,
        int numberOfElements,
        boolean first,
        boolean last,
        boolean empty
) {
    public boolean hasNext() {
        return number + 1 < totalPages;
    }

    public boolean hasPrevious() {
        return number > 0;
    }
}
