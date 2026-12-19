package com.soldamaster.app.pages;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Catalogos.CategoriaResponse;
import com.soldamaster.app.model.PageResponse;
import com.soldamaster.app.model.Productos.LoteResponse;
import com.soldamaster.app.model.Productos.MovimientoInventarioResponse;
import com.soldamaster.app.model.Productos.ProductoResponse;
import com.soldamaster.app.pages.inventario.CertificadoDialog;
import com.soldamaster.app.pages.inventario.LoteDialog;
import com.soldamaster.app.pages.inventario.ProductoDialog;
import com.soldamaster.app.ui.AppPage;
import com.soldamaster.app.ui.Icons;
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
import javafx.scene.control.ComboBox;
import javafx.scene.control.ProgressIndicator;
import javafx.scene.control.Tab;
import javafx.scene.control.TabPane;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.control.TextField;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;
import javafx.util.Duration;
import javafx.util.StringConverter;

import java.util.ArrayList;
import java.util.List;

/** Inventario: productos, stock crítico, lotes/certificados y kardex. */
public final class InventarioPage implements AppPage {
    private static final int PAGE_SIZE = 10;

    private final AppContext context;
    private final BorderPane root = new BorderPane();
    private final TabPane tabs = new TabPane();

    private final ObservableList<ProductoResponse> productPage = FXCollections.observableArrayList();
    private final ObservableList<ProductoResponse> allProducts = FXCollections.observableArrayList();
    private final ObservableList<ProductoResponse> stockItems = FXCollections.observableArrayList();
    private final ObservableList<LoteResponse> lotes = FXCollections.observableArrayList();
    private final ObservableList<MovimientoInventarioResponse> kardex = FXCollections.observableArrayList();

    private final TableView<ProductoResponse> productTable;
    private final TableView<ProductoResponse> stockTable;
    private final TableView<LoteResponse> lotesTable;
    private final TableView<MovimientoInventarioResponse> kardexTable;

    private final TextField busqueda = Ui.input("Buscar por nombre, código único o barras…");
    private final ComboBox<CategoriaResponse> categoria = new ComboBox<>();
    private final PaginationBar pagination = new PaginationBar().onPage(this::goToPage);
    private final PauseTransition debounce = new PauseTransition(Duration.millis(380));
    private int page;

    private final ComboBox<ProductoResponse> loteProducto = new ComboBox<>();
    private final ComboBox<ProductoResponse> kardexProducto = new ComboBox<>();
    private boolean allLoaded;

    public InventarioPage(AppContext context) {
        this.context = context;
        this.productTable = buildProductTable();
        this.stockTable = buildStockTable();
        this.lotesTable = buildLotesTable();
        this.kardexTable = buildKardexTable();

        tabs.setTabClosingPolicy(TabPane.TabClosingPolicy.UNAVAILABLE);
        tabs.getTabs().addAll(
                tab("Productos", buildProductsTab()),
                tab("Stock crítico", buildStockTab()),
                tab("Lotes y certificados", buildLotesTab()),
                tab("Kardex", buildKardexTab()));
        tabs.getSelectionModel().selectedIndexProperty().addListener((obs, old, index) -> {
            if (index != null) {
                refreshTab(index.intValue());
            }
        });
        root.setCenter(tabs);

        debounce.setOnFinished(event -> {
            page = 0;
            loadProductsPage();
        });
        busqueda.textProperty().addListener((obs, old, value) -> debounce.playFromStart());
        categoria.valueProperty().addListener((obs, old, value) -> {
            page = 0;
            loadProductsPage();
        });
        context.catalogs().categorias.addListener(
                (javafx.collections.ListChangeListener<CategoriaResponse>) change -> syncCategories());
        syncCategories();
        configureProductCombo(loteProducto, "Selecciona un producto", true);
        configureProductCombo(kardexProducto, "Todos los productos", false);
        loteProducto.valueProperty().addListener((obs, old, value) -> loadLotes());
        kardexProducto.valueProperty().addListener((obs, old, value) -> loadKardex());
    }

    @Override
    public Node view() {
        return root;
    }

