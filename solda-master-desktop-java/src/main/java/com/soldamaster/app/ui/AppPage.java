package com.soldamaster.app.ui;

import javafx.scene.Node;

/** Contrato mínimo de una pantalla de primer nivel. */
public interface AppPage {
    Node view();

    default void onShow() {
    }
}
