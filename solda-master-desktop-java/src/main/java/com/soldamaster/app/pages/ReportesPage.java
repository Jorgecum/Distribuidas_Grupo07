package com.soldamaster.app.pages;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Dashboard.ReporteCompraDTO;
import com.soldamaster.app.model.Dashboard.ReporteVentaDTO;
import com.soldamaster.app.model.Entidades.EntidadResponse;
import com.soldamaster.app.model.Compras.CompraResponse;
import com.soldamaster.app.model.Ventas.VentaResponse;
import com.soldamaster.app.ui.AppPage;
import com.soldamaster.app.ui.PaginationBar;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import com.soldamaster.app.util.Formatters;
import javafx.collections.FXCollections;
import javafx.collections.ObservableList;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.DatePicker;
import javafx.scene.control.Label;
import javafx.scene.control.ProgressIndicator;
import javafx.scene.control.Tab;
import javafx.scene.control.TabPane;
import javafx.scene.control.TableView;
import javafx.scene.control.TextField;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;

import java.math.BigDecimal;
import java.util.List;

/** Reportes de ventas y compras con filtros y totales. */
public final class ReportesPage implements AppPage {
    private static final int PAGE_SIZE = 10;

    private final AppContext context;
    private final BorderPane root = new BorderPane();
    private final TabPane tabs = new TabPane();

    private final DatePicker ventasDesde = new DatePicker();
    private final DatePicker ventasHasta = new DatePicker();
    private final TextField ventasCliente = Ui.input("Nombre o documento");
    private final ComboBox<String> ventasDocType = new ComboBox<>();
    private final ObservableList<VentaResponse> ventas = FXCollections.observableArrayList();
    private final TableView<VentaResponse> ventasTable;
    private final PaginationBar ventasPagination = new PaginationBar().onPage(this::goToVentasPage);
    private final HBox ventasSummary = new HBox(12);
    private int ventasPage;
    private boolean loadingVentas;

    private final DatePicker comprasDesde = new DatePicker();
    private final DatePicker comprasHasta = new DatePicker();
    private final ComboBox<EntidadResponse> comprasProveedor = new ComboBox<>();
    private final ObservableList<CompraResponse> compras = FXCollections.observableArrayList();
    private final TableView<CompraResponse> comprasTable;
    private final PaginationBar comprasPagination = new PaginationBar().onPage(this::goToComprasPage);
    private final HBox comprasSummary = new HBox(12);
    private int comprasPage;
    private boolean loadingCompras;

    public ReportesPage(AppContext context) {
        this.context = context;
        this.ventasTable = buildVentasTable();
        this.comprasTable = buildComprasTable();
        ventasDocType.getItems().setAll("Todos", "Factura", "Boleta");
        ventasDocType.setValue("Todos");
        ventasDocType.setPrefWidth(135);
        comprasProveedor.setPromptText("Todos los proveedores");
        comprasProveedor.setPrefWidth(220);

        tabs.setTabClosingPolicy(TabPane.TabClosingPolicy.UNAVAILABLE);
        tabs.getTabs().addAll(tab("Ventas", buildVentasTab()), tab("Compras", buildComprasTab()));
        tabs.getSelectionModel().selectedIndexProperty().addListener((obs, old, index) -> {
            if (index != null) {
                if (index.intValue() == 0) {
                    loadVentas();
                } else {
                    loadCompras();
                }
            }
        });
        root.setCenter(tabs);
        cargarProveedores();
    }

    @Override
    public Node view() {
        return root;
    }

    @Override
    public void onShow() {
        if (tabs.getSelectionModel().getSelectedIndex() == 1) {
            loadCompras();
        } else {
            loadVentas();
        }
    }

    private Tab tab(String title, Node content) {
        Tab tab = new Tab(title);
        tab.setContent(content);
        return tab;
    }

    /* ------------------------------- Ventas ------------------------------- */

    private Node buildVentasTab() {
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> {
            ventasPage = 0;
            loadVentas();
        });
        HBox header = Ui.sectionHeader("Reporte de ventas",
                "Comprobantes emitidos, totales del rango y del negocio", refresh);
        HBox dates = new HBox(10,
                Ui.field("Desde", ventasDesde),
                Ui.field("Hasta", ventasHasta),
                Ui.field("Cliente", ventasCliente),
                Ui.field("Comprobante", ventasDocType));
        HBox.setHgrow(ventasCliente, Priority.ALWAYS);
        dates.setAlignment(Pos.BOTTOM_LEFT);

