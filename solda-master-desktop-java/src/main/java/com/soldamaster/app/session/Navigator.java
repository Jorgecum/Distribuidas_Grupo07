package com.soldamaster.app.session;

import javafx.stage.Window;

/** Acciones de navegación que las páginas pueden solicitar al shell. */
public interface Navigator {
    void navigate(NavSection section);

    void openPos();

    void openVenta(int idVenta);

    void openOrden(int idOrden);

    void openCompra(int idCompra);

    void toast(String message, boolean error);

    void refreshAll();

    Window ownerWindow();
}