    @Override
    public void onShow() {
        allLoaded = false;
        refreshTab(tabs.getSelectionModel().getSelectedIndex());
    }

    private void refreshTab(int index) {
        if (index == 0) {
            loadProductsPage();
            ensureAllProducts(null);
        } else if (index == 1) {
            ensureAllProducts(this::loadStock);
        } else if (index == 2) {
            ensureAllProducts(this::fillProductCombos);
            loadLotes();
        } else if (index == 3) {
            ensureAllProducts(this::fillProductCombos);
            loadKardex();
        }
    }

    private Tab tab(String title, Node content) {
        Tab tab = new Tab(title);
        tab.setContent(content);
        return tab;
    }

    /* ------------------------------ Productos ----------------------------- */

    private Node buildProductsTab() {
        Button create = Ui.primary("Nuevo producto", "plus");
        create.setOnAction(event -> ProductoDialog.show(context, null, this::reloadAfterSave));
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> loadProductsPage());
        HBox header = Ui.sectionHeader("Catálogo de productos",
                "Precios, stock y estado del catálogo", refresh, create);

        categoria.setPromptText("Todas las categorías");
        categoria.setPrefWidth(200);
        categoria.setConverter(new StringConverter<>() {
            @Override
            public String toString(CategoriaResponse object) {
                return object == null ? "Todas las categorías" : object.nombre().trim();
            }

            @Override
            public CategoriaResponse fromString(String string) {
                return null;
            }
        });
        HBox filters = new HBox(10, busqueda, categoria);
        HBox.setHgrow(busqueda, Priority.ALWAYS);
        Button todas = Ui.ghost("Todas");
        todas.setOnAction(event -> categoria.setValue(null));
        filters.getChildren().add(todas);