        ventasTable.setPrefHeight(430);
        VBox card = Ui.card(header, dates, ventasSummary, ventasTable, ventasPagination);
        VBox.setVgrow(ventasTable, Priority.ALWAYS);
        VBox content = new VBox(card);
        VBox.setVgrow(card, Priority.ALWAYS);
        return content;
    }

    private TableView<VentaResponse> buildVentasTable() {
        TableView<VentaResponse> table = Ui.table(ventas,
                Ui.column("Comprobante", VentaResponse::serieCorrelativa, 130),
                Ui.column("Cliente", v -> v.idCliente() == null ? "—" : v.idCliente().nombreRazonSocial(), 240),
                Ui.column("Fecha", v -> Formatters.dateTimeShort(v.fechaEmision()), 110),
                Ui.column("Tipo", VentaResponse::tipoComprobante, 90),
                Ui.nodeColumn("Estado", v -> Ui.badge(
                        v.idEstadoVenta() == null ? "—" : v.idEstadoVenta().nombre(),
                        Ui.toneForStatus(v.idEstadoVenta() == null ? "" : v.idEstadoVenta().nombre())), 105),
                Ui.column("Total", v -> Formatters.money(v.total()), 110, Pos.CENTER_RIGHT));
        table.getColumns().get(0).setMinWidth(90);
        table.getColumns().get(1).setMinWidth(150);
        table.getColumns().get(2).setMinWidth(95);
        table.getColumns().get(3).setMinWidth(58);
        table.getColumns().get(4).setMinWidth(100);
        table.getColumns().get(5).setMinWidth(85);
        table.setPlaceholder(Ui.emptyState("report", "Sin ventas",
                "No hay comprobantes para los filtros seleccionados."));
        return table;
    }

    private void loadVentas() {
        if (loadingVentas) {
            return;
        }
        loadingVentas = true;
        ventasTable.setPlaceholder(new ProgressIndicator());
        Async.supply(() -> context.dashboard().reporteVentas(ventasPage, PAGE_SIZE,
                        date(ventasDesde), date(ventasHasta),
                        ventasDocType.getValue(), ventasCliente.getText()),
                data -> {
                    loadingVentas = false;
                    renderVentas(data);
                },
                error -> {
                    loadingVentas = false;
                    ventasSummary.getChildren().setAll(Ui.muted(message(error)));
                    ventasTable.setPlaceholder(Ui.emptyState("alert", "No se pudo generar el reporte",
                            "Revisa las fechas y los filtros."));
                });
    }

    private void renderVentas(ReporteVentaDTO data) {
        List<VentaResponse> content = data.pagina() == null || data.pagina().content() == null
                ? List.of() : data.pagina().content();
        ventas.setAll(content);
        if (data.pagina() != null) {
            ventasPagination.update(data.pagina().number(), data.pagina().totalPages(),
                    data.pagina().totalElements());
        }
        ventasSummary.getChildren().setAll(
                summary("Total del rango", Formatters.money(data.totalRango())),
                summary("Total global", Formatters.money(data.totalGlobal())),
                summary("Cantidad global", Formatters.number(data.cantidadGlobal())),
                summary("Ventas hoy", Formatters.money(data.ventasHoy())),
                summary("Ventas del mes", Formatters.money(data.ventasMes())));
        ventasTable.setPlaceholder(Ui.emptyState("report", "Sin ventas",
                "No hay comprobantes para los filtros seleccionados."));
    }

    private void goToVentasPage(int target) {
        ventasPage = Math.max(0, target);
        loadVentas();
    }

    /* ------------------------------- Compras ------------------------------ */

    private Node buildComprasTab() {
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> {
            comprasPage = 0;
            loadCompras();
        });
        HBox header = Ui.sectionHeader("Reporte de compras",
                "Abastecimiento por proveedor y rango de fechas", refresh);
        HBox dates = new HBox(10,
                Ui.field("Desde", comprasDesde),
                Ui.field("Hasta", comprasHasta),
                Ui.field("Proveedor", comprasProveedor));
        Button todosProveedores = Ui.ghost("Todos");
        todosProveedores.setOnAction(event -> comprasProveedor.setValue(null));
        dates.getChildren().add(todosProveedores);
        dates.setAlignment(Pos.BOTTOM_LEFT);

        comprasTable.setPrefHeight(430);
        VBox card = Ui.card(header, dates, comprasSummary, comprasTable, comprasPagination);
        VBox.setVgrow(comprasTable, Priority.ALWAYS);
        VBox content = new VBox(card);
        VBox.setVgrow(card, Priority.ALWAYS);
        return content;
    }

    private TableView<CompraResponse> buildComprasTable() {
        TableView<CompraResponse> table = Ui.table(compras,
                Ui.column("Comprobante", CompraResponse::serieCorrelativa, 130),
                Ui.column("Proveedor", c -> c.idProveedor() == null ? "—" : c.idProveedor().nombreRazonSocial(), 280),
                Ui.column("Fecha", c -> Formatters.dateTimeShort(c.fechaCompra()), 115),
                Ui.column("Tipo", CompraResponse::tipoComprobante, 90),
                Ui.column("Total", c -> Formatters.money(c.montoTotal()), 120, Pos.CENTER_RIGHT));
        table.getColumns().get(0).setMinWidth(90);
        table.getColumns().get(1).setMinWidth(160);
        table.getColumns().get(2).setMinWidth(100);
        table.getColumns().get(3).setMinWidth(58);
        table.getColumns().get(4).setMinWidth(85);
        table.setPlaceholder(Ui.emptyState("report", "Sin compras",
                "No hay compras para los filtros seleccionados."));
        return table;
    }

    private void loadCompras() {
        if (loadingCompras) {
            return;
        }
        loadingCompras = true;
        comprasTable.setPlaceholder(new ProgressIndicator());
        Async.supply(() -> context.dashboard().reporteCompras(comprasPage, PAGE_SIZE,
                        comprasProveedor.getValue() == null ? null : comprasProveedor.getValue().idEntidad(),
                        date(comprasDesde), date(comprasHasta)),
                data -> {
                    loadingCompras = false;
                    renderCompras(data);
                },
                error -> {
                    loadingCompras = false;
                    comprasSummary.getChildren().setAll(Ui.muted(message(error)));
                    comprasTable.setPlaceholder(Ui.emptyState("alert", "No se pudo generar el reporte",
                            "Revisa las fechas y los filtros."));
                });
    }

    private void renderCompras(ReporteCompraDTO data) {
        List<CompraResponse> content = data.pagina() == null || data.pagina().content() == null
                ? List.of() : data.pagina().content();
        compras.setAll(content);
        if (data.pagina() != null) {
            comprasPagination.update(data.pagina().number(), data.pagina().totalPages(),
                    data.pagina().totalElements());
        }
        comprasSummary.getChildren().setAll(
                summary("Total del rango", Formatters.money(data.totalRango())),
                summary("Total global", Formatters.money(data.totalGlobal())),
                summary("Cantidad global", Formatters.number(data.cantidadGlobal())));
        comprasTable.setPlaceholder(Ui.emptyState("report", "Sin compras",
                "No hay compras para los filtros seleccionados."));
    }

    private void goToComprasPage(int target) {
        comprasPage = Math.max(0, target);
        loadCompras();
    }

    /* ------------------------------- Utiles ------------------------------- */

    private Node summary(String label, String value) {
        VBox card = new VBox(2, Ui.muted(label), Ui.text(value, "h2"));
        card.setPadding(new Insets(11, 14, 11, 14));
        card.setStyle("-fx-background-color: #F8FAFC; -fx-background-radius: 11; "
                + "-fx-border-color: #E2E8F0; -fx-border-radius: 11;");
        HBox.setHgrow(card, Priority.ALWAYS);
        card.setMaxWidth(Double.MAX_VALUE);
        return card;
    }

    private String date(DatePicker picker) {
        return picker.getValue() == null ? null : picker.getValue().toString();
    }

    private void cargarProveedores() {
        Async.supply(context.entities()::all,
                data -> {
                    comprasProveedor.getItems().setAll(data.stream()
                            .filter(e -> e.idTipoEntidad() != null
                                    && e.idTipoEntidad().nombre() != null
                                    && "PROVEEDOR".equalsIgnoreCase(e.idTipoEntidad().nombre()))
                            .toList());
                },
                error -> {
                    // El combo se puede quedar vacío; el reporte sigue funcionando sin proveedor.
                });
    }

    private String message(Throwable error) {
        return error instanceof ApiException api ? api.getMessage() : "Inténtalo de nuevo.";
    }
}
