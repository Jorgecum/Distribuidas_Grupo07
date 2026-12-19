package com.soldamaster.app.pages.ventas;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Ventas.CuotaResponse;
import com.soldamaster.app.model.Ventas.PagoResponse;
import com.soldamaster.app.ui.Icons;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import com.soldamaster.app.util.Formatters;
import javafx.collections.FXCollections;
import javafx.collections.ObservableList;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.ProgressIndicator;
import javafx.scene.control.TableView;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;

import java.math.BigDecimal;
import java.util.List;

/** Cuotas por cobrar e historial de pagos. */
public final class PagosPane extends VBox {
    private final AppContext context;
    private final StackPane content = new StackPane();
    private final ObservableList<CuotaResponse> cuotas = FXCollections.observableArrayList();
    private final ObservableList<PagoResponse> pagos = FXCollections.observableArrayList();
    private final TableView<CuotaResponse> cuotasTable;
    private final TableView<PagoResponse> pagosTable;
    private final Button porCobrar = Ui.secondary("Cuotas por cobrar");
    private final Button historial = Ui.secondary("Historial de pagos");
    private boolean showCuotas = true;
    private boolean loading;

    public PagosPane(AppContext context) {
        super(14);
        this.context = context;
        setPadding(new Insets(18, 20, 20, 20));

        cuotasTable = buildCuotasTable();
        pagosTable = buildPagosTable();
        porCobrar.setOnAction(event -> {
            showCuotas = true;
            updateSwitch();
            load();
        });
        historial.setOnAction(event -> {
            showCuotas = false;
            updateSwitch();
            load();
        });
        updateSwitch();

        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> load());
        HBox header = Ui.sectionHeader("Pagos y cuotas",
                "Cobranza de créditos e historial de pagos registrados", refresh);
        HBox switchRow = new HBox(8, porCobrar, historial);
        switchRow.setAlignment(Pos.CENTER_LEFT);
        VBox card = Ui.card(header, switchRow, content);
        VBox.setVgrow(content, Priority.ALWAYS);
        VBox.setVgrow(card, Priority.ALWAYS);
        getChildren().add(card);
        content.getChildren().add(new ProgressIndicator());
    }

    public void refresh() {
        load();
    }

    private void updateSwitch() {
        porCobrar.getStyleClass().removeAll("btn-primary", "btn-secondary");
        historial.getStyleClass().removeAll("btn-primary", "btn-secondary");
        porCobrar.getStyleClass().add(showCuotas ? "btn-primary" : "btn-secondary");
        historial.getStyleClass().add(showCuotas ? "btn-secondary" : "btn-primary");
    }

    private TableView<CuotaResponse> buildCuotasTable() {
        TableView<CuotaResponse> table = Ui.table(cuotas,
                Ui.column("Comprobante", c -> c.idVenta() == null ? "—" : c.idVenta().serieCorrelativa(), 125),
                Ui.column("Cliente", c -> c.idVenta() == null || c.idVenta().idCliente() == null
                        ? "—" : c.idVenta().idCliente().nombreRazonSocial(), 210),
                Ui.column("N°", c -> String.valueOf(c.numeroCuota()), 55, Pos.CENTER_RIGHT),
                Ui.column("Vence", c -> Formatters.dateCompact(c.fechaVencimiento()), 85),
                Ui.column("Monto", c -> Formatters.money(c.monto()), 95, Pos.CENTER_RIGHT),
                Ui.column("Pendiente", c -> Formatters.money(c.montoPendiente()), 95, Pos.CENTER_RIGHT),
                Ui.nodeColumn("Estado", c -> Ui.badge(
                        c.idEstadoCuota() == null ? "—" : c.idEstadoCuota().nombre(),
                        Ui.toneForStatus(c.idEstadoCuota() == null ? "" : c.idEstadoCuota().nombre())), 100),
                Ui.nodeColumn("", c -> {
                    Button cobrar = Ui.iconButton("card");
                    Ui.tooltip(cobrar, "Cobrar cuota");
                    cobrar.setDisable(c.idVenta() == null || c.montoPendiente() == null
                            || c.montoPendiente().compareTo(BigDecimal.ZERO) <= 0);
                    cobrar.setOnAction(event -> cobrar(c));
                    return cobrar;
                }, 48));
        table.getColumns().get(0).setMinWidth(100);
        table.getColumns().get(1).setMinWidth(125);
        table.getColumns().get(2).setMinWidth(50);
        table.getColumns().get(3).setMinWidth(80);
        table.getColumns().get(4).setMinWidth(85);
        table.getColumns().get(5).setMinWidth(85);
        table.getColumns().get(6).setMinWidth(100);
        table.getColumns().get(7).setMinWidth(44);
        table.setPlaceholder(Ui.emptyState("check", "Sin cuotas pendientes",
                "No hay cuotas en estado por cobrar."));
        return table;
    }

    private TableView<PagoResponse> buildPagosTable() {
        TableView<PagoResponse> table = Ui.table(pagos,
                Ui.column("Fecha", p -> Formatters.dateTimeShort(p.fecha()), 110),
                Ui.column("Comprobante", p -> p.idVenta() == null ? "—" : p.idVenta().serieCorrelativa(), 110),
                Ui.column("Cliente", p -> p.idVenta() == null || p.idVenta().idCliente() == null
                        ? "—" : p.idVenta().idCliente().nombreRazonSocial(), 220),
                Ui.column("Método", p -> p.idMetodoPago() == null ? "—" : p.idMetodoPago().nombre(), 100),
                Ui.column("Referencia", p -> p.referenciaPago(), 150),
                Ui.column("Monto", p -> Formatters.money(p.montoTotal()), 95, Pos.CENTER_RIGHT));
        table.getColumns().get(0).setMinWidth(95);
        table.getColumns().get(1).setMinWidth(85);
        table.getColumns().get(2).setMinWidth(130);
        table.getColumns().get(3).setMinWidth(75);
        table.getColumns().get(4).setMinWidth(100);
        table.getColumns().get(5).setMinWidth(75);
        table.setPlaceholder(Ui.emptyState("card", "Sin pagos registrados",
                "Los cobros que registres aparecerán aquí."));
        return table;
    }

    private void cobrar(CuotaResponse cuota) {
        Async.supply(() -> context.sales().byId(cuota.idVenta().idVenta()),
                venta -> PaymentDialog.show(context, venta, cuota.montoPendiente(), this::load),
                error -> context.navigator().toast(
                        error instanceof ApiException api ? api.getMessage() : "No se pudo abrir la venta.", true));
    }

    private void load() {
        if (loading) {
            return;
        }
        loading = true;
        content.getChildren().setAll(new ProgressIndicator());
        if (showCuotas) {
            Async.supply(context.sales()::cuotasPorCobrar,
                    data -> {
                        loading = false;
                        cuotas.setAll(data);
                        content.getChildren().setAll(cuotasTable);
                    },
                    error -> {
                        loading = false;
                        content.getChildren().setAll(errorView(error, "No se pudieron cargar las cuotas"));
                    });
        } else {
            Async.supply(context.sales()::pagos,
                    data -> {
                        loading = false;
                        pagos.setAll(data);
                        content.getChildren().setAll(pagosTable);
                    },
                    error -> {
                        loading = false;
                        content.getChildren().setAll(errorView(error, "No se pudo cargar el historial"));
                    });
        }
    }

    private Node errorView(Throwable error, String title) {
        VBox box = new VBox(10, Icons.icon("alert", 26, "#B91C1C"),
                Ui.headline(title),
                Ui.wrap(Ui.muted(error instanceof ApiException api ? api.getMessage() : "Inténtalo de nuevo.")));
        box.setAlignment(Pos.CENTER);
        box.setPadding(new Insets(50));
        Button retry = Ui.secondary("Reintentar", "refresh");
        retry.setOnAction(event -> load());
        box.getChildren().add(retry);
        return box;
    }
}