        VBox card = Ui.card(header, filters, productTable, pagination);
        VBox.setVgrow(productTable, Priority.ALWAYS);
        VBox content = new VBox(card);
        VBox.setVgrow(card, Priority.ALWAYS);
        content.setPadding(new Insets(0, 0, 4, 0));
        return content;
    }

    private TableView<ProductoResponse> buildProductTable() {
        TableView<ProductoResponse> table = Ui.table(productPage,
                Ui.column("Producto", ProductoResponse::nombreDescripcion, 265),
                Ui.column("Código", ProductoResponse::codigoUnico, 90),
                Ui.column("Categoría", p -> p.idCategoria() == null ? "—" : p.idCategoria().nombre().trim(), 110),
                Ui.column("Stock", p -> String.valueOf(p.stockSeguro()), 65, Pos.CENTER_RIGHT),
                Ui.column("P. venta", p -> Formatters.money(p.precioVenta()), 95, Pos.CENTER_RIGHT),
                Ui.nodeColumn("Estado", p -> Ui.badge(
                        p.idEstado() == null ? "—" : p.idEstado().nombre(),
                        Ui.toneForStatus(p.idEstado() == null ? "" : p.idEstado().nombre())), 90),
                Ui.nodeColumn("", p -> productActions(p), 165));
        table.setRowFactory(ignored -> {
            javafx.scene.control.TableRow<ProductoResponse> row = new javafx.scene.control.TableRow<>();
            row.setOnMouseClicked(event -> {
                if (event.getClickCount() == 2 && !row.isEmpty()) {
                    ProductoDialog.show(context, row.getItem(), this::reloadAfterSave);
                }
            });
            return row;
        });
        table.getColumns().get(0).setMinWidth(170);
        table.getColumns().get(1).setMinWidth(62);
        table.getColumns().get(2).setMinWidth(82);
        table.getColumns().get(3).setMinWidth(60);
        table.getColumns().get(4).setMinWidth(82);
        table.getColumns().get(5).setMinWidth(95);
        table.getColumns().get(6).setMinWidth(98);
        return table;
    }

    private Node productActions(ProductoResponse producto) {
        Button edit = Ui.iconButton("edit");
        Ui.tooltip(edit, "Editar producto");
        edit.setOnAction(event -> ProductoDialog.show(context, producto, this::reloadAfterSave));
        Button lots = Ui.iconButton("box");
        Ui.tooltip(lots, "Ver lotes");
        lots.setOnAction(event -> {
            tabs.getSelectionModel().select(2);
            loteProducto.getItems().stream()
                    .filter(p -> p.idProducto().equals(producto.idProducto()))
                    .findFirst().ifPresent(loteProducto::setValue);
        });
        Button kardexButton = Ui.iconButton("report");
        Ui.tooltip(kardexButton, "Ver kardex");
        kardexButton.setOnAction(event -> {
            tabs.getSelectionModel().select(3);
            kardexProducto.getItems().stream()
                    .filter(p -> p.idProducto().equals(producto.idProducto()))
                    .findFirst().ifPresent(kardexProducto::setValue);
        });
        HBox box = new HBox(2, edit, lots, kardexButton);
        box.setAlignment(Pos.CENTER_LEFT);
        return box;
    }

    private void loadProductsPage() {
        productTable.setPlaceholder(new ProgressIndicator());
        Integer catId = categoria.getValue() == null ? null : categoria.getValue().idCategoria();
        Async.supply(() -> context.products().list(page, PAGE_SIZE, busqueda.getText(), catId),
                data -> {
                    renderProductPage(data);
                },
                error -> productTable.setPlaceholder(Ui.emptyState("alert",
                        "No se pudieron cargar los productos", message(error))));
    }

    private void renderProductPage(PageResponse<ProductoResponse> data) {
        productPage.setAll(data.content() == null ? List.of() : data.content());
        pagination.update(data.number(), data.totalPages(), data.totalElements());
        productTable.setPlaceholder(Ui.emptyState("package", "Sin productos",
                "No hay resultados para los filtros actuales."));
    }

    private void goToPage(int target) {
        page = Math.max(0, target);
        loadProductsPage();
    }

    private void syncCategories() {
        CategoriaResponse selected = categoria.getValue();
        List<CategoriaResponse> cats = new ArrayList<>(context.catalogs().categorias);
        categoria.getItems().setAll(cats);
        if (selected != null && cats.stream().anyMatch(c -> c != null
                && c.idCategoria().equals(selected.idCategoria()))) {
            categoria.getItems().stream()
                    .filter(c -> c != null && c.idCategoria().equals(selected.idCategoria()))
                    .findFirst().ifPresent(categoria::setValue);
        } else {
            categoria.setValue(null);
        }
    }

    private void ensureAllProducts(Runnable after) {
        if (allLoaded) {
            if (after != null) {
                after.run();
            }
            return;
        }
        Async.supply(context.products()::all,
                data -> {
                    allProducts.setAll(data);
                    allLoaded = true;
                    fillProductCombos();
                    if (after != null) {
                        after.run();
                    }
                },
                error -> {
                    if (after != null) {
                        after.run();
                    }
                    context.navigator().toast(message(error), true);
                });
    }

    private void fillProductCombos() {
        ProductoResponse selectedLote = loteProducto.getValue();
        ProductoResponse selectedKardex = kardexProducto.getValue();
        loteProducto.getItems().setAll(allProducts);
        kardexProducto.getItems().setAll(allProducts);
        if (selectedLote != null) {
            loteProducto.getItems().stream()
                    .filter(p -> p.idProducto().equals(selectedLote.idProducto()))
                    .findFirst().ifPresent(loteProducto::setValue);
        }
        if (selectedKardex != null) {
            kardexProducto.getItems().stream()
                    .filter(p -> p.idProducto().equals(selectedKardex.idProducto()))
                    .findFirst().ifPresent(kardexProducto::setValue);
        }
        if (loteProducto.getValue() == null && !loteProducto.getItems().isEmpty()) {
            loteProducto.getSelectionModel().selectFirst();
        }
    }

    private void configureProductCombo(ComboBox<ProductoResponse> combo, String prompt, boolean selectFirst) {
        combo.setPromptText(prompt);
        combo.setConverter(new StringConverter<>() {
            @Override
            public String toString(ProductoResponse object) {
                if (object == null) {
                    return prompt;
                }
                return object.codigoUnico() + " · " + object.nombreDescripcion();
            }

            @Override
            public ProductoResponse fromString(String string) {
                return null;
            }
        });
        if (selectFirst && !combo.getItems().isEmpty()) {
            combo.getSelectionModel().selectFirst();
        }
    }

    private void reloadAfterSave() {
        allLoaded = false;
        loadProductsPage();
        ensureAllProducts(this::loadStock);
        loadLotes();
    }

    /* ---------------------------- Stock crítico --------------------------- */

    private Node buildStockTab() {
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> ensureAllProducts(this::loadStock));
        HBox header = Ui.sectionHeader("Stock crítico",
                "Productos en o por debajo de su stock mínimo", refresh);
        VBox card = Ui.card(header, stockTable);
        VBox.setVgrow(stockTable, Priority.ALWAYS);
        VBox content = new VBox(card);
        VBox.setVgrow(card, Priority.ALWAYS);
        return content;
    }

    private TableView<ProductoResponse> buildStockTable() {
        TableView<ProductoResponse> table = Ui.table(stockItems,
                Ui.column("Producto", ProductoResponse::nombreDescripcion, 320),
                Ui.column("Código", ProductoResponse::codigoUnico, 100),
                Ui.column("Stock", p -> String.valueOf(p.stockSeguro()), 70, Pos.CENTER_RIGHT),
                Ui.column("Mínimo", p -> String.valueOf(p.stockMinimo() == null ? 0 : p.stockMinimo()), 70, Pos.CENTER_RIGHT),
                Ui.nodeColumn("Situación", p -> Ui.badge(
                        p.stockSeguro() == 0 ? "Agotado" : "Crítico",
                        p.stockSeguro() == 0 ? "danger" : "warning"), 95),
                Ui.nodeColumn("", p -> {
                    Button edit = Ui.ghost("Editar", "edit");
                    edit.setOnAction(event -> ProductoDialog.show(context, p, this::reloadAfterSave));
                    Button restock = Ui.ghost("Reponer", "plus");
                    restock.setOnAction(event -> LoteDialog.show(context, allProducts, p, this::reloadAfterSave));
                    return new HBox(2, edit, restock);
                }, 160));
        table.setPlaceholder(Ui.emptyState("check", "Stock saludable",
                "Ningún producto está por debajo de su mínimo."));
        return table;
    }

    private void loadStock() {
        stockItems.setAll(allProducts.stream().filter(ProductoResponse::stockCritico).toList());
    }

    /* ------------------------------- Lotes -------------------------------- */

    private Node buildLotesTab() {
        Button create = Ui.primary("Nuevo lote", "plus");
        create.setOnAction(event -> LoteDialog.show(context, allProducts, loteProducto.getValue(), this::reloadAfterSave));
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> loadLotes());
        HBox header = Ui.sectionHeader("Lotes y certificados",
                "Trazabilidad por producto", refresh, create);
        loteProducto.setPrefWidth(340);
        HBox filters = new HBox(10, Ui.field("Producto", loteProducto));
        VBox card = Ui.card(header, filters, lotesTable);
        VBox.setVgrow(lotesTable, Priority.ALWAYS);
        VBox content = new VBox(card);
        VBox.setVgrow(card, Priority.ALWAYS);
        return content;
    }

    private TableView<LoteResponse> buildLotesTable() {
        TableView<LoteResponse> table = Ui.table(lotes,
                Ui.column("Lote", l -> l.numeroLote() == null ? "#" + l.idLote() : l.numeroLote(), 130),
                Ui.column("Entrada", l -> Formatters.dateTime(l.fechaEntrada()), 160),
                Ui.column("Stock", l -> String.valueOf(l.stockLote() == null ? 0 : l.stockLote()), 80, Pos.CENTER_RIGHT),
                Ui.column("Certificado", l -> l.idCertificado() == null ? "Sin certificado" : l.idCertificado().numero(), 180),
                Ui.nodeColumn("", l -> {
                    Button cert = Ui.ghost(l.idCertificado() == null ? "Certificar" : "Ver certificado", "save");
                    cert.setDisable(l.idCertificado() != null);
                    cert.setOnAction(event -> CertificadoDialog.show(context, l, this::loadLotes));
                    return cert;
                }, 130));
        table.setPlaceholder(Ui.emptyState("box", "Sin lotes",
                "Selecciona un producto o registra un lote."));
        return table;
    }

    private void loadLotes() {
        ProductoResponse selected = loteProducto.getValue();
        if (selected == null) {
            lotes.clear();
            return;
        }
        lotesTable.setPlaceholder(new ProgressIndicator());
        Async.supply(() -> context.products().lotesPorProducto(selected.idProducto()),
                data -> {
                    lotes.setAll(data);
                    lotesTable.setPlaceholder(Ui.emptyState("box", "Sin lotes",
                            "Este producto todavía no tiene lotes registrados."));
                },
                error -> lotesTable.setPlaceholder(Ui.emptyState("alert",
                        "No se pudieron cargar los lotes", message(error))));
    }

    /* ------------------------------- Kardex ------------------------------- */

    private Node buildKardexTab() {
        Button global = Ui.secondary("Ver global", "refresh");
        global.setOnAction(event -> {
            kardexProducto.setValue(null);
            loadKardex();
        });
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> loadKardex());
        HBox header = Ui.sectionHeader("Kardex",
                "Entradas y salidas de inventario (últimos 100 movimientos en global)", refresh, global);
        kardexProducto.setPrefWidth(340);
        VBox card = Ui.card(header, Ui.field("Filtrar por producto", kardexProducto), kardexTable);
        VBox.setVgrow(kardexTable, Priority.ALWAYS);
        VBox content = new VBox(card);
        VBox.setVgrow(card, Priority.ALWAYS);
        return content;
    }

    private TableView<MovimientoInventarioResponse> buildKardexTable() {
        TableView<MovimientoInventarioResponse> table = Ui.table(kardex,
                Ui.column("Fecha", m -> Formatters.dateTimeShort(m.fecha()), 115),
                Ui.column("Producto", m -> m.idProducto() == null ? "—" : m.idProducto().nombreDescripcion(), 230),
                Ui.nodeColumn("Tipo", m -> Ui.badge(
                        m.idTipoMovimiento() == null ? "—" : m.idTipoMovimiento().nombre(),
                        m.idTipoMovimiento() != null && m.idTipoMovimiento().idTipoMovimiento() == 1
                                ? "success" : "warning"), 95),
                Ui.column("Cantidad", m -> String.valueOf(m.cantidad()), 75, Pos.CENTER_RIGHT),
                Ui.column("Referencia", m -> m.referencia(), 160),
                Ui.column("Lote", m -> m.idLote() == null ? "—" : m.idLote().numeroLote(), 95));
        table.getColumns().get(0).setMinWidth(100);
        table.getColumns().get(1).setMinWidth(140);
        table.getColumns().get(2).setMinWidth(95);
        table.getColumns().get(3).setMinWidth(55);
        table.getColumns().get(4).setMinWidth(105);
        table.getColumns().get(5).setMinWidth(60);
        table.setPlaceholder(Ui.emptyState("report", "Sin movimientos",
                "Todavía no hay entradas ni salidas registradas."));
        return table;
    }

    private void loadKardex() {
        kardexTable.setPlaceholder(new ProgressIndicator());
        ProductoResponse selected = kardexProducto.getValue();
        Async.supply(() -> selected == null
                        ? context.products().kardexGlobal()
                        : context.products().kardexProducto(selected.idProducto()),
                data -> {
                    kardex.setAll(data);
                    kardexTable.setPlaceholder(Ui.emptyState("report", "Sin movimientos",
                            "No hay movimientos para el filtro seleccionado."));
                },
                error -> kardexTable.setPlaceholder(Ui.emptyState("alert",
                        "No se pudo cargar el kardex", message(error))));
    }

    private String message(Throwable error) {
        return error instanceof ApiException api ? api.getMessage() : "Inténtalo de nuevo.";
    }
}
