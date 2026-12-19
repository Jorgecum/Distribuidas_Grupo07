package com.soldamaster.app.pages;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Compras.CompraResponse;
import com.soldamaster.app.model.Compras.DetalleCompraResponse;
import com.soldamaster.app.model.Compras.DetalleOrdenResponse;
import com.soldamaster.app.model.Compras.OrdenCompraResponse;
import com.soldamaster.app.model.Entidades.EntidadResponse;
import com.soldamaster.app.model.PageResponse;
import com.soldamaster.app.model.Productos.ProductoResponse;
import com.soldamaster.app.pages.compras.CompraDialog;
import com.soldamaster.app.pages.compras.OrdenCompraDialog;
import com.soldamaster.app.ui.AppPage;
import com.soldamaster.app.ui.Icons;
import com.soldamaster.app.ui.ModalDialog;
import com.soldamaster.app.ui.PaginationBar;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import com.soldamaster.app.util.Formatters;
import javafx.animation.PauseTransition;
import javafx.collections.FXCollections;
import javafx.collections.ObservableList;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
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
import javafx.util.Duration;

import java.util.List;

/** Compras: órdenes, pendientes, conversión e historial. */
public final class ComprasPage implements AppPage {
    private static final int PAGE_SIZE = 10;

    private final AppContext context;
    private final BorderPane root = new BorderPane();
    private final TabPane tabs = new TabPane();

    private final ObservableList<OrdenCompraResponse> ordenes = FXCollections.observableArrayList();
    private final ObservableList<OrdenCompraResponse> pendientes = FXCollections.observableArrayList();
    private final ObservableList<CompraResponse> compras = FXCollections.observableArrayList();

    private final TableView<OrdenCompraResponse> ordenesTable;
    private final TableView<OrdenCompraResponse> pendientesTable;
    private final TableView<CompraResponse> comprasTable;

    private final TextField busquedaOrdenes = Ui.input("Buscar por # de orden o proveedor…");
    private final TextField busquedaCompras = Ui.input("Buscar por serie o proveedor…");
    private final PaginationBar ordenPagination = new PaginationBar().onPage(this::goToOrderPage);
    private final PaginationBar compraPagination = new PaginationBar().onPage(this::goToCompraPage);
    private final PauseTransition orderDebounce = new PauseTransition(Duration.millis(380));
    private final PauseTransition compraDebounce = new PauseTransition(Duration.millis(380));

    private int orderPage;
    private int compraPage;
    private boolean loadingOrders;
    private boolean loadingCompras;

    public ComprasPage(AppContext context) {
        this.context = context;
        this.ordenesTable = buildOrdenesTable();
        this.pendientesTable = buildPendientesTable();
        this.comprasTable = buildComprasTable();

        tabs.setTabClosingPolicy(TabPane.TabClosingPolicy.UNAVAILABLE);
        tabs.getTabs().addAll(
                tab("Órdenes", buildOrdenesTab()),
                tab("Pendientes", buildPendientesTab()),
                tab("Compras", buildComprasTab()));
        tabs.getSelectionModel().selectedIndexProperty().addListener((obs, old, index) -> {
            if (index != null) {
                refreshTab(index.intValue());
            }
        });
        root.setCenter(tabs);
        orderDebounce.setOnFinished(event -> {
            orderPage = 0;
            loadOrdenes();
        });
        compraDebounce.setOnFinished(event -> {
            compraPage = 0;
            loadCompras();
        });
        busquedaOrdenes.textProperty().addListener((obs, old, value) -> orderDebounce.playFromStart());
        busquedaCompras.textProperty().addListener((obs, old, value) -> compraDebounce.playFromStart());
    }

    @Override
    public Node view() {
        return root;
    }

    @Override
    public void onShow() {
        refreshTab(tabs.getSelectionModel().getSelectedIndex());
    }

    private void refreshTab(int index) {
        if (index == 0) {
            loadOrdenes();
        } else if (index == 1) {
            loadPendientes();
        } else if (index == 2) {
            loadCompras();
        }
    }

