package com.soldamaster.app.util;

import javafx.application.Platform;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;
import java.util.function.Supplier;

/** Ejecuta llamadas HTTP fuera del hilo de JavaFX y devuelve el resultado en el hilo UI. */
public final class Async {
    private static final ExecutorService POOL = Executors.newFixedThreadPool(10, new ThreadFactory() {
        private final AtomicInteger counter = new AtomicInteger();

        @Override
        public Thread newThread(Runnable runnable) {
            Thread thread = new Thread(runnable, "solda-api-" + counter.incrementAndGet());
            thread.setDaemon(true);
            return thread;
        }
    });

    private Async() {
    }

    public static <T> void supply(Supplier<T> work, Consumer<T> onSuccess, Consumer<Throwable> onError) {
        POOL.submit(() -> {
            try {
                T value = work.get();
                if (onSuccess != null) {
                    Platform.runLater(() -> onSuccess.accept(value));
                }
            } catch (Throwable error) {
                if (onError != null) {
                    Platform.runLater(() -> onError.accept(error));
                }
            }
        });
    }

    public static void run(Runnable work, Runnable onSuccess, Consumer<Throwable> onError) {
        supply(() -> {
            work.run();
            return Boolean.TRUE;
        }, ignored -> {
            if (onSuccess != null) {
                onSuccess.run();
            }
        }, onError);
    }
}
