package com.soldamaster.app.pages;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.pages.ventas.CreditosPane;
import com.soldamaster.app.pages.ventas.PagosPane;
import com.soldamaster.app.pages.ventas.PosPane;
import com.soldamaster.app.pages.ventas.SalesListPane;
import com.soldamaster.app.ui.AppPage;
import com.soldamaster.app.ui.Ui;
import javafx.scene.Node;
import javafx.scene.control.Tab;
import javafx.scene.control.TabPane;
import javafx.scene.layout.BorderPane;

/** Ventas: POS, historial, créditos y cobranza. */
public final class VentasPage implements AppPage {
    private final AppContext context;
    private final BorderPane root = new BorderPane();
    private final TabPane tabs = new TabPane();
    private PosPane pos;
    private SalesListPane sales;
    private CreditosPane creditos;
    private PagosPane pagos;

    public VentasPage(AppContext context) {
        this.context = context;
        final Runnable refreshSales = () -> {
            sales.refresh();
            creditos.refresh();
            pagos.refresh();
        };
        pos = new PosPane(context, refreshSales);
        sales = new SalesListPane(context);
        creditos = new CreditosPane(context, id -> openVenta(id));
        pagos = new PagosPane(context);

        tabs.setTabClosingPolicy(TabPane.TabClosingPolicy.UNAVAILABLE);
        tabs.getTabs().addAll(
                tab("Punto de venta", pos),
                tab("Ventas", sales),
                tab("Créditos", creditos),
                tab("Pagos y cuotas", pagos));
        tabs.getSelectionModel().selectedIndexProperty().addListener((obs, old, index) -> {
            if (index == null) {
                return;
            }
            if (index.intValue() == 1) {
                sales.refresh();
            } else if (index.intValue() == 2) {
                creditos.refresh();
            } else if (index.intValue() == 3) {
                pagos.refresh();
            } else if (index.intValue() == 0) {
                pos.refresh();
            }
        });
        root.setCenter(tabs);    }

    private Tab tab(String title, Node content) {
        Tab tab = new Tab(title);
        tab.setContent(content);
        return tab;
    }

    @Override
    public Node view() {
        return root;
    }

    @Override
    public void onShow() {
        int index = tabs.getSelectionModel().getSelectedIndex();
        if (index == 1) {
            sales.refresh();
        } else if (index == 2) {
            creditos.refresh();
        } else if (index == 3) {
            pagos.refresh();
        } else {
            pos.refresh();
        }
    }

    public void openVenta(int id) {
        tabs.getSelectionModel().select(1);
        sales.openDetail(id);
    }

    public void openPos() {
        tabs.getSelectionModel().select(0);
    }
}