    private Tab tab(String title, Node content) {
        Tab tab = new Tab(title);
        tab.setContent(content);
        return tab;
    }

    /* ------------------------------- Órdenes ------------------------------ */

    private Node buildOrdenesTab() {
        Button create = Ui.primary("Nueva orden", "plus");
        create.setOnAction(event -> openCreateOrder());
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> loadOrdenes());
        HBox header = Ui.sectionHeader("Órdenes de compra",
                "Pedidos a proveedores y su estado", refresh, create);
        HBox filters = new HBox(10, busquedaOrdenes);
        HBox.setHgrow(busquedaOrdenes, Priority.ALWAYS);
        VBox card = Ui.card(header, filters, ordenesTable, ordenPagination);
        VBox.setVgrow(ordenesTable, Priority.ALWAYS);
        VBox content = new VBox(card);
        VBox.setVgrow(card, Priority.ALWAYS);
        return content;
    }

    private TableView<OrdenCompraResponse> buildOrdenesTable() {
        TableView<OrdenCompraResponse> table = Ui.table(ordenes,
                Ui.column("#", o -> String.valueOf(o.idOrden()), 50, Pos.CENTER_RIGHT),
                Ui.column("Proveedor", o -> o.idProveedor() == null ? "—" : o.idProveedor().nombreRazonSocial(), 230),
                Ui.column("Pedido", o -> Formatters.dateTimeShort(o.fechaPedido()), 105),
                Ui.column("Entrega", o -> Formatters.dateCompact(o.fechaEntrega()), 85),
                Ui.column("Total", o -> Formatters.money(o.totalEstimado()), 100, Pos.CENTER_RIGHT),
                Ui.nodeColumn("Estado", o -> Ui.badge(
                        o.idEstadoOrden() == null ? "—" : o.idEstadoOrden().nombre(),
                        Ui.toneForStatus(o.idEstadoOrden() == null ? "" : o.idEstadoOrden().nombre())), 100),
                Ui.nodeColumn("", o -> openDetailButton(o.idOrden()), 48));
        table.getColumns().get(0).setMinWidth(48);
        table.getColumns().get(1).setMinWidth(140);
        table.getColumns().get(2).setMinWidth(95);
        table.getColumns().get(3).setMinWidth(78);
        table.getColumns().get(4).setMinWidth(90);
        table.getColumns().get(5).setMinWidth(100);
        table.getColumns().get(6).setMinWidth(44);
        table.setRowFactory(ignored -> {
            javafx.scene.control.TableRow<OrdenCompraResponse> row = new javafx.scene.control.TableRow<>();
            row.setOnMouseClicked(event -> {
                if (event.getClickCount() == 2 && !row.isEmpty()) {
                    openOrden(row.getItem().idOrden());
                }
            });
            return row;
        });
        return table;
    }

    private Node openDetailButton(int id) {
        Button view = Ui.iconButton("eye");
        Ui.tooltip(view, "Ver detalle de la orden");
        view.setOnAction(event -> openOrden(id));
        return view;
    }

    private void loadOrdenes() {
        if (loadingOrders) {
            return;
        }
        loadingOrders = true;
        ordenesTable.setPlaceholder(new ProgressIndicator());
        Async.supply(() -> context.purchases().ordenes(orderPage, PAGE_SIZE, busquedaOrdenes.getText()),
                data -> {
                    loadingOrders = false;
                    ordenes.setAll(data.content() == null ? List.of() : data.content());
                    ordenPagination.update(data.number(), data.totalPages(), data.totalElements());
                    ordenesTable.setPlaceholder(Ui.emptyState("truck", "Sin órdenes",
                            "Crea una orden de compra para abastecer la tienda."));
                },
                error -> {
                    loadingOrders = false;
                    ordenesTable.setPlaceholder(Ui.emptyState("alert", "No se pudieron cargar las órdenes",
                            message(error)));
                });
    }

    private void goToOrderPage(int target) {
        orderPage = Math.max(0, target);
        loadOrdenes();
    }

    /* ------------------------------ Pendientes ---------------------------- */

    private Node buildPendientesTab() {
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> loadPendientes());
        HBox header = Ui.sectionHeader("Órdenes pendientes",
                "Órdenes en estado PENDIENTE listas para aprobar o rechazar", refresh);
        VBox card = Ui.card(header, pendientesTable);
        VBox.setVgrow(pendientesTable, Priority.ALWAYS);
        VBox content = new VBox(card);
        VBox.setVgrow(card, Priority.ALWAYS);
        return content;
    }

    private TableView<OrdenCompraResponse> buildPendientesTable() {
        TableView<OrdenCompraResponse> table = Ui.table(pendientes,
                Ui.column("#", o -> String.valueOf(o.idOrden()), 50, Pos.CENTER_RIGHT),
                Ui.column("Proveedor", o -> o.idProveedor() == null ? "—" : o.idProveedor().nombreRazonSocial(), 230),
                Ui.column("Pedido", o -> Formatters.dateTimeShort(o.fechaPedido()), 105),
                Ui.column("Entrega", o -> Formatters.dateCompact(o.fechaEntrega()), 85),
                Ui.column("Total", o -> Formatters.money(o.totalEstimado()), 100, Pos.CENTER_RIGHT),
                Ui.nodeColumn("Acciones", o -> {
                    Button view = Ui.iconButton("eye");
                    Ui.tooltip(view, "Ver orden");
                    view.setOnAction(event -> openOrden(o.idOrden()));
                    Button purchase = Ui.iconButton("truck");
                    Ui.tooltip(purchase, "Convertir en compra");
                    purchase.setOnAction(event -> openOrdenForConversion(o.idOrden()));
                    Button reject = Ui.iconButton("close");
                    Ui.tooltip(reject, "Rechazar orden");
                    reject.setOnAction(event -> rejectOrder(o));
                    HBox box = new HBox(2, view, purchase, reject);
                    return box;
                }, 120));
        table.getColumns().get(0).setMinWidth(48);
        table.getColumns().get(1).setMinWidth(135);
        table.getColumns().get(2).setMinWidth(95);
        table.getColumns().get(3).setMinWidth(78);
        table.getColumns().get(4).setMinWidth(90);
        table.getColumns().get(5).setMinWidth(100);
        table.setRowFactory(ignored -> {
            javafx.scene.control.TableRow<OrdenCompraResponse> row = new javafx.scene.control.TableRow<>();
            row.setOnMouseClicked(event -> {
                if (event.getClickCount() == 2 && !row.isEmpty()) {
                    openOrden(row.getItem().idOrden());
                }
            });
            return row;
        });
        table.setPlaceholder(Ui.emptyState("check", "Sin órdenes pendientes",
                "Todas las órdenes han sido procesadas."));
        return table;
    }

    private void loadPendientes() {
        pendientesTable.setPlaceholder(new ProgressIndicator());
        Async.supply(context.purchases()::pendientes,
                data -> {
                    pendientes.setAll(data);
                    pendientesTable.setPlaceholder(Ui.emptyState("check", "Sin órdenes pendientes",
                            "Todas las órdenes han sido procesadas."));
                },
                error -> pendientesTable.setPlaceholder(Ui.emptyState("alert",
                        "No se pudieron cargar las pendientes", message(error))));
    }

    /* ------------------------------- Compras ------------------------------ */

    private Node buildComprasTab() {
        Button create = Ui.primary("Registrar compra", "plus");
        create.setOnAction(event -> openCreatePurchase());
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> loadCompras());
        HBox header = Ui.sectionHeader("Historial de compras",
                "Comprobantes de abastecimiento recibidos", refresh, create);
        HBox filters = new HBox(10, busquedaCompras);
        HBox.setHgrow(busquedaCompras, Priority.ALWAYS);
        VBox card = Ui.card(header, filters, comprasTable, compraPagination);
        VBox.setVgrow(comprasTable, Priority.ALWAYS);
        VBox content = new VBox(card);
        VBox.setVgrow(card, Priority.ALWAYS);
        return content;
    }

    private TableView<CompraResponse> buildComprasTable() {
        TableView<CompraResponse> table = Ui.table(compras,
                Ui.column("Comprobante", CompraResponse::serieCorrelativa, 130),
                Ui.column("Proveedor", c -> c.idProveedor() == null ? "—" : c.idProveedor().nombreRazonSocial(), 250),
                Ui.column("Fecha", c -> Formatters.dateTimeShort(c.fechaCompra()), 120),
                Ui.column("Tipo", CompraResponse::tipoComprobante, 90),
                Ui.column("Total", c -> Formatters.money(c.montoTotal()), 110, Pos.CENTER_RIGHT),
                Ui.nodeColumn("", c -> {
                    Button view = Ui.iconButton("eye");
                    Ui.tooltip(view, "Ver detalle de la compra");
                    view.setOnAction(event -> openCompra(c.idCompra()));
                    return view;
                }, 48));
        table.getColumns().get(0).setMinWidth(90);
        table.getColumns().get(1).setMinWidth(145);
        table.getColumns().get(2).setMinWidth(100);
        table.getColumns().get(3).setMinWidth(58);
        table.getColumns().get(4).setMinWidth(80);
        table.getColumns().get(5).setMinWidth(44);
        table.setRowFactory(ignored -> {
            javafx.scene.control.TableRow<CompraResponse> row = new javafx.scene.control.TableRow<>();
            row.setOnMouseClicked(event -> {
                if (event.getClickCount() == 2 && !row.isEmpty()) {
                    openCompra(row.getItem().idCompra());
                }
            });
            return row;
        });
        return table;
    }

    private void loadCompras() {
        if (loadingCompras) {
            return;
        }
        loadingCompras = true;
        comprasTable.setPlaceholder(new ProgressIndicator());
        Async.supply(() -> context.purchases().compras(compraPage, PAGE_SIZE, busquedaCompras.getText()),
                data -> {
                    loadingCompras = false;
                    compras.setAll(data.content() == null ? List.of() : data.content());
                    compraPagination.update(data.number(), data.totalPages(), data.totalElements());
                    comprasTable.setPlaceholder(Ui.emptyState("package", "Sin compras",
                            "Registra una compra para aumentar el inventario."));
                },
                error -> {
                    loadingCompras = false;
                    comprasTable.setPlaceholder(Ui.emptyState("alert", "No se pudieron cargar las compras",
                            message(error)));
                });
    }

    private void goToCompraPage(int target) {
        compraPage = Math.max(0, target);
        loadCompras();
    }

    /* ------------------------------- Acciones ----------------------------- */

    private void openCreateOrder() {
        loadDialogData((entidades, productos) ->
                OrdenCompraDialog.show(context, entidades, productos,
                        order -> {
                            loadOrdenes();
                            loadPendientes();
                            openOrden(order.idOrden());
                        }));
    }

    private void openCreatePurchase() {
        loadDialogData((entidades, productos) ->
                CompraDialog.show(context, entidades, productos, null,
                        compra -> {
                            loadCompras();
                            loadOrdenes();
                            loadPendientes();
                            openCompra(compra.idCompra());
                        }));
    }

    private void loadDialogData(java.util.function.BiConsumer<List<EntidadResponse>, List<ProductoResponse>> action) {
        Async.supply(() -> new DialogData(context.entities().all(), context.products().all()),
                data -> action.accept(data.entidades(), data.productos()),
                error -> context.navigator().toast(message(error), true));
    }

    private record DialogData(List<EntidadResponse> entidades, List<ProductoResponse> productos) {
    }

    public void openOrden(int idOrden) {
        loadingDialog("Cargando orden…");
        Async.supply(() -> context.purchases().orden(idOrden),
                order -> {
                    closeLoading();
                    showOrderDetail(order);
                },
                error -> {
                    closeLoading();
                    context.navigator().toast(message(error), true);
                });
    }

    private void openOrdenForConversion(int idOrden) {
        loadingDialog("Cargando orden…");
        Async.supply(() -> context.purchases().orden(idOrden),
                order -> {
                    closeLoading();
                    loadDialogData((entidades, productos) ->
                            CompraDialog.show(context, entidades, productos, order,
                                    compra -> {
                                        loadPendientes();
                                        loadOrdenes();
                                        loadCompras();
                                        openCompra(compra.idCompra());
                                    }));
                },
                error -> {
                    closeLoading();
                    context.navigator().toast(message(error), true);
                });
    }

    private void rejectOrder(OrdenCompraResponse order) {
        boolean confirmed = ModalDialog.confirm(context.navigator().ownerWindow(), "Rechazar orden",
                "¿Rechazar la orden #" + order.idOrden() + "? Esta acción cambia su estado a RECHAZADO.",
                "Rechazar", true);
        if (!confirmed) {
            return;
        }
        Async.supply(() -> context.purchases().rechazarOrden(order.idOrden()),
                updated -> {
                    context.navigator().toast("Orden #" + updated.idOrden() + " rechazada.", false);
                    loadPendientes();
                    loadOrdenes();
                },
                error -> context.navigator().toast(message(error), true));
    }

    private void showOrderDetail(OrdenCompraResponse order) {
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(),
                "Orden de compra #" + order.idOrden(),
                order.idProveedor() == null ? "" : order.idProveedor().nombreRazonSocial())
                .width(660);
        boolean pending = order.idEstadoOrden() != null && order.idEstadoOrden().idEstado() != null
                && order.idEstadoOrden().idEstado() == 3;

        VBox info = new VBox(7,
                infoRow("Estado", order.idEstadoOrden() == null ? "—" : order.idEstadoOrden().nombre()),
                infoRow("Proveedor", order.idProveedor() == null ? "—" : order.idProveedor().nombreRazonSocial()),
                infoRow("Fecha del pedido", Formatters.dateTime(order.fechaPedido())),
                infoRow("Fecha de entrega", Formatters.date(order.fechaEntrega())),
                infoRow("Total estimado", Formatters.money(order.totalEstimado())));

        TableView<DetalleOrdenResponse> details = Ui.table(
                FXCollections.observableArrayList(order.listaDetalles() == null
                        ? List.<DetalleOrdenResponse>of() : order.listaDetalles()),
                Ui.column("Producto", d -> d.idProducto() == null ? "—" : d.idProducto().nombreDescripcion(), 300),
                Ui.column("Cantidad", d -> String.valueOf(d.cantidadPedida()), 85, Pos.CENTER_RIGHT),
                Ui.column("Precio pactado", d -> Formatters.money(d.precioUnitarioPactado()), 120, Pos.CENTER_RIGHT),
                Ui.column("Subtotal", d -> Formatters.money(d.precioUnitarioPactado() == null
                        ? null : d.precioUnitarioPactado().multiply(
                        java.math.BigDecimal.valueOf(d.cantidadPedida() == null ? 0 : d.cantidadPedida()))),
                        120, Pos.CENTER_RIGHT));
        details.setPrefHeight(220);
        details.setMaxHeight(220);
        details.getColumns().get(1).setMinWidth(72);
        details.setPlaceholder(Ui.emptyState("truck", "Sin detalle", "La orden no tiene líneas."));

        VBox content = new VBox(12, info, details);
        if (pending) {
            Button convert = Ui.primary("Convertir en compra", "truck");
            convert.setOnAction(event -> {
                dialog.close();
                loadDialogData((entidades, productos) ->
                        CompraDialog.show(context, entidades, productos, order,
                                compra -> {
                                    loadPendientes();
                                    loadOrdenes();
                                    loadCompras();
                                    openCompra(compra.idCompra());
                                }));
            });
            Button reject = Ui.danger("Rechazar orden");
            reject.setOnAction(event -> {
                dialog.close();
                rejectOrder(order);
            });
            HBox actions = new HBox(9, reject, convert);
            actions.setAlignment(Pos.CENTER_RIGHT);
            content.getChildren().add(actions);
        }
        dialog.content(content);
        dialog.submitText("Cerrar");
        dialog.hideCancel();
        dialog.onSubmit(dialog::close);
        dialog.show();
    }

    public void openCompra(int idCompra) {
        loadingDialog("Cargando compra…");
        Async.supply(() -> context.purchases().compra(idCompra),
                compra -> {
                    closeLoading();
                    showPurchaseDetail(compra);
                },
                error -> {
                    closeLoading();
                    context.navigator().toast(message(error), true);
                });
    }

    private void showPurchaseDetail(CompraResponse compra) {
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(),
                "Compra " + compra.serieCorrelativa(),
                compra.idProveedor() == null ? "" : compra.idProveedor().nombreRazonSocial())
                .width(700);
        VBox info = new VBox(7,
                infoRow("Proveedor", compra.idProveedor() == null ? "—" : compra.idProveedor().nombreRazonSocial()),
                infoRow("Fecha", Formatters.dateTime(compra.fechaCompra())),
                infoRow("Comprobante", compra.tipoComprobante()),
                infoRow("Total", Formatters.money(compra.montoTotal())),
                infoRow("Orden vinculada", compra.idOrden() == null ? "Sin orden" : "#" + compra.idOrden().idOrden()));

        TableView<DetalleCompraResponse> details = Ui.table(
                FXCollections.observableArrayList(compra.listaDetalleCompra() == null
                        ? List.<DetalleCompraResponse>of() : compra.listaDetalleCompra()),
                Ui.column("Producto", d -> d.idProducto() == null ? "—" : d.idProducto().nombreDescripcion(), 290),
                Ui.column("Cantidad", d -> String.valueOf(d.cantidad()), 80, Pos.CENTER_RIGHT),
                Ui.column("Costo unitario", d -> Formatters.money(d.precioCostoUnitario()), 115, Pos.CENTER_RIGHT),
                Ui.column("Lote", d -> d.idLote() == null ? "—" : d.idLote().numeroLote(), 110),
                Ui.column("Subtotal", d -> Formatters.money(d.precioCostoUnitario() == null
                        ? null : d.precioCostoUnitario().multiply(
                        java.math.BigDecimal.valueOf(d.cantidad() == null ? 0 : d.cantidad()))),
                        115, Pos.CENTER_RIGHT));
        details.setPrefHeight(230);
        details.setMaxHeight(230);
        details.getColumns().get(0).setMinWidth(170);
        details.getColumns().get(1).setMinWidth(72);
        details.getColumns().get(2).setMinWidth(95);
        details.getColumns().get(3).setMinWidth(80);
        details.getColumns().get(4).setMinWidth(88);
        details.setPlaceholder(Ui.emptyState("package", "Sin detalle", "La compra no tiene líneas."));

        dialog.content(new VBox(12, info, details));
        dialog.submitText("Cerrar");
        dialog.hideCancel();
        dialog.onSubmit(dialog::close);
        dialog.show();
    }

    private HBox infoRow(String label, String value) {
        Label left = Ui.muted(label);
        left.setMinWidth(125);
        Label right = Ui.text(value == null ? "—" : value, "text-body");
        HBox.setHgrow(right, Priority.ALWAYS);
        HBox row = new HBox(10, left, right);
        row.setAlignment(Pos.CENTER_LEFT);
        return row;
    }

    /* ------------------- Indicador de carga para modales ------------------ */

    private void loadingDialog(String text) {
        context.navigator().toast(text, false);
    }

    private void closeLoading() {
        // El aviso desaparece solo; no se mantiene un modal bloqueante de carga.
    }

    private String message(Throwable error) {
        return error instanceof ApiException api ? api.getMessage() : "Inténtalo de nuevo.";
    }
}
