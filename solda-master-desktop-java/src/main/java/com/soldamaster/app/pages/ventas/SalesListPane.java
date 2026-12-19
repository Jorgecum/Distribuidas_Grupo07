package com.soldamaster.app.pages.ventas;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Ventas.CuotaResponse;
import com.soldamaster.app.model.Ventas.DetalleVentaResponse;
import com.soldamaster.app.model.Ventas.VentaResponse;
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
import javafx.scene.control.ScrollPane;
import javafx.scene.control.TableView;
import javafx.scene.control.TextField;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;

import java.math.BigDecimal;
import java.util.List;

/** Listado y detalle de ventas. */
public final class SalesListPane extends BorderPane {
    private final AppContext context;
    private final ObservableList<VentaResponse> ventas = FXCollections.observableArrayList();
    private final FilteredList<VentaResponse> filtered = new FilteredList<>(ventas, v -> true);
    private final TextField busqueda = Ui.input("Buscar por comprobante o cliente…");
    private final StackPane center = new StackPane();
    private final TableView<VentaResponse> table;
    private final PaginationInfo info = new PaginationInfo();
    private final VBox listView;
    private boolean loading;

    public SalesListPane(AppContext context) {
        this.context = context;
        this.table = buildTable();
        this.listView = buildListView();
        setCenter(center);
        busqueda.textProperty().addListener((obs, old, value) -> applyFilter());
        showList();
        setPadding(new Insets(18, 20, 20, 20));
        load();
    }

    public void refresh() {
        load();
    }

    public void openDetail(int idVenta) {
        showDetailLoading(idVenta);
    }

    private void load() {
        if (loading) {
            return;
        }
        loading = true;
        Async.supply(() -> context.sales().all(),
                data -> {
                    loading = false;
                    ventas.setAll(data);
                    info.update("" + data.size(), "ventas");
                },
                error -> {
                    loading = false;
                    showListError(error);
                });
    }

    private TableView<VentaResponse> buildTable() {
        TableView<VentaResponse> tableView = Ui.table(filtered,
                Ui.column("Comprobante", VentaResponse::serieCorrelativa, 130),
                Ui.column("Cliente", v -> v.idCliente() == null ? "—" : v.idCliente().nombreRazonSocial(), 230),
                Ui.column("Fecha", v -> Formatters.dateTimeShort(v.fechaEmision()), 115),
                Ui.column("Tipo", v -> v.tipoComprobante(), 85),
                Ui.nodeColumn("Estado", v -> Ui.badge(
                        v.idEstadoVenta() == null ? "—" : v.idEstadoVenta().nombre(),
                        Ui.toneForStatus(v.idEstadoVenta() == null ? "" : v.idEstadoVenta().nombre())), 105),
                Ui.column("Total", v -> Formatters.money(v.total()), 105, Pos.CENTER_RIGHT),
                Ui.nodeColumn("", v -> {
                    Button view = Ui.iconButton("eye");
                    Ui.tooltip(view, "Ver detalle de la venta");
                    view.setOnAction(event -> openDetail(v.idVenta()));
                    return view;
                }, 46));
        tableView.getColumns().get(0).setMinWidth(105);
        tableView.getColumns().get(1).setMinWidth(140);
        tableView.getColumns().get(2).setMinWidth(110);
        tableView.getColumns().get(3).setMinWidth(62);
        tableView.getColumns().get(4).setMinWidth(100);
        tableView.getColumns().get(5).setMinWidth(80);
        tableView.getColumns().get(6).setMinWidth(42);
        tableView.setRowFactory(ignored -> {
            javafx.scene.control.TableRow<VentaResponse> row = new javafx.scene.control.TableRow<>();
            row.setOnMouseClicked(event -> {
                if (event.getClickCount() == 2 && !row.isEmpty()) {
                    openDetail(row.getItem().idVenta());
                }
            });
            return row;
        });
        return tableView;
    }

    private VBox buildListView() {
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> load());
        HBox header = Ui.sectionHeader("Historial de ventas",
                "Comprobantes emitidos, contado y crédito", refresh);
        HBox filters = new HBox(10, busqueda, info.node());
        HBox.setHgrow(busqueda, Priority.ALWAYS);
        info.node().setAlignment(Pos.CENTER_RIGHT);

