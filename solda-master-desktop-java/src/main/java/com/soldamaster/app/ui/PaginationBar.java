package com.soldamaster.app.ui;

import com.soldamaster.app.util.Formatters;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;

import java.util.function.IntConsumer;

/** Barra inferior para listados paginados de Spring Data. */
public final class PaginationBar extends HBox {
    private final Label info = Ui.muted("");
    private final Button previous = Ui.secondary("Anterior");
    private final Button next = Ui.secondary("Siguiente");
    private IntConsumer onPage;
    private int page;

    public PaginationBar() {
        super(10);
        setAlignment(Pos.CENTER_LEFT);
        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);
        getChildren().addAll(info, spacer, previous, next);
        previous.setOnAction(event -> go(page - 1));
        next.setOnAction(event -> go(page + 1));
    }

    public PaginationBar onPage(IntConsumer action) {
        this.onPage = action;
        return this;
    }

    public void update(int page, int totalPages, long totalElements) {
        this.page = page;
        int pages = Math.max(1, totalPages);
        info.setText("Página " + (page + 1) + " de " + pages + "  ·  " + Formatters.number(totalElements)
                + " registros");
        previous.setDisable(page <= 0);
        next.setDisable(page + 1 >= pages);
    }

    private void go(int target) {
        if (onPage != null && target >= 0) {
            onPage.accept(target);
        }
    }
}
