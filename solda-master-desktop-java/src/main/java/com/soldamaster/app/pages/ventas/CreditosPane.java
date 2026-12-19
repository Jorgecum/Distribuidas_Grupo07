package com.soldamaster.app.pages.ventas;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Ventas.VentaCreditoResponse;
import com.soldamaster.app.ui.Icons;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import com.soldamaster.app.util.Formatters;
import javafx.collections.FXCollections;
import javafx.collections.ObservableList;
import javafx.collections.transformation.FilteredList;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.ProgressIndicator;
import javafx.scene.control.TableView;
import javafx.scene.control.TextField;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

import java.math.BigDecimal;
import java.util.function.IntConsumer;

/** Ventas con cuotas pendientes de cobro. */
public final class CreditosPane extends VBox {
    private final AppContext context;
    private final IntConsumer openVenta;
    private final ObservableList<VentaCreditoResponse> creditos = FXCollections.observableArrayList();
    private final FilteredList<VentaCreditoResponse> filtered = new FilteredList<>(creditos, v -> true);
    private final TableView<VentaCreditoResponse> table;
    private final TextField busqueda = Ui.input("Buscar por comprobante o cliente…");
    private final Label count = Ui.muted("");
    private final Label pending = Ui.text("S/ 0.00", "kpi-value");
    private boolean loading;

    public CreditosPane(AppContext context, IntConsumer openVenta) {
        super(14);
        this.context = context;
        this.openVenta = openVenta;
        setPadding(new Insets(18, 20, 20, 20));

        table = buildTable();
        busqueda.textProperty().addListener((obs, old, value) -> applyFilter());
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> load());

        VBox countCard = Ui.card(Ui.muted("Créditos activos"), count);
        VBox pendingCard = Ui.card(Ui.muted("Pendiente total"), pending);
        HBox summary = new HBox(12, countCard, pendingCard);
        HBox.setHgrow(countCard, Priority.ALWAYS);
        HBox.setHgrow(pendingCard, Priority.ALWAYS);
        countCard.setMaxWidth(Double.MAX_VALUE);
        pendingCard.setMaxWidth(Double.MAX_VALUE);

        HBox header = Ui.sectionHeader("Créditos y cobranza",
                "Ventas con cuotas registradas en el sistema", refresh);
        HBox filters = new HBox(10, busqueda);
        HBox.setHgrow(busqueda, Priority.ALWAYS);

        VBox card = Ui.card(header, filters, table);
        VBox.setVgrow(table, Priority.ALWAYS);
        VBox.setVgrow(card, Priority.ALWAYS);
        getChildren().addAll(summary, card);
    }

    public void refresh() {
        load();
    }

    private TableView<VentaCreditoResponse> buildTable() {
        TableView<VentaCreditoResponse> tableView = Ui.table(filtered,
                Ui.column("Comprobante", VentaCreditoResponse::serieCorrelativa, 125),
                Ui.column("Cliente", v -> v.cliente() == null ? "—" : v.cliente().nombreRazonSocial(), 240),
                Ui.column("Total", v -> Formatters.money(v.total()), 105, Pos.CENTER_RIGHT),
                Ui.column("Pendiente", v -> Formatters.money(v.totalPendiente()), 105, Pos.CENTER_RIGHT),
                Ui.nodeColumn("Estado", v -> Ui.badge(v.estado(), Ui.toneForStatus(v.estado())), 105),
                Ui.nodeColumn("Acciones", v -> {
                    HBox actions = new HBox(2);
                    Button ver = Ui.iconButton("eye");
                    Ui.tooltip(ver, "Ver venta");
                    ver.setOnAction(event -> openVenta.accept(v.idVenta()));
                    Button cobrar = Ui.iconButton("card");
                    Ui.tooltip(cobrar, "Registrar pago");
                    cobrar.setDisable(v.totalPendiente() == null
                            || v.totalPendiente().compareTo(BigDecimal.ZERO) <= 0);
                    cobrar.setOnAction(event -> cobrar(v));
                    actions.getChildren().addAll(ver, cobrar);
                    return actions;
                }, 80));
        tableView.getColumns().get(0).setMinWidth(88);
        tableView.getColumns().get(1).setMinWidth(140);
        tableView.getColumns().get(2).setMinWidth(80);
        tableView.getColumns().get(3).setMinWidth(80);
        tableView.getColumns().get(4).setMinWidth(100);
        tableView.getColumns().get(5).setMinWidth(75);
        tableView.setRowFactory(ignored -> {
            javafx.scene.control.TableRow<VentaCreditoResponse> row = new javafx.scene.control.TableRow<>();
            row.setOnMouseClicked(event -> {
                if (event.getClickCount() == 2 && !row.isEmpty()) {
                    openVenta.accept(row.getItem().idVenta());
                }
            });
            return row;
        });
        return tableView;
    }

    private void cobrar(VentaCreditoResponse credito) {
        Async.supply(() -> context.sales().byId(credito.idVenta()),
                venta -> PaymentDialog.show(context, venta, credito.totalPendiente(), this::load),
                error -> context.navigator().toast(
                        error instanceof ApiException api ? api.getMessage() : "No se pudo abrir la venta.", true));
    }

    private void load() {
        if (loading) {
            return;
        }
        loading = true;
        table.setPlaceholder(new ProgressIndicator());
        Async.supply(context.sales()::creditos,
                data -> {
                    loading = false;
                    creditos.setAll(data);
                    BigDecimal total = data.stream()
                            .map(v -> v.totalPendiente() == null ? BigDecimal.ZERO : v.totalPendiente())
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    pending.setText(Formatters.money(total));
                    count.setText(data.size() + (data.size() == 1 ? " venta" : " ventas"));
                    table.setPlaceholder(Ui.emptyState("check", "Sin créditos pendientes",
                            "Todas las ventas a crédito están al día."));
                },
                error -> {
                    loading = false;
                    table.setPlaceholder(Ui.emptyState("alert", "No se pudieron cargar los créditos",
                            error instanceof ApiException api ? api.getMessage() : "Inténtalo de nuevo."));
                });
    }

    private void applyFilter() {
        String term = busqueda.getText() == null ? "" : busqueda.getText().trim().toLowerCase();
        filtered.setPredicate(v -> term.isBlank()
                || (v.serieCorrelativa() != null && v.serieCorrelativa().toLowerCase().contains(term))
                || (v.cliente() != null && v.cliente().nombreRazonSocial() != null
                && v.cliente().nombreRazonSocial().toLowerCase().contains(term)));
    }
}