        VBox card = Ui.card(header, filters, table);
        VBox.setVgrow(table, Priority.ALWAYS);
        VBox page = new VBox(14, card);
        VBox.setVgrow(card, Priority.ALWAYS);
        return page;
    }

    private void showList() {
        center.getChildren().setAll(listView);
    }

    private void applyFilter() {
        String term = busqueda.getText() == null ? "" : busqueda.getText().trim().toLowerCase();
        filtered.setPredicate(v -> term.isBlank()
                || (v.serieCorrelativa() != null && v.serieCorrelativa().toLowerCase().contains(term))
                || (v.idCliente() != null && v.idCliente().nombreRazonSocial() != null
                && v.idCliente().nombreRazonSocial().toLowerCase().contains(term)));
    }

    private void showListError(Throwable error) {
        VBox box = new VBox(10, Icons.icon("alert", 26, "#B91C1C"),
                Ui.headline("No se pudieron cargar las ventas"),
                Ui.wrap(Ui.muted(error instanceof ApiException api ? api.getMessage() : "Inténtalo de nuevo.")));
        box.setAlignment(Pos.CENTER);
        box.setPadding(new Insets(80));
        Button retry = Ui.secondary("Reintentar", "refresh");
        retry.setOnAction(event -> load());
        box.getChildren().add(retry);
        center.getChildren().setAll(box);
    }

    private void showDetailLoading(int idVenta) {
        center.getChildren().setAll(new VBox(12, new ProgressIndicator()) {{
            setAlignment(Pos.CENTER);
            setPadding(new Insets(90));
        }});
        Async.supply(() -> new DetailData(context.sales().byId(idVenta),
                        context.sales().cuotasPorVenta(idVenta)),
                data -> showDetail(data),
                error -> {
                    VBox box = new VBox(10, Ui.headline("No se pudo abrir la venta"),
                            Ui.wrap(Ui.muted(error instanceof ApiException api ? api.getMessage() : "Inténtalo de nuevo.")));
                    box.setAlignment(Pos.CENTER);
                    Button back = Ui.secondary("Volver al listado", "back");
                    back.setOnAction(event -> showList());
                    box.getChildren().add(back);
                    box.setPadding(new Insets(80));
                    center.getChildren().setAll(box);
                });
    }

    private record DetailData(VentaResponse venta, List<CuotaResponse> cuotas) {
    }

    private void showDetail(DetailData data) {
        VentaResponse venta = data.venta();
        Button back = Ui.ghost("Volver al listado", "back");
        back.setOnAction(event -> showList());

        Label state = Ui.badge(venta.idEstadoVenta() == null ? "—" : venta.idEstadoVenta().nombre(),
                Ui.toneForStatus(venta.idEstadoVenta() == null ? "" : venta.idEstadoVenta().nombre()));
        Label title = Ui.text("Comprobante " + safe(venta.serieCorrelativa()), "text-headline");
        Label subtitle = Ui.muted(Formatters.dateTime(venta.fechaEmision()) + "  ·  " + safe(venta.tipoComprobante()));
        HBox header = new HBox(10, new VBox(2, title, subtitle), state);
        header.setAlignment(Pos.CENTER_LEFT);

        HBox top = new HBox(12, back, Ui.spacer(), header);
        top.setAlignment(Pos.CENTER_LEFT);

        VBox infoCard = Ui.card(Ui.sectionHeader("Datos de la venta", null),
                infoRow("Cliente", venta.idCliente() == null ? "—" : venta.idCliente().nombreRazonSocial()),
                infoRow("Documento", venta.idCliente() == null ? "—" : safe(venta.idCliente().numeroDocumento())),
                infoRow("Vendedor", venta.idUsuario() == null ? "—" : safe(venta.idUsuario().usuario())),
                infoRow("Fecha", Formatters.dateTime(venta.fechaEmision())));

        TableView<DetalleVentaResponse> items = Ui.table(
                FXCollections.observableArrayList(venta.detallesVentasList() == null
                        ? List.<DetalleVentaResponse>of() : venta.detallesVentasList()),
                Ui.column("Producto", d -> d.idProducto() == null ? "—" : d.idProducto().nombreDescripcion(), 300),
                Ui.column("Cantidad", d -> String.valueOf(d.cantidad()), 80, Pos.CENTER_RIGHT),
                Ui.column("P. unitario", d -> Formatters.money(d.precioUnitario()), 110, Pos.CENTER_RIGHT),
                Ui.column("Descuento", d -> Formatters.money(d.descuentoProducto()), 100, Pos.CENTER_RIGHT),
                Ui.column("Subtotal", d -> Formatters.money(d.subTotal()), 110, Pos.CENTER_RIGHT));
        items.setPrefHeight(230);
        items.setMaxHeight(230);
        items.getColumns().get(1).setMinWidth(72);
        items.setPlaceholder(Ui.emptyState("package", "Sin detalle", "El servidor no devolvió los ítems de esta venta."));

        VBox itemsCard = Ui.card(Ui.sectionHeader("Productos", "Detalle del comprobante"), items);

        BigDecimal descuento = venta.descuentoGlobal() == null ? BigDecimal.ZERO : venta.descuentoGlobal();
        BigDecimal base = venta.subtotal() == null ? BigDecimal.ZERO : venta.subtotal().subtract(descuento).max(BigDecimal.ZERO);
        BigDecimal igv = venta.total() == null ? BigDecimal.ZERO
                : venta.total().subtract(base).max(BigDecimal.ZERO).setScale(2, java.math.RoundingMode.HALF_UP);

        VBox totals = Ui.card(Ui.sectionHeader("Resumen", null),
                infoRow("Subtotal", Formatters.money(venta.subtotal())),
                infoRow("Descuento global", "- " + Formatters.money(descuento)),
                infoRow("Base imponible", Formatters.money(base)),
                infoRow("IGV (18%)", Formatters.money(igv)),
                Ui.divider(),
                infoRowBig("Total", Formatters.money(venta.total())));

        BigDecimal pendiente = (data.cuotas() == null ? List.<CuotaResponse>of() : data.cuotas()).stream()
                .map(c -> c.montoPendiente() == null ? BigDecimal.ZERO : c.montoPendiente())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        VBox cuotasCard;
        if (data.cuotas() == null || data.cuotas().isEmpty()) {
            cuotasCard = Ui.card(Ui.sectionHeader("Cuotas", null),
                    Ui.emptyState("check", "Venta al contado",
                            "Esta venta no tiene cuotas registradas."));
        } else {
            TableView<CuotaResponse> cuotas = Ui.table(FXCollections.observableArrayList(data.cuotas()),
                    Ui.column("N°", c -> String.valueOf(c.numeroCuota()), 55, Pos.CENTER_RIGHT),
                    Ui.column("Vence", c -> Formatters.date(c.fechaVencimiento()), 110),
                    Ui.column("Monto", c -> Formatters.money(c.monto()), 100, Pos.CENTER_RIGHT),
                    Ui.column("Pagado", c -> Formatters.money(c.montoPagado()), 100, Pos.CENTER_RIGHT),
                    Ui.column("Pendiente", c -> Formatters.money(c.montoPendiente()), 100, Pos.CENTER_RIGHT),
                    Ui.nodeColumn("Estado", c -> Ui.badge(
                            c.idEstadoCuota() == null ? "—" : c.idEstadoCuota().nombre(),
                            Ui.toneForStatus(c.idEstadoCuota() == null ? "" : c.idEstadoCuota().nombre())), 100));
            cuotas.setPrefHeight(200);
            cuotas.setMaxHeight(200);
            Button pagar = Ui.primary("Registrar pago", "card");
            pagar.setDisable(pendiente.compareTo(BigDecimal.ZERO) <= 0);
            pagar.setOnAction(event -> PaymentDialog.show(context, venta, pendiente,
                    () -> showDetailLoading(venta.idVenta())));
            VBox.setMargin(pagar, new Insets(4, 0, 0, 0));
            cuotasCard = Ui.card(Ui.sectionHeader("Cuotas",
                    "Pendiente total: " + Formatters.money(pendiente), pagar), cuotas);
        }

        VBox content = new VBox(14, top, infoCard, itemsCard, totals, cuotasCard);
        content.setPadding(new Insets(0));
        ScrollPane scroll = Ui.scroll(content);
        center.getChildren().setAll(scroll);
        table.refresh();
    }

    private HBox infoRow(String label, String value) {
        Label left = Ui.muted(label);
        left.setMinWidth(110);
        Label right = Ui.text(value == null ? "—" : value, "text-body");
        right.setWrapText(true);
        right.setMaxWidth(Double.MAX_VALUE);
        right.setAlignment(Pos.CENTER_RIGHT);
        HBox.setHgrow(right, Priority.ALWAYS);
        HBox row = new HBox(10, left, right);
        row.setAlignment(Pos.CENTER_LEFT);
        return row;
    }

    private HBox infoRowBig(String label, String value) {
        Label left = Ui.text(label, "text-section");
        Label right = Ui.text(value, "kpi-value");
        HBox row = new HBox(10, left, Ui.spacer(), right);
        row.setAlignment(Pos.CENTER_LEFT);
        return row;
    }

    private String safe(String value) {
        return value == null || value.isBlank() ? "—" : value;
    }

    /** Texto compacto de conteo del listado. */
    private static final class PaginationInfo {
        private final Label label = Ui.muted("");

        Label node() {
            return label;
        }

        void update(String value, String unit) {
            label.setText(value + " " + unit);
        }
    }
}
