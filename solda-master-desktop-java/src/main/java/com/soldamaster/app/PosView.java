package com.soldamaster.app;

import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Catalogos.CategoriaResponse;
import com.soldamaster.app.model.Catalogos.MetodoPagoResponse;
import com.soldamaster.app.model.Catalogos.TipoEntidadResponse;
import com.soldamaster.app.model.Entidades.EntidadRequest;
import com.soldamaster.app.model.Entidades.EntidadResponse;
import com.soldamaster.app.model.Productos.ProductoResponse;
import com.soldamaster.app.model.Ventas.CuotaRequest;
import com.soldamaster.app.model.Ventas.DetalleVentaRequest;
import com.soldamaster.app.model.Ventas.PagoRequest;
import com.soldamaster.app.model.Ventas.VentaRequest;
import com.soldamaster.app.model.Ventas.VentaResponse;
import com.soldamaster.app.ui.Icons;
import com.soldamaster.app.ui.ModalDialog;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import com.soldamaster.app.util.Formatters;
import javafx.application.Platform;
import javafx.collections.ListChangeListener;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.print.PrinterJob;
import javafx.scene.Node;
import javafx.scene.Scene;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.TextField;
import javafx.scene.control.ToggleButton;
import javafx.scene.control.ToggleGroup;
import javafx.scene.image.Image;
import javafx.scene.image.ImageView;
import javafx.scene.input.KeyCode;
import javafx.scene.input.KeyEvent;
import javafx.scene.layout.ColumnConstraints;
import javafx.scene.layout.FlowPane;
import javafx.scene.layout.GridPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.RowConstraints;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.text.Font;
import javafx.scene.text.Text;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Punto de Venta (POS) principal: 65% catálogo/búsqueda y 35% ticket/cobro,
 * conectado en tiempo real al backend de Solda Master.
 */
public final class PosView extends GridPane {
    private static final BigDecimal IGV_RATE = new BigDecimal("0.18");
    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter TICKET_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private final AppContext context;

    private final List<ProductoResponse> allProducts = new ArrayList<>();
    private final List<EntidadResponse> allClients = new ArrayList<>();
    private final List<CartLine> cart = new ArrayList<>();
    private final Map<String, Image> imageCache = new HashMap<>();

    private Integer selectedCategoryId = null;
    private String receiptType = "Boleta";
    private boolean creditMode = false;
    private MetodoPagoResponse selectedMethod = null;
    private EntidadResponse selectedClient = null;

    // Catalog UI
    private final TextField searchInput = new TextField();
    private final Button clearSearchBtn = new Button();
    private final Label productCountBadge = new Label("0 ítems");
    private final HBox categoryPillsBox = new HBox(8);
    private final FlowPane productGrid = new FlowPane(12, 12);
    private final VBox emptyCatalogState = new VBox(8);
    private final ScrollPane catalogScroll = new ScrollPane();

    // Ticket UI
    private final Label seriesBadge = new Label("Serie: B001");
    private final ToggleButton btnBoleta = new ToggleButton("Boleta");
    private final ToggleButton btnFactura = new ToggleButton("Factura");
    private final ToggleButton btnNota = new ToggleButton("Nota Venta");

    private final Label clientNameLabel = new Label("CLIENTES VARIOS");
    private final Label clientTagLabel = new Label("Genérico");
    private final Label clientDocLabel = new Label("DNI/RUC: 00000000");
    private final HBox clientWarningBox = new HBox(6);
    private final Label clientWarningText = new Label();

    private final VBox cartItemsBox = new VBox(6);
    private final VBox emptyCartState = new VBox(8);

    private final ToggleButton btnContado = new ToggleButton("Al Contado");
    private final ToggleButton btnCredito = new ToggleButton("A Crédito");
    private final HBox cashMethodsGrid = new HBox(6);
    private final VBox creditContainer = new VBox(8);
    private final VBox creditGenericWarning = new VBox(6);
    private final VBox creditConfigForm = new VBox(8);
    private final TextField creditInitialInput = new TextField("0.00");
    private final ComboBox<Integer> creditInstallmentsCombo = new ComboBox<>();
    private final Label creditBalanceLabel = new Label("S/ 0.00");
    private final VBox creditScheduleBox = new VBox(4);

    private final Label subtotalLabel = new Label("S/ 0.00");
    private final Label igvTitleLabel = new Label("IGV (18%)");
    private final Label igvLabel = new Label("S/ 0.00");
    private final TextField globalDiscountInput = new TextField("0.00");
    private boolean globalDiscountPercent = false;
    private final Label itemsCountLabel = new Label("0 productos seleccionados");
    private final Label totalLabel = new Label("S/ 0.00");
    private final Button checkoutBtn = new Button("FINALIZAR VENTA Y COBRAR");

    public PosView(AppContext context) {
        this.context = context;
        getStyleClass().add("pos-root");

        ColumnConstraints leftCol = new ColumnConstraints();
        leftCol.setPercentWidth(63);
        leftCol.setHgrow(Priority.ALWAYS);
        ColumnConstraints rightCol = new ColumnConstraints();
        rightCol.setPercentWidth(37);
        rightCol.setMinWidth(380);
        rightCol.setHgrow(Priority.ALWAYS);
        getColumnConstraints().addAll(leftCol, rightCol);

        RowConstraints row = new RowConstraints();
        row.setVgrow(Priority.ALWAYS);
        getRowConstraints().add(row);

        add(buildCatalogPanel(), 0, 0);
        add(buildTicketPanel(), 1, 0);

        context.catalogs().categorias.addListener((ListChangeListener<CategoriaResponse>) c -> renderCategories());
        context.catalogs().metodosPago.addListener((ListChangeListener<MetodoPagoResponse>) c -> renderCashMethods());

        renderCategories();
        renderCashMethods();
        renderCart();
        recalculateTotals();
        loadData();
    }

    public void registerShortcuts(Scene scene) {
        scene.addEventFilter(KeyEvent.KEY_PRESSED, event -> {
            if (event.getCode() == KeyCode.F2) {
                event.consume();
                focusSearch();
            } else if (event.getCode() == KeyCode.F3) {
                event.consume();
                openClientModal();
            } else if (event.getCode() == KeyCode.F4) {
                event.consume();
                openCheckoutModal();
            } else if (event.getCode() == KeyCode.F9) {
                event.consume();
                promptClearCart();
            }
        });
    }

    public void focusSearch() {
        Platform.runLater(() -> {
            searchInput.requestFocus();
            searchInput.selectAll();
        });
    }

    public void loadData() {
        Async.supply(() -> context.products().all(),
                list -> {
                    allProducts.clear();
                    if (list != null) {
                        allProducts.addAll(list.stream()
                                .filter(p -> p.idEstado() == null
                                        || !"INACTIVO".equalsIgnoreCase(p.idEstado().nombre()))
                                .toList());
                    }
                    renderProducts();
                },
                error -> context.navigator().toast("No se pudo cargar el catálogo de productos.", true));

        Async.supply(() -> context.entities().all(),
                list -> {
                    allClients.clear();
                    if (list != null) {
                        allClients.addAll(list.stream()
                                .filter(e -> isGenericClient(e)
                                        || e.idTipoEntidad() == null
                                        || "CLIENTE".equalsIgnoreCase(e.idTipoEntidad().nombre()))
                                .toList());
                    }
                    ensureDefaultClient();
                },
                error -> context.navigator().toast("No se pudieron cargar los clientes.", true));
    }

    private void ensureDefaultClient() {
        if (selectedClient != null) {
            return;
        }
        selectedClient = allClients.stream()
                .filter(this::isGenericClient)
                .findFirst()
                .orElse(allClients.isEmpty() ? null : allClients.get(0));
        updateClientDisplay();
    }

    /* =========================== PANEL CATÁLOGO (65%) =========================== */

    private Node buildCatalogPanel() {
        VBox panel = new VBox();
        panel.getStyleClass().add("pos-catalog-panel");

        // Search & Categories header
        VBox topBar = new VBox(12);
        topBar.getStyleClass().add("pos-catalog-header");

        searchInput.setPromptText("Escanear código de barras o escribir producto... [F2]");
        searchInput.getStyleClass().add("pos-search-input");
        searchInput.textProperty().addListener((obs, o, n) -> {
            boolean hasText = n != null && !n.isEmpty();
            clearSearchBtn.setVisible(hasText);
            clearSearchBtn.setManaged(hasText);
            renderProducts();
        });
        searchInput.setOnAction(e -> handleBarcodeEnter());

        clearSearchBtn.setGraphic(Icons.icon("close", 13, "#64748B"));
        clearSearchBtn.getStyleClass().add("pos-clear-search-btn");
        clearSearchBtn.setVisible(false);
        clearSearchBtn.setManaged(false);
        clearSearchBtn.setOnAction(e -> clearSearch());

        Label f2Kbd = kbdBadge("F2");

        StackPane searchIcon = new StackPane(Icons.icon("barcode", 18, "#2563EB"));
        searchIcon.setPadding(new Insets(0, 0, 0, 12));
        searchIcon.setMouseTransparent(true);
        f2Kbd.setMouseTransparent(true);
        HBox rightSearchExtras = new HBox(6, clearSearchBtn, f2Kbd);
        rightSearchExtras.setAlignment(Pos.CENTER_RIGHT);
        rightSearchExtras.setPadding(new Insets(0, 10, 0, 0));
        rightSearchExtras.setPickOnBounds(false);

        StackPane searchWrap = new StackPane(searchInput, searchIcon, rightSearchExtras);
        StackPane.setAlignment(searchIcon, Pos.CENTER_LEFT);
        StackPane.setAlignment(rightSearchExtras, Pos.CENTER_RIGHT);
        HBox.setHgrow(searchWrap, Priority.ALWAYS);

        productCountBadge.getStyleClass().add("pos-count-badge");
        HBox countBox = new HBox(6, Icons.icon("box", 14, "#475569"), productCountBadge);
        countBox.setAlignment(Pos.CENTER);
        countBox.getStyleClass().add("pos-count-chip");

        Button refreshBtn = Ui.iconButton("refresh");
        Ui.tooltip(refreshBtn, "Actualizar catálogo");
        refreshBtn.setOnAction(e -> loadData());

        HBox searchRow = new HBox(10, searchWrap, countBox, refreshBtn);
        searchRow.setAlignment(Pos.CENTER_LEFT);

        categoryPillsBox.setAlignment(Pos.CENTER_LEFT);
        ScrollPane catScroll = new ScrollPane(categoryPillsBox);
        catScroll.setFitToHeight(true);
        catScroll.setVbarPolicy(ScrollPane.ScrollBarPolicy.NEVER);
        catScroll.setHbarPolicy(ScrollPane.ScrollBarPolicy.AS_NEEDED);
        catScroll.getStyleClass().add("pos-cat-scroll");

        topBar.getChildren().addAll(searchRow, catScroll);

        // Product Grid (responsive wrap length bound to viewport width)
        productGrid.setPadding(new Insets(16));
        productGrid.prefWrapLengthProperty().bind(catalogScroll.widthProperty().subtract(28));

        StackPane gridHolder = new StackPane(productGrid, buildEmptyCatalogState());
        gridHolder.setAlignment(Pos.TOP_LEFT);

        catalogScroll.setContent(gridHolder);
        catalogScroll.setFitToWidth(true);
        catalogScroll.getStyleClass().add("pos-grid-scroll");
        VBox.setVgrow(catalogScroll, Priority.ALWAYS);

        // Bottom Status Bar
        HBox statusBar = new HBox(12);
        statusBar.getStyleClass().add("pos-status-bar");
        statusBar.setAlignment(Pos.CENTER_LEFT);
        Label tip = new Label("Haz clic en cualquier tarjeta para añadir 1 unidad al ticket.");
        tip.getStyleClass().add("text-muted");
        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);

        statusBar.getChildren().addAll(
                Icons.icon("alert", 13, "#2563EB"),
                tip,
                spacer,
                legendDot("#10B981", "Stock lleno"),
                legendDot("#F59E0B", "Stock crítico"),
                legendDot("#EF4444", "Stock agotado")
        );

        panel.getChildren().addAll(topBar, catalogScroll, statusBar);
        return panel;
    }

    private HBox legendDot(String color, String text) {
        Region dot = new Region();
        dot.setMinSize(8, 8);
        dot.setMaxSize(8, 8);
        dot.setStyle("-fx-background-color: " + color + "; -fx-background-radius: 99;");
        Label label = new Label(text);
        label.setStyle("-fx-font-size: 11px; -fx-text-fill: #64748B; -fx-font-weight: 600;");
        HBox box = new HBox(5, dot, label);
        box.setAlignment(Pos.CENTER_LEFT);
        return box;
    }

    private VBox buildEmptyCatalogState() {
        emptyCatalogState.setAlignment(Pos.CENTER);
        emptyCatalogState.setPadding(new Insets(60, 20, 60, 20));
        emptyCatalogState.setMaxWidth(Double.MAX_VALUE);
        StackPane iconWrap = new StackPane(Icons.icon("search", 26, "#94A3B8"));
        iconWrap.setStyle("-fx-background-color: #E2E8F0; -fx-background-radius: 16; -fx-min-width: 56; -fx-min-height: 56; -fx-max-width: 56; -fx-max-height: 56;");
        Label title = new Label("No se encontraron productos");
        title.setStyle("-fx-font-size: 14px; -fx-font-weight: 700; -fx-text-fill: #1E293B;");
        Label sub = new Label("Prueba con otra palabra clave, código de producto o cambia la categoría.");
        sub.setStyle("-fx-font-size: 12px; -fx-text-fill: #64748B;");
        Button reset = Ui.secondary("Limpiar filtros y ver todos");
        reset.setOnAction(e -> clearSearch());
        emptyCatalogState.getChildren().addAll(iconWrap, title, sub, reset);
        emptyCatalogState.setVisible(false);
        emptyCatalogState.setManaged(false);
        return emptyCatalogState;
    }

    private void renderCategories() {
        categoryPillsBox.getChildren().clear();
        ToggleGroup group = new ToggleGroup();

        ToggleButton allBtn = categoryPill("Todos", null, group);
        allBtn.setSelected(selectedCategoryId == null);
        categoryPillsBox.getChildren().add(allBtn);

        for (CategoriaResponse cat : context.catalogs().categorias) {
            ToggleButton btn = categoryPill(cat.nombre() == null ? "Cat" : cat.nombre().trim(), cat.idCategoria(), group);
            btn.setSelected(cat.idCategoria() != null && cat.idCategoria().equals(selectedCategoryId));
            categoryPillsBox.getChildren().add(btn);
        }
    }

    private ToggleButton categoryPill(String text, Integer catId, ToggleGroup group) {
        ToggleButton btn = new ToggleButton(text);
        btn.setToggleGroup(group);
        btn.getStyleClass().add("pos-cat-pill");
        btn.setOnAction(e -> {
            selectedCategoryId = catId;
            renderProducts();
        });
        return btn;
    }

    private void renderProducts() {
        String term = searchInput.getText() == null ? "" : searchInput.getText().trim().toLowerCase();
        List<ProductoResponse> filtered = allProducts.stream().filter(p -> {
            boolean matchCat = selectedCategoryId == null
                    || (p.idCategoria() != null && selectedCategoryId.equals(p.idCategoria().idCategoria()));
            if (!matchCat) {
                return false;
            }
            if (term.isEmpty()) {
                return true;
            }
            return contains(p.nombreDescripcion(), term)
                    || contains(p.codigoBarras(), term)
                    || contains(p.codigoUnico(), term);
        }).toList();

        productCountBadge.setText(filtered.size() + (filtered.size() == 1 ? " ítem" : " ítems"));
        productGrid.getChildren().clear();

        boolean empty = filtered.isEmpty();
        emptyCatalogState.setVisible(empty);
        emptyCatalogState.setManaged(empty);
        productGrid.setVisible(!empty);
        productGrid.setManaged(!empty);

        for (ProductoResponse product : filtered) {
            productGrid.getChildren().add(productCard(product));
        }
    }

    private Node productCard(ProductoResponse p) {
        int stock = p.stockSeguro();
        boolean outOfStock = stock <= 0;
        boolean lowStock = !outOfStock && stock <= 10;

        VBox card = new VBox(8);
        card.getStyleClass().add("pos-product-card");
        if (outOfStock) {
            card.getStyleClass().add("pos-product-card-disabled");
        }
        card.setPrefWidth(210);
        card.setMinHeight(210);

        String catName = p.idCategoria() != null && p.idCategoria().nombre() != null
                ? p.idCategoria().nombre().trim().toUpperCase()
                : "GENERAL";
        Label catLabel = new Label(catName);
        catLabel.getStyleClass().add("pos-card-cat");

        Label stockBadge = new Label(outOfStock ? "Agotado" : "Stock: " + stock);
        stockBadge.getStyleClass().addAll("pos-stock-badge",
                outOfStock ? "pos-stock-out" : (lowStock ? "pos-stock-low" : "pos-stock-ok"));

        Region topSpacer = new Region();
        HBox.setHgrow(topSpacer, Priority.ALWAYS);
        HBox topRow = new HBox(6, catLabel, topSpacer, stockBadge);
        topRow.setAlignment(Pos.CENTER_LEFT);

        // Product image or placeholder
        StackPane imageBox = buildProductImageBox(p.imagenUrl());

        Label nameLabel = new Label(p.nombreDescripcion() == null ? "Sin nombre" : p.nombreDescripcion());
        nameLabel.getStyleClass().add("pos-card-title");
        nameLabel.setWrapText(true);
        nameLabel.setMaxHeight(36);

        String code = p.codigoBarras() != null && !p.codigoBarras().isBlank()
                ? p.codigoBarras()
                : (p.codigoUnico() != null ? p.codigoUnico() : "SKU-" + p.idProducto());
        Label codeLabel = new Label(code);
        codeLabel.getStyleClass().add("pos-card-code");

        Region midSpacer = new Region();
        VBox.setVgrow(midSpacer, Priority.ALWAYS);

        BigDecimal price = p.precioSeguro("precioVenta");
        Label priceLabel = new Label(Formatters.money(price));
        priceLabel.getStyleClass().add("pos-card-price");

        String unit = p.idUnidadMedida() != null && p.idUnidadMedida().nombre() != null
                ? p.idUnidadMedida().nombre()
                : "UND";
        Label unitLabel = new Label("/ " + unit);
        unitLabel.getStyleClass().add("pos-card-unit");

        StackPane addBadge = new StackPane(Icons.icon("plus", 13, outOfStock ? "#94A3B8" : "#2563EB"));
        addBadge.getStyleClass().add("pos-card-add-btn");
        Region botSpacer = new Region();
        HBox.setHgrow(botSpacer, Priority.ALWAYS);
        HBox bottomRow = new HBox(4, priceLabel, unitLabel, botSpacer, addBadge);
        bottomRow.setAlignment(Pos.CENTER_LEFT);

        card.getChildren().addAll(topRow, imageBox, nameLabel, codeLabel, midSpacer, bottomRow);
        if (!outOfStock) {
            card.setOnMouseClicked(e -> addToCart(p));
        }
        return card;
    }

    private StackPane buildProductImageBox(String imagenUrl) {
        StackPane box = new StackPane();
        box.getStyleClass().add("pos-card-image-box");
        box.setMinHeight(88);
        box.setPrefHeight(88);
        box.setMaxHeight(88);

        Node placeholder = Icons.icon("package", 28, "#94A3B8");
        box.getChildren().add(placeholder);

        Image img = resolveProductImage(imagenUrl);
        if (img != null && !img.isError()) {
            ImageView view = new ImageView(img);
            view.setFitWidth(176);
            view.setFitHeight(80);
            view.setPreserveRatio(true);
            view.setSmooth(true);
            box.getChildren().setAll(view);
            img.errorProperty().addListener((obs, o, isErr) -> {
                if (Boolean.TRUE.equals(isErr)) {
                    box.getChildren().setAll(placeholder);
                }
            });
        }
        return box;
    }

    private Image resolveProductImage(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return null;
        }
        String url = rawUrl.trim();
        return imageCache.computeIfAbsent(url, key -> {
            try {
                if (key.startsWith("data:image/")) {
                    int comma = key.indexOf(',');
                    if (comma > 0) {
                        byte[] bytes = Base64.getDecoder().decode(key.substring(comma + 1));
                        return new Image(new ByteArrayInputStream(bytes), 176, 80, true, true);
                    }
                    return null;
                }
                String resolved = key.startsWith("http://") || key.startsWith("https://")
                        ? key
                        : context.config().baseUrl() + (key.startsWith("/") ? key : "/" + key);
                return new Image(resolved, 176, 80, true, true, true);
            } catch (Exception ignored) {
                return null;
            }
        });
    }

    private void handleBarcodeEnter() {
        String term = searchInput.getText() == null ? "" : searchInput.getText().trim();
        if (term.isEmpty()) {
            return;
        }
        ProductoResponse exact = allProducts.stream()
                .filter(p -> (p.codigoBarras() != null && p.codigoBarras().equalsIgnoreCase(term))
                        || (p.codigoUnico() != null && p.codigoUnico().equalsIgnoreCase(term)))
                .findFirst()
                .orElse(null);

        if (exact != null) {
            addToCart(exact);
            clearSearch();
            return;
        }

        List<ProductoResponse> matches = allProducts.stream()
                .filter(p -> contains(p.nombreDescripcion(), term.toLowerCase())
                        || contains(p.codigoBarras(), term.toLowerCase())
                        || contains(p.codigoUnico(), term.toLowerCase()))
                .toList();
        if (matches.size() == 1) {
            addToCart(matches.get(0));
            clearSearch();
        }
    }

    private void clearSearch() {
        searchInput.clear();
        selectedCategoryId = null;
        renderCategories();
        renderProducts();
        focusSearch();
    }

    /* =========================== PANEL TICKET (35%) =========================== */

    private Node buildTicketPanel() {
        VBox panel = new VBox();
        panel.getStyleClass().add("pos-ticket-panel");

        // Header: Receipt Type + Client
        VBox header = new VBox(10);
        header.getStyleClass().add("pos-ticket-header");

        Label compLabel = new Label("TIPO DE COMPROBANTE");
        compLabel.getStyleClass().add("pos-section-label");
        seriesBadge.getStyleClass().add("pos-series-badge");
        Region sp = new Region();
        HBox.setHgrow(sp, Priority.ALWAYS);
        HBox compTop = new HBox(8, compLabel, sp, seriesBadge);
        compTop.setAlignment(Pos.CENTER_LEFT);

        ToggleGroup compGroup = new ToggleGroup();
        configureSegButton(btnBoleta, compGroup, true);
        configureSegButton(btnFactura, compGroup, false);
        configureSegButton(btnNota, compGroup, false);
        btnBoleta.setOnAction(e -> setReceiptType("Boleta"));
        btnFactura.setOnAction(e -> setReceiptType("Factura"));
        btnNota.setOnAction(e -> setReceiptType("Nota de Venta"));

        HBox compSeg = new HBox(4, btnBoleta, btnFactura, btnNota);
        compSeg.getStyleClass().add("pos-segmented");

        // Client Card
        VBox clientCard = new VBox(6);
        clientCard.getStyleClass().add("pos-client-card");

        Label cliTitle = new Label("CLIENTE ASIGNADO");
        cliTitle.getStyleClass().add("pos-section-label");
        Button changeClientBtn = new Button("Cambiar [F3]");
        changeClientBtn.getStyleClass().add("pos-link-btn");
        changeClientBtn.setOnAction(e -> openClientModal());
        Region csp = new Region();
        HBox.setHgrow(csp, Priority.ALWAYS);
        HBox cliTop = new HBox(6, cliTitle, csp, changeClientBtn);
        cliTop.setAlignment(Pos.CENTER_LEFT);

        StackPane avatar = new StackPane(Icons.icon("users", 15, "#475569"));
        avatar.getStyleClass().add("pos-client-avatar");
        clientNameLabel.setStyle("-fx-font-size: 12.5px; -fx-font-weight: 700; -fx-text-fill: #0F172A;");
        clientTagLabel.getStyleClass().add("pos-client-tag");
        HBox nameRow = new HBox(6, clientNameLabel, clientTagLabel);
        nameRow.setAlignment(Pos.CENTER_LEFT);
        clientDocLabel.setStyle("-fx-font-size: 11px; -fx-text-fill: #64748B; -fx-font-family: monospace;");
        VBox cliInfo = new VBox(2, nameRow, clientDocLabel);
        HBox.setHgrow(cliInfo, Priority.ALWAYS);
        HBox cliRow = new HBox(10, avatar, cliInfo);
        cliRow.setAlignment(Pos.CENTER_LEFT);

        clientWarningText.setWrapText(true);
        clientWarningText.setStyle("-fx-font-size: 11px; -fx-text-fill: #92400E; -fx-font-weight: 600;");
        clientWarningBox.getChildren().addAll(Icons.icon("alert", 13, "#D97706"), clientWarningText);
        clientWarningBox.setAlignment(Pos.CENTER_LEFT);
        clientWarningBox.getStyleClass().add("pos-warning-banner");
        clientWarningBox.setVisible(false);
        clientWarningBox.setManaged(false);

        clientCard.getChildren().addAll(cliTop, cliRow, clientWarningBox);
        header.getChildren().addAll(compTop, compSeg, clientCard);

        // Cart list
        HBox cols = new HBox(6,
                headerCol("Producto / Cantidad", 150),
                growCol(""),
                rightCol("Total", 70)
        );
        cols.getStyleClass().add("pos-cart-cols");

        emptyCartState.setAlignment(Pos.CENTER);
        emptyCartState.setPadding(new Insets(36, 16, 36, 16));
        StackPane emptyIcon = new StackPane(Icons.icon("cart", 24, "#94A3B8"));
        emptyIcon.setStyle("-fx-background-color: #F1F5F9; -fx-border-color: #E2E8F0; -fx-border-radius: 14; -fx-background-radius: 14; -fx-min-width: 52; -fx-min-height: 52; -fx-max-width: 52; -fx-max-height: 52;");
        Label emptyTitle = new Label("Ticket de venta vacío");
        emptyTitle.setStyle("-fx-font-size: 12.5px; -fx-font-weight: 700; -fx-text-fill: #334155;");
        Label emptySub = new Label("Escanea con la pistola o haz clic en los productos del catálogo.");
        emptySub.setWrapText(true);
        emptySub.setStyle("-fx-font-size: 11px; -fx-text-fill: #64748B; -fx-text-alignment: center;");
        emptyCartState.getChildren().addAll(emptyIcon, emptyTitle, emptySub);

        StackPane cartBody = new StackPane(cartItemsBox, emptyCartState);
        cartBody.setAlignment(Pos.TOP_CENTER);
        cartBody.setPadding(new Insets(8, 12, 8, 12));

        ScrollPane cartScroll = new ScrollPane(cartBody);
        cartScroll.setFitToWidth(true);
        cartScroll.getStyleClass().add("pos-cart-scroll");
        VBox.setVgrow(cartScroll, Priority.ALWAYS);

        // Payment Mode Section
        VBox paymentBox = buildPaymentModeBox();

        // Totals & Checkout Footer
        VBox footer = buildTotalsFooter();

        panel.getChildren().addAll(header, cols, cartScroll, paymentBox, footer);
        return panel;
    }

    private VBox buildPaymentModeBox() {
        VBox box = new VBox(8);
        box.getStyleClass().add("pos-payment-box");

        Label title = new Label("MODALIDAD DE PAGO");
        title.getStyleClass().add("pos-section-label");

        ToggleGroup modeGroup = new ToggleGroup();
        configureSegButton(btnContado, modeGroup, true);
        configureSegButton(btnCredito, modeGroup, false);
        btnContado.setOnAction(e -> setPaymentMode(false));
        btnCredito.setOnAction(e -> setPaymentMode(true));
        HBox modeSeg = new HBox(4, btnContado, btnCredito);
        modeSeg.getStyleClass().add("pos-segmented");

        cashMethodsGrid.setAlignment(Pos.CENTER_LEFT);

        // Credit section
        creditContainer.setVisible(false);
        creditContainer.setManaged(false);

        Label warnTitle = new Label("Crédito no permitido para cliente genérico");
        warnTitle.setStyle("-fx-font-size: 11.5px; -fx-font-weight: 700; -fx-text-fill: #9F1239;");
        Label warnSub = new Label("Asigna un cliente con DNI o RUC registrado.");
        warnSub.setStyle("-fx-font-size: 11px; -fx-text-fill: #BE123C;");
        Button assignBtn = new Button("Asignar Cliente Identificado [F3]");
        assignBtn.getStyleClass().add("pos-danger-btn");
        assignBtn.setMaxWidth(Double.MAX_VALUE);
        assignBtn.setOnAction(e -> openClientModal());
        creditGenericWarning.getStyleClass().add("pos-danger-banner");
        creditGenericWarning.getChildren().addAll(warnTitle, warnSub, assignBtn);

        creditInitialInput.getStyleClass().add("input");
        creditInitialInput.setPrefHeight(32);
        creditInitialInput.textProperty().addListener((obs, o, n) -> calculateCreditProjection());

        creditInstallmentsCombo.getItems().addAll(1, 2, 3, 4);
        creditInstallmentsCombo.setValue(3);
        creditInstallmentsCombo.setMaxWidth(Double.MAX_VALUE);
        creditInstallmentsCombo.setOnAction(e -> calculateCreditProjection());

        HBox creditInputs = new HBox(8,
                labeledMini("Inicial (S/)", creditInitialInput),
                labeledMini("Nº Cuotas", creditInstallmentsCombo)
        );

        creditBalanceLabel.setStyle("-fx-font-family: monospace; -fx-font-weight: 800; -fx-text-fill: #1D4ED8;");
        Region bsp = new Region();
        HBox.setHgrow(bsp, Priority.ALWAYS);
        HBox balRow = new HBox(new Label("Saldo por financiar:"), bsp, creditBalanceLabel);
        balRow.setStyle("-fx-font-size: 11px; -fx-font-weight: 600; -fx-text-fill: #334155;");

        VBox schedWrap = new VBox(5, balRow, creditScheduleBox);
        schedWrap.setStyle("-fx-background-color: #F8FAFC; -fx-padding: 8; -fx-background-radius: 8; -fx-border-color: #E2E8F0; -fx-border-radius: 8;");

        creditConfigForm.getChildren().addAll(creditInputs, schedWrap);
        creditContainer.getChildren().addAll(creditGenericWarning, creditConfigForm);

        box.getChildren().addAll(title, modeSeg, cashMethodsGrid, creditContainer);
        return box;
    }

    private VBox labeledMini(String label, Node control) {
        Label l = new Label(label);
        l.setStyle("-fx-font-size: 10px; -fx-font-weight: 700; -fx-text-fill: #64748B;");
        VBox v = new VBox(3, l, control);
        HBox.setHgrow(v, Priority.ALWAYS);
        return v;
    }

    private VBox buildTotalsFooter() {
        VBox footer = new VBox(6);
        footer.getStyleClass().add("pos-totals-footer");

        subtotalLabel.setStyle("-fx-font-family: monospace; -fx-font-weight: 700; -fx-text-fill: #334155;");
        igvLabel.setStyle("-fx-font-family: monospace; -fx-font-weight: 700; -fx-text-fill: #334155;");

        globalDiscountInput.setPrefWidth(68);
        globalDiscountInput.setMaxWidth(68);
        globalDiscountInput.setAlignment(Pos.CENTER_RIGHT);
        globalDiscountInput.getStyleClass().add("pos-mini-input");
        globalDiscountInput.textProperty().addListener((obs, o, n) -> recalculateTotals());

        Button globalModeBtn = new Button(globalDiscountPercent ? "%" : "S/");
        globalModeBtn.getStyleClass().add("pos-unit-toggle");
        globalModeBtn.setMinWidth(30);
        globalModeBtn.setPrefWidth(30);
        globalModeBtn.setOnAction(e -> {
            globalDiscountPercent = !globalDiscountPercent;
            globalModeBtn.setText(globalDiscountPercent ? "%" : "S/");
            recalculateTotals();
        });

        HBox globalDiscWrap = new HBox(4, globalDiscountInput, globalModeBtn);
        globalDiscWrap.setAlignment(Pos.CENTER_RIGHT);

        Region spDesc = new Region();
        HBox.setHgrow(spDesc, Priority.ALWAYS);
        HBox descRow = new HBox(8, new Label("Descuento Global"), spDesc, globalDiscWrap);
        descRow.setAlignment(Pos.CENTER_LEFT);
        descRow.setStyle("-fx-font-size: 12px; -fx-text-fill: #64748B;");

        Region sp1 = new Region();
        HBox.setHgrow(sp1, Priority.ALWAYS);
        HBox subRow = new HBox(new Label("Op. Gravada (Subtotal)"), sp1, subtotalLabel);
        subRow.setStyle("-fx-font-size: 12px; -fx-text-fill: #64748B;");

        Region sp2 = new Region();
        HBox.setHgrow(sp2, Priority.ALWAYS);
        HBox igvRow = new HBox(igvTitleLabel, sp2, igvLabel);
        igvRow.setStyle("-fx-font-size: 12px; -fx-text-fill: #64748B;");

        Label totalTitle = new Label("TOTAL A COBRAR");
        totalTitle.setStyle("-fx-font-size: 11.5px; -fx-font-weight: 800; -fx-text-fill: #334155;");
        itemsCountLabel.setStyle("-fx-font-size: 11px; -fx-text-fill: #94A3B8;");
        VBox leftTotal = new VBox(1, totalTitle, itemsCountLabel);

        totalLabel.getStyleClass().add("pos-grand-total");
        Region sp3 = new Region();
        HBox.setHgrow(sp3, Priority.ALWAYS);
        HBox totalRow = new HBox(leftTotal, sp3, totalLabel);
        totalRow.setAlignment(Pos.CENTER_LEFT);
        totalRow.setPadding(new Insets(6, 0, 4, 0));
        totalRow.setStyle("-fx-border-color: #E2E8F0 transparent transparent transparent; -fx-border-width: 1 0 0 0;");

        Button clearBtn = new Button("Limpiar [F9]");
        clearBtn.setGraphic(Icons.icon("trash", 14, "#475569"));
        clearBtn.getStyleClass().add("pos-clear-cart-btn");
        clearBtn.setPrefHeight(46);
        clearBtn.setOnAction(e -> promptClearCart());

        checkoutBtn.setGraphic(Icons.icon("check", 16, "#FFFFFF"));
        checkoutBtn.getStyleClass().add("pos-checkout-btn");
        checkoutBtn.setPrefHeight(46);
        checkoutBtn.setMaxWidth(Double.MAX_VALUE);
        HBox.setHgrow(checkoutBtn, Priority.ALWAYS);
        checkoutBtn.setOnAction(e -> openCheckoutModal());

        HBox actions = new HBox(8, clearBtn, checkoutBtn);
        footer.getChildren().addAll(descRow, subRow, igvRow, totalRow, actions);
        return footer;
    }

    private void configureSegButton(ToggleButton btn, ToggleGroup group, boolean selected) {
        btn.setToggleGroup(group);
        btn.setSelected(selected);
        btn.setMaxWidth(Double.MAX_VALUE);
        HBox.setHgrow(btn, Priority.ALWAYS);
        btn.getStyleClass().add("pos-seg-btn");
    }

    private Label headerCol(String text, double width) {
        Label l = new Label(text);
        l.setPrefWidth(width);
        l.setMinWidth(width);
        l.getStyleClass().add("pos-cart-col-lbl");
        return l;
    }

    private Label growCol(String text) {
        Label l = new Label(text);
        l.setMaxWidth(Double.MAX_VALUE);
        HBox.setHgrow(l, Priority.ALWAYS);
        l.getStyleClass().add("pos-cart-col-lbl");
        return l;
    }

    private Label rightCol(String text, double width) {
        Label l = headerCol(text, width);
        l.setAlignment(Pos.CENTER_RIGHT);
        return l;
    }

    /* =========================== LÓGICA DEL CARRITO =========================== */

    private void addToCart(ProductoResponse product) {
        BigDecimal price = product.precioSeguro("precioVenta");
        if (price.compareTo(BigDecimal.ZERO) <= 0) {
            context.navigator().toast("El producto no tiene precio de venta configurado.", true);
            return;
        }
        int stock = product.stockSeguro();
        if (stock <= 0) {
            context.navigator().toast("Producto sin stock disponible.", true);
            return;
        }
        CartLine existing = cart.stream()
                .filter(l -> l.product.idProducto().equals(product.idProducto()))
                .findFirst().orElse(null);

        if (existing != null) {
            if (existing.qty + 1 > stock) {
                context.navigator().toast("Stock insuficiente. Disponible: " + stock, true);
                return;
            }
            existing.qty++;
        } else {
            cart.add(new CartLine(product, price, 1));
        }
        renderCart();
        recalculateTotals();
    }

    private void renderCart() {
        cartItemsBox.getChildren().clear();
        boolean empty = cart.isEmpty();
        emptyCartState.setVisible(empty);
        emptyCartState.setManaged(empty);
        cartItemsBox.setVisible(!empty);
        cartItemsBox.setManaged(!empty);

        for (CartLine line : cart) {
            cartItemsBox.getChildren().add(cartRow(line));
        }
    }

    private Node cartRow(CartLine line) {
        Button minus = new Button("−");
        minus.getStyleClass().add("pos-qty-btn");
        minus.setMinSize(24, 24);
        minus.setPrefSize(24, 24);
        minus.setOnAction(e -> {
            if (line.qty > 1) {
                line.qty--;
            } else {
                cart.remove(line);
            }
            renderCart();
            recalculateTotals();
        });

        Label qtyLbl = new Label(String.valueOf(line.qty));
        qtyLbl.setMinWidth(28);
        qtyLbl.setPrefWidth(28);
        qtyLbl.setAlignment(Pos.CENTER);
        qtyLbl.getStyleClass().add("pos-qty-value");

        Button plus = new Button("+");
        plus.getStyleClass().add("pos-qty-btn");
        plus.setMinSize(24, 24);
        plus.setPrefSize(24, 24);
        plus.setDisable(line.qty >= line.product.stockSeguro());
        plus.setOnAction(e -> {
            if (line.qty < line.product.stockSeguro()) {
                line.qty++;
                renderCart();
                recalculateTotals();
            }
        });

        HBox qtyBox = new HBox(4, minus, qtyLbl, plus);
        qtyBox.setAlignment(Pos.CENTER_LEFT);
        qtyBox.setMinWidth(Region.USE_PREF_SIZE);
        qtyBox.setPrefWidth(88);

        Label name = new Label(line.product.nombreDescripcion());
        name.setWrapText(true);
        name.setStyle("-fx-font-size: 12px; -fx-font-weight: 700; -fx-text-fill: #0F172A;");
        HBox.setHgrow(name, Priority.ALWAYS);
        name.setMaxWidth(Double.MAX_VALUE);

        Button remove = new Button();
        remove.setGraphic(Icons.icon("trash", 13, "#94A3B8"));
        remove.getStyleClass().add("pos-remove-btn");
        remove.setMinWidth(24);
        remove.setOnAction(e -> {
            cart.remove(line);
            renderCart();
            recalculateTotals();
        });

        HBox topLine = new HBox(8, name, remove);
        topLine.setAlignment(Pos.CENTER_LEFT);

        Label unitPrice = new Label(Formatters.money(line.price) + " c/u");
        unitPrice.setStyle("-fx-font-family: monospace; -fx-font-size: 11px; -fx-text-fill: #64748B;");

        Label descLbl = new Label("Desc:");
        descLbl.setStyle("-fx-font-size: 10.5px; -fx-text-fill: #64748B; -fx-font-weight: 600;");

        TextField descInput = new TextField(line.discountInputVal.compareTo(BigDecimal.ZERO) == 0 ? "" : line.discountInputVal.toPlainString());
        descInput.setPromptText("0");
        descInput.setMinWidth(44);
        descInput.setPrefWidth(44);
        descInput.setAlignment(Pos.CENTER_RIGHT);
        descInput.getStyleClass().add("pos-mini-input");

        Button descModeBtn = new Button(line.discountPercent ? "%" : "S/");
        descModeBtn.getStyleClass().add("pos-unit-toggle");
        descModeBtn.setMinWidth(26);
        descModeBtn.setPrefWidth(26);

        HBox descWrap = new HBox(3, descLbl, descInput, descModeBtn);
        descWrap.setAlignment(Pos.CENTER_LEFT);

        Region rowSpacer = new Region();
        HBox.setHgrow(rowSpacer, Priority.ALWAYS);

        Label sub = new Label(Formatters.money(line.subtotal()));
        sub.setAlignment(Pos.CENTER_RIGHT);
        sub.setStyle("-fx-font-family: monospace; -fx-font-size: 12.5px; -fx-font-weight: 800; -fx-text-fill: #0F172A;");

        Runnable refreshLineDiscount = () -> {
            line.discountInputVal = Formatters.parseMoney(descInput.getText()).max(BigDecimal.ZERO);
            sub.setText(Formatters.money(line.subtotal()));
            recalculateTotals();
        };
        descInput.textProperty().addListener((obs, o, n) -> refreshLineDiscount.run());
        descModeBtn.setOnAction(e -> {
            line.discountPercent = !line.discountPercent;
            descModeBtn.setText(line.discountPercent ? "%" : "S/");
            refreshLineDiscount.run();
        });

        HBox bottomLine = new HBox(8, qtyBox, unitPrice, descWrap, rowSpacer, sub);
        bottomLine.setAlignment(Pos.CENTER_LEFT);

        VBox row = new VBox(5, topLine, bottomLine);
        row.getStyleClass().add("pos-cart-row");
        return row;
    }

    private BigDecimal itemsSubtotal() {
        return cart.stream()
                .map(CartLine::subtotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal globalDiscountValue(BigDecimal itemsTotal) {
        BigDecimal raw = Formatters.parseMoney(globalDiscountInput.getText()).max(BigDecimal.ZERO);
        if (globalDiscountPercent) {
            BigDecimal pct = raw.min(HUNDRED);
            return itemsTotal.multiply(pct).divide(HUNDRED, 2, RoundingMode.HALF_UP)
                    .min(itemsTotal);
        }
        return raw.min(itemsTotal).setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal[] calculateBreakdown() {
        BigDecimal itemsTotal = itemsSubtotal();
        BigDecimal globalDesc = globalDiscountValue(itemsTotal);
        BigDecimal base = itemsTotal.subtract(globalDesc).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal igv = base.multiply(IGV_RATE).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = base.add(igv).setScale(2, RoundingMode.HALF_UP);
        return new BigDecimal[]{base, igv, total, globalDesc};
    }

    private BigDecimal cartTotal() {
        return calculateBreakdown()[2];
    }

    private void recalculateTotals() {
        BigDecimal[] parts = calculateBreakdown();
        subtotalLabel.setText(Formatters.money(parts[0]));
        igvLabel.setText(Formatters.money(parts[1]));
        igvTitleLabel.setText("IGV (18%)");
        totalLabel.setText(Formatters.money(parts[2]));

        int units = cart.stream().mapToInt(l -> l.qty).sum();
        itemsCountLabel.setText(units + (units == 1 ? " producto seleccionado" : " productos seleccionados"));
        checkoutBtn.setDisable(cart.isEmpty());
        calculateCreditProjection();
    }

    private void setReceiptType(String type) {
        this.receiptType = type;
        seriesBadge.setText(switch (type) {
            case "Factura" -> "Serie: F001";
            case "Nota de Venta" -> "Serie: NV01";
            default -> "Serie: B001";
        });
        validateClientForReceipt();
        recalculateTotals();
    }

    private void setPaymentMode(boolean credit) {
        this.creditMode = credit;
        cashMethodsGrid.setVisible(!credit);
        cashMethodsGrid.setManaged(!credit);
        creditContainer.setVisible(credit);
        creditContainer.setManaged(credit);
        updateCreditSectionVisibility();
        calculateCreditProjection();
    }

    private void renderCashMethods() {
        cashMethodsGrid.getChildren().clear();
        List<MetodoPagoResponse> methods = context.catalogs().metodosPago;
        if (methods.isEmpty()) {
            Label empty = new Label("Cargando métodos de pago...");
            empty.getStyleClass().add("text-muted");
            cashMethodsGrid.getChildren().add(empty);
            return;
        }
        if (selectedMethod == null) {
            selectedMethod = methods.get(0);
        }
        ToggleGroup group = new ToggleGroup();
        int count = Math.min(4, methods.size());
        for (int i = 0; i < count; i++) {
            MetodoPagoResponse m = methods.get(i);
            ToggleButton btn = new ToggleButton(m.nombre());
            btn.setToggleGroup(group);
            btn.setMinWidth(0);
            btn.setPrefWidth(10);
            btn.setMaxWidth(Double.MAX_VALUE);
            HBox.setHgrow(btn, Priority.ALWAYS);
            btn.getStyleClass().add("pos-method-btn");
            btn.setSelected(selectedMethod != null && selectedMethod.idMetodoPago().equals(m.idMetodoPago()));
            btn.setOnAction(e -> selectedMethod = m);
            cashMethodsGrid.getChildren().add(btn);
        }
    }

    private void updateClientDisplay() {
        if (selectedClient == null) {
            clientNameLabel.setText("CLIENTES VARIOS");
            clientTagLabel.setText("Genérico");
            clientDocLabel.setText("DNI/RUC: 00000000");
        } else {
            boolean generic = isGenericClient(selectedClient);
            clientNameLabel.setText(selectedClient.nombreRazonSocial());
            clientTagLabel.setText(generic ? "Genérico" : "Identificado");
            String tipoDoc = selectedClient.tipoDocumento() == null ? "DOC" : selectedClient.tipoDocumento();
            String numDoc = selectedClient.numeroDocumento() == null ? "---" : selectedClient.numeroDocumento();
            clientDocLabel.setText(tipoDoc + ": " + numDoc);
        }
        validateClientForReceipt();
        updateCreditSectionVisibility();
    }

    private void validateClientForReceipt() {
        boolean needsRuc = "Factura".equals(receiptType);
        boolean hasRuc = selectedClient != null
                && selectedClient.numeroDocumento() != null
                && selectedClient.numeroDocumento().trim().length() == 11;
        boolean show = needsRuc && !hasRuc;
        clientWarningText.setText("La Factura requiere un cliente con RUC válido (11 dígitos).");
        clientWarningBox.setVisible(show);
        clientWarningBox.setManaged(show);
    }

    private void updateCreditSectionVisibility() {
        boolean generic = selectedClient == null || isGenericClient(selectedClient);
        creditGenericWarning.setVisible(generic);
        creditGenericWarning.setManaged(generic);
        creditConfigForm.setVisible(!generic);
        creditConfigForm.setManaged(!generic);
    }

    private void calculateCreditProjection() {
        creditScheduleBox.getChildren().clear();
        BigDecimal total = cartTotal();
        BigDecimal inicial = Formatters.parseMoney(creditInitialInput.getText()).min(total);
        BigDecimal balance = total.subtract(inicial).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        creditBalanceLabel.setText(Formatters.money(balance));

        int n = parsedInstallments();
        if (balance.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        BigDecimal base = balance.divide(BigDecimal.valueOf(n), 2, RoundingMode.DOWN);
        LocalDate start = LocalDate.now().plusMonths(1);
        for (int i = 0; i < n; i++) {
            BigDecimal amount = (i == n - 1)
                    ? balance.subtract(base.multiply(BigDecimal.valueOf(n - 1))).setScale(2, RoundingMode.HALF_UP)
                    : base;
            LocalDate due = start.plusMonths(i);
            Label left = new Label("Cuota " + (i + 1) + "/" + n + " (" + DATE_FMT.format(due) + ")");
            Label right = new Label(Formatters.money(amount));
            right.setStyle("-fx-font-weight: 700;");
            Region sp = new Region();
            HBox.setHgrow(sp, Priority.ALWAYS);
            HBox row = new HBox(left, sp, right);
            row.setStyle("-fx-font-family: monospace; -fx-font-size: 10.5px; -fx-text-fill: #475569;");
            creditScheduleBox.getChildren().add(row);
        }
    }

    private boolean isGenericClient(EntidadResponse c) {
        if (c == null) {
            return true;
        }
        String doc = c.numeroDocumento() == null ? "" : c.numeroDocumento().trim();
        String name = c.nombreRazonSocial() == null ? "" : c.nombreRazonSocial().trim();
        return "00000000".equals(doc) || "CLIENTES VARIOS".equalsIgnoreCase(name);
    }

    /* =========================== MODALES =========================== */

    void promptClearCart() {
        if (cart.isEmpty()) {
            return;
        }
        if (ModalDialog.confirm(context.navigator().ownerWindow(),
                "¿Limpiar orden de venta actual?",
                "Se eliminarán todos los productos del ticket actual.",
                "Sí, Limpiar Todo", true)) {
            cart.clear();
            globalDiscountInput.setText("0.00");
            creditInitialInput.setText("0.00");
            renderCart();
            recalculateTotals();
            focusSearch();
        }
    }

    void openClientModal() {
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(),
                "Seleccionar / Buscar Cliente",
                "Escribe DNI, RUC o Razón Social (Enter para seleccionar)");
        dialog.width(560);

        TextField queryInput = Ui.input("Buscar por DNI, RUC o Nombre...");
        VBox resultsBox = new VBox(6);
        ScrollPane scroll = new ScrollPane(resultsBox);
        scroll.setFitToWidth(true);
        scroll.setPrefHeight(220);
        scroll.setStyle("-fx-background-color: transparent; -fx-background: transparent;");

        List<EntidadResponse> currentMatches = new ArrayList<>();
        Runnable renderList = () -> {
            resultsBox.getChildren().clear();
            currentMatches.clear();
            String q = queryInput.getText() == null ? "" : queryInput.getText().trim().toLowerCase();

            if (q.isEmpty()) {
                allClients.stream()
                        .filter(this::isGenericClient)
                        .findFirst()
                        .ifPresent(currentMatches::add);
                allClients.stream()
                        .filter(c -> !isGenericClient(c))
                        .limit(5)
                        .forEach(currentMatches::add);
            } else {
                // Coincidencia exacta por documento -> mostrar solo ese cliente
                List<EntidadResponse> exactDoc = allClients.stream()
                        .filter(c -> c.numeroDocumento() != null && c.numeroDocumento().trim().equalsIgnoreCase(q))
                        .toList();
                if (!exactDoc.isEmpty()) {
                    currentMatches.addAll(exactDoc);
                } else {
                    allClients.stream()
                            .filter(c -> contains(c.nombreRazonSocial(), q) || contains(c.numeroDocumento(), q))
                            .limit(12)
                            .forEach(currentMatches::add);
                }
            }

            if (currentMatches.isEmpty()) {
                Label empty = new Label("No se encontró ningún cliente con \"" + queryInput.getText().trim() + "\".");
                empty.getStyleClass().add("text-muted");
                resultsBox.getChildren().add(empty);
                return;
            }
            for (EntidadResponse client : currentMatches) {
                HBox item = new HBox(10);
                item.setAlignment(Pos.CENTER_LEFT);
                item.getStyleClass().add("pos-client-option");
                Label name = new Label(client.nombreRazonSocial());
                name.setStyle("-fx-font-weight: 700; -fx-font-size: 12.5px; -fx-text-fill: #0F172A;");
                Label doc = new Label((client.tipoDocumento() == null ? "DOC" : client.tipoDocumento())
                        + ": " + (client.numeroDocumento() == null ? "---" : client.numeroDocumento()));
                doc.setStyle("-fx-font-family: monospace; -fx-font-size: 11px; -fx-text-fill: #64748B;");
                VBox info = new VBox(2, name, doc);
                HBox.setHgrow(info, Priority.ALWAYS);
                Label selectBadge = new Label("Seleccionar");
                selectBadge.getStyleClass().add("pos-client-select-badge");
                item.getChildren().addAll(Icons.icon("users", 15, "#2563EB"), info, selectBadge);
                item.setOnMouseClicked(e -> {
                    selectedClient = client;
                    updateClientDisplay();
                    dialog.close();
                });
                resultsBox.getChildren().add(item);
            }
        };

        queryInput.textProperty().addListener((obs, o, n) -> renderList.run());
        queryInput.setOnAction(e -> {
            if (!currentMatches.isEmpty()) {
                selectedClient = currentMatches.get(0);
                updateClientDisplay();
                dialog.close();
            }
        });
        renderList.run();
        Platform.runLater(queryInput::requestFocus);

        // Quick New Client inline form
        VBox quickForm = new VBox(8);
        quickForm.setStyle("-fx-background-color: #F8FAFC; -fx-padding: 12; -fx-background-radius: 10; -fx-border-color: #E2E8F0; -fx-border-radius: 10;");
        quickForm.setVisible(false);
        quickForm.setManaged(false);

        ComboBox<String> docType = new ComboBox<>();
        docType.getItems().addAll("DNI", "RUC");
        docType.setValue("DNI");
        TextField docNumber = Ui.input("Número de documento");
        TextField fullName = Ui.input("Razón Social o Nombre Completo");
        Label formErr = new Label();
        formErr.getStyleClass().add("text-danger");

        Button saveQuick = Ui.primary("Guardar y Seleccionar", "check");
        saveQuick.setOnAction(e -> {
            String doc = docNumber.getText() == null ? "" : docNumber.getText().trim();
            String name = fullName.getText() == null ? "" : fullName.getText().trim();
            if (doc.isEmpty() || name.isEmpty()) {
                formErr.setText("Completa el documento y el nombre.");
                return;
            }
            Integer tipoClienteId = context.catalogs().tiposEntidad.stream()
                    .filter(t -> "CLIENTE".equalsIgnoreCase(t.nombre()))
                    .map(TipoEntidadResponse::idTipoEntidad)
                    .findFirst().orElse(1);
            Integer estadoActivo = context.catalogs().idEstadoActivo();
            EntidadRequest req = new EntidadRequest(name, docType.getValue(), doc, null, null, null,
                    tipoClienteId, estadoActivo != null ? estadoActivo : 1);
            saveQuick.setDisable(true);
            Async.supply(() -> context.entities().create(req),
                    created -> {
                        saveQuick.setDisable(false);
                        allClients.add(0, created);
                        selectedClient = created;
                        updateClientDisplay();
                        dialog.close();
                        context.navigator().toast("Cliente registrado y seleccionado.", false);
                    },
                    err -> {
                        saveQuick.setDisable(false);
                        formErr.setText(err instanceof ApiException api ? api.getMessage() : "No se pudo registrar.");
                    });
        });

        HBox docRow = new HBox(8, docType, docNumber);
        HBox.setHgrow(docNumber, Priority.ALWAYS);
        quickForm.getChildren().addAll(docRow, fullName, formErr, saveQuick);

        Button toggleQuick = Ui.secondary("+ Registrar Nuevo Cliente Rápido");
        toggleQuick.setOnAction(e -> {
            boolean show = !quickForm.isVisible();
            quickForm.setVisible(show);
            quickForm.setManaged(show);
        });

        VBox content = new VBox(12, queryInput, scroll, toggleQuick, quickForm);
        dialog.content(content);
        dialog.hideSubmit();
        dialog.cancelText("Cerrar [ESC]");
        dialog.show();
    }

    void openCheckoutModal() {
        if (cart.isEmpty()) {
            context.navigator().toast("Agrega al menos un producto al ticket.", true);
            return;
        }
        if (selectedClient == null) {
            context.navigator().toast("Selecciona un cliente.", true);
            return;
        }
        if ("Factura".equals(receiptType)) {
            String doc = selectedClient.numeroDocumento() == null ? "" : selectedClient.numeroDocumento().trim();
            if (doc.length() != 11) {
                context.navigator().toast("La Factura requiere un cliente con RUC de 11 dígitos.", true);
                openClientModal();
                return;
            }
        }
        if (creditMode && isGenericClient(selectedClient)) {
            context.navigator().toast("Para ventas a crédito debes asignar un cliente identificado.", true);
            openClientModal();
            return;
        }
        if (!creditMode && selectedMethod == null) {
            context.navigator().toast("No hay método de pago disponible.", true);
            return;
        }

        BigDecimal total = cartTotal();
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(),
                "Procesar Cobro de Venta",
                receiptType + " · Cliente: " + selectedClient.nombreRazonSocial());
        dialog.width(560);

        VBox body = new VBox(14);

        // Total banner
        Label modeSummary = new Label(creditMode
                ? "Modalidad: A Crédito"
                : "Modalidad: Al Contado (" + selectedMethod.nombre() + ")");
        modeSummary.setStyle("-fx-font-size: 11.5px; -fx-text-fill: #2563EB; -fx-font-weight: 600;");
        Label totalVal = new Label(Formatters.money(total));
        totalVal.setStyle("-fx-font-size: 26px; -fx-font-weight: 900; -fx-font-family: monospace; -fx-text-fill: #0F172A;");
        Region sp = new Region();
        HBox.setHgrow(sp, Priority.ALWAYS);
        HBox totalBanner = new HBox(new VBox(2, new Label("TOTAL A PAGAR"), modeSummary), sp, totalVal);
        totalBanner.setAlignment(Pos.CENTER_LEFT);
        totalBanner.setStyle("-fx-background-color: #EFF6FF; -fx-border-color: #BFDBFE; -fx-border-radius: 12; -fx-background-radius: 12; -fx-padding: 14;");
        body.getChildren().add(totalBanner);

        List<PaymentPart> paymentParts = new ArrayList<>();
        Label vueltoTitle = new Label("VUELTO A ENTREGAR");
        vueltoTitle.setStyle("-fx-font-size: 11px; -fx-font-weight: 800; -fx-text-fill: #334155;");
        Label vueltoVal = new Label("S/ 0.00");
        vueltoVal.setMinWidth(Region.USE_PREF_SIZE);
        Label vueltoSub = new Label("Pago conforme");
        HBox vueltoBox = new HBox(12);

        if (!creditMode) {
            VBox paymentsListBox = new VBox(8);
            paymentsListBox.setPadding(new Insets(4, 2, 4, 2));
            ScrollPane paymentsScroll = new ScrollPane(paymentsListBox);
            paymentsScroll.setFitToWidth(true);
            paymentsScroll.setMinHeight(92);
            paymentsScroll.setPrefHeight(148);
            paymentsScroll.setMaxHeight(185);
            paymentsScroll.setStyle("-fx-background-color: transparent; -fx-background: transparent;");

            Runnable updateChange = () -> {
                BigDecimal sum = paymentParts.stream()
                        .map(p -> Formatters.parseMoney(p.amountInput.getText()).max(BigDecimal.ZERO))
                        .reduce(BigDecimal.ZERO, BigDecimal::add)
                        .setScale(2, RoundingMode.HALF_UP);
                BigDecimal diff = sum.subtract(total);
                dialog.clearError();
                if (diff.compareTo(BigDecimal.ZERO) < 0) {
                    vueltoTitle.setText("SALDO PENDIENTE");
                    vueltoTitle.setStyle("-fx-font-size: 11px; -fx-font-weight: 800; -fx-text-fill: #92400E;");
                    vueltoVal.setText(Formatters.money(diff.abs()));
                    vueltoVal.setStyle("-fx-font-size: 20px; -fx-font-family: monospace; -fx-font-weight: 900; -fx-text-fill: #B45309;");
                    vueltoSub.setText("Pagado: " + Formatters.money(sum));
                    vueltoSub.setStyle("-fx-font-size: 11.5px; -fx-text-fill: #92400E; -fx-font-weight: 600;");
                    vueltoBox.setStyle("-fx-background-color: #FFFBEB; -fx-border-color: #FDE68A; -fx-border-radius: 12; -fx-background-radius: 12; -fx-padding: 12 14;");
                } else {
                    vueltoTitle.setText("VUELTO A ENTREGAR");
                    vueltoTitle.setStyle("-fx-font-size: 11px; -fx-font-weight: 800; -fx-text-fill: #065F46;");
                    vueltoVal.setText(Formatters.money(diff));
                    vueltoVal.setStyle("-fx-font-size: 22px; -fx-font-family: monospace; -fx-font-weight: 900; -fx-text-fill: #047857;");
                    vueltoSub.setText("Pagado: " + Formatters.money(sum) + " · Conforme");
                    vueltoSub.setStyle("-fx-font-size: 11.5px; -fx-text-fill: #065F46; -fx-font-weight: 600;");
                    vueltoBox.setStyle("-fx-background-color: #ECFDF5; -fx-border-color: #A7F3D0; -fx-border-radius: 12; -fx-background-radius: 12; -fx-padding: 12 14;");
                }
            };

            java.util.function.BiConsumer<MetodoPagoResponse, BigDecimal> addPaymentRow = (method, initialAmt) -> {
                ComboBox<MetodoPagoResponse> combo = new ComboBox<>();
                combo.getItems().setAll(context.catalogs().metodosPago);
                combo.setValue(method != null ? method : context.catalogs().metodosPago.get(0));
                combo.setPrefWidth(185);
                combo.setMinWidth(150);

                TextField amtInput = new TextField(initialAmt.setScale(2, RoundingMode.HALF_UP).toPlainString());
                amtInput.setStyle("-fx-font-size: 15px; -fx-font-family: monospace; -fx-font-weight: 800;");
                HBox.setHgrow(amtInput, Priority.ALWAYS);
                amtInput.textProperty().addListener((obs, o, n) -> updateChange.run());

                PaymentPart part = new PaymentPart(combo, amtInput);
                paymentParts.add(part);

                Button delBtn = Ui.iconButton("trash");
                delBtn.setOnAction(e -> {
                    if (paymentParts.size() > 1) {
                        paymentParts.remove(part);
                        paymentsListBox.getChildren().remove(delBtn.getParent());
                        updateChange.run();
                    }
                });

                HBox row = new HBox(8, combo, amtInput, delBtn);
                row.setAlignment(Pos.CENTER_LEFT);
                paymentsListBox.getChildren().add(row);
                updateChange.run();
                Platform.runLater(() -> paymentsScroll.setVvalue(1.0));
            };

            addPaymentRow.accept(selectedMethod, total);

            HBox denoms = new HBox(6,
                    denomBtn("Exacto", () -> paymentParts.get(0).amountInput.setText(total.toPlainString())),
                    denomBtn("S/ 20", () -> paymentParts.get(0).amountInput.setText("20.00")),
                    denomBtn("S/ 50", () -> paymentParts.get(0).amountInput.setText("50.00")),
                    denomBtn("S/ 100", () -> paymentParts.get(0).amountInput.setText("100.00")),
                    denomBtn("S/ 200", () -> paymentParts.get(0).amountInput.setText("200.00"))
            );

            Button addPartialBtn = Ui.secondary("+ Agregar pago parcial");
            addPartialBtn.setOnAction(e -> {
                BigDecimal currentSum = paymentParts.stream()
                        .map(p -> Formatters.parseMoney(p.amountInput.getText()).max(BigDecimal.ZERO))
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
                BigDecimal remaining = total.subtract(currentSum).max(BigDecimal.ZERO);
                List<MetodoPagoResponse> methods = context.catalogs().metodosPago;
                MetodoPagoResponse next = methods.get(paymentParts.size() % methods.size());
                addPaymentRow.accept(next, remaining);
            });

            VBox leftVuelto = new VBox(2, vueltoTitle, vueltoSub);
            HBox.setHgrow(leftVuelto, Priority.ALWAYS);
            vueltoBox.getChildren().addAll(leftVuelto, vueltoVal);
            vueltoBox.setAlignment(Pos.CENTER_LEFT);
            updateChange.run();

            body.getChildren().addAll(denoms, Ui.field("Pagos (Contado / Parciales)", paymentsScroll), addPartialBtn, vueltoBox);
        } else {
            BigDecimal inicial = Formatters.parseMoney(creditInitialInput.getText()).min(total);
            BigDecimal saldo = total.subtract(inicial).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            VBox creditInfo = new VBox(6,
                    new Label("Inicial recibida: " + Formatters.money(inicial)),
                    new Label("Saldo a financiar: " + Formatters.money(saldo) + " en " + parsedInstallments() + " cuotas mensuales"));
            creditInfo.setStyle("-fx-background-color: #F8FAFC; -fx-padding: 12; -fx-background-radius: 10; -fx-border-color: #E2E8F0; -fx-border-radius: 10;");
            body.getChildren().add(creditInfo);
        }

        dialog.content(body);
        dialog.submitText("Confirmar y Cerrar Venta");
        dialog.cancelText("Cancelar [ESC]");
        dialog.onSubmit(() -> submitSale(dialog, total, paymentParts));
        dialog.show();
    }

    private Button denomBtn(String label, Runnable action) {
        Button b = Ui.secondary(label);
        b.setMaxWidth(Double.MAX_VALUE);
        HBox.setHgrow(b, Priority.ALWAYS);
        b.setStyle("-fx-font-family: monospace; -fx-font-weight: 700;");
        b.setOnAction(e -> action.run());
        return b;
    }

    private void submitSale(ModalDialog dialog, BigDecimal total, List<PaymentPart> paymentParts) {
        dialog.clearError();
        BigDecimal received = paymentParts.stream()
                .map(p -> Formatters.parseMoney(p.amountInput.getText()).max(BigDecimal.ZERO))
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        if (!creditMode && received.compareTo(total) < 0) {
            dialog.showError("El monto pagado (" + Formatters.money(received)
                    + ") es menor al total a cobrar (" + Formatters.money(total) + ").");
            return;
        }
        BigDecimal[] parts = calculateBreakdown();
        BigDecimal subtotal = parts[0];
        BigDecimal igv = parts[1];
        BigDecimal globalDiscount = parts[3];

        List<PagoRequest> pagos = new ArrayList<>();
        List<CuotaRequest> cuotas = new ArrayList<>();

        if (!creditMode) {
            BigDecimal remainingToApply = total;
            long ts = System.currentTimeMillis();
            for (int i = 0; i < paymentParts.size() && remainingToApply.compareTo(BigDecimal.ZERO) > 0; i++) {
                PaymentPart part = paymentParts.get(i);
                BigDecimal rawAmt = Formatters.parseMoney(part.amountInput.getText()).max(BigDecimal.ZERO);
                if (rawAmt.compareTo(BigDecimal.ZERO) <= 0 || part.methodCombo.getValue() == null) {
                    continue;
                }
                BigDecimal applied = rawAmt.min(remainingToApply).setScale(2, RoundingMode.HALF_UP);
                pagos.add(new PagoRequest(applied, "POS-" + ts + "-" + (i + 1),
                        part.methodCombo.getValue().idMetodoPago(), null));
                remainingToApply = remainingToApply.subtract(applied);
            }
            if (pagos.isEmpty()) {
                dialog.showError("Ingresa al menos un pago válido.");
                return;
            }
        } else {
            Integer estadoCuota = context.catalogs().idEstadoCuotaPorCobrar();
            if (estadoCuota == null) {
                dialog.showError("El backend no tiene estado de cuota POR COBRAR.");
                return;
            }
            BigDecimal inicial = Formatters.parseMoney(creditInitialInput.getText()).min(total);
            if (inicial.compareTo(BigDecimal.ZERO) > 0 && !context.catalogs().metodosPago.isEmpty()) {
                MetodoPagoResponse cashMethod = context.catalogs().metodosPago.get(0);
                pagos.add(new PagoRequest(inicial, "INI-" + System.currentTimeMillis(),
                        cashMethod.idMetodoPago(), null));
            }
            BigDecimal balance = total.subtract(inicial).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            int n = parsedInstallments();
            if (balance.compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal base = balance.divide(BigDecimal.valueOf(n), 2, RoundingMode.DOWN);
                LocalDate start = LocalDate.now().plusMonths(1);
                for (int i = 0; i < n; i++) {
                    BigDecimal amount = (i == n - 1)
                            ? balance.subtract(base.multiply(BigDecimal.valueOf(n - 1))).setScale(2, RoundingMode.HALF_UP)
                            : base;
                    cuotas.add(new CuotaRequest(i + 1, start.plusMonths(i), amount, estadoCuota, null));
                }
            }
        }

        List<DetalleVentaRequest> detalles = cart.stream().map(l -> new DetalleVentaRequest(
                l.qty, l.price, l.discountAmount(), l.subtotal(), null,
                l.product.idProducto(), null)).toList();

        VentaRequest request = new VentaRequest(
                null, null, receiptType, LocalDateTime.now().withNano(0),
                total, subtotal, globalDiscount,
                selectedClient.idEntidad(), 8, context.session().idUsuario(),
                detalles, pagos.isEmpty() ? null : pagos, cuotas.isEmpty() ? null : cuotas);

        List<CartLine> soldLines = new ArrayList<>(cart);
        EntidadResponse soldClient = selectedClient;
        String soldReceiptType = receiptType;
        BigDecimal vuelto = creditMode ? BigDecimal.ZERO : received.subtract(total).max(BigDecimal.ZERO);

        dialog.setBusy(true);
        Async.supply(() -> context.sales().create(request),
                venta -> {
                    dialog.setBusy(false);
                    dialog.close();
                    cart.clear();
                    globalDiscountInput.setText("0.00");
                    creditInitialInput.setText("0.00");
                    renderCart();
                    recalculateTotals();
                    loadData();
                    context.navigator().toast("Venta registrada: " + venta.serieCorrelativa(), false);
                    showThermalReceiptModal(venta, soldLines, soldClient, soldReceiptType, subtotal, igv, globalDiscount, total, vuelto);
                },
                err -> {
                    dialog.setBusy(false);
                    dialog.showError(err instanceof ApiException api ? api.getMessage() : "Error al registrar la venta.");
                });
    }

    private void showThermalReceiptModal(VentaResponse venta, List<CartLine> lines, EntidadResponse client,
                                         String compType, BigDecimal subtotal, BigDecimal igv,
                                         BigDecimal globalDiscount, BigDecimal total, BigDecimal vuelto) {
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(),
                "Vista Previa - Impresora Térmica 80mm",
                "Comprobante generado: " + venta.serieCorrelativa());
        dialog.width(410);

        StringBuilder sb = new StringBuilder();
        sb.append("        SOLDA-MASTER S.A.C.\n");
        sb.append("   Ferretería y Suministros Ind.\n");
        sb.append("        RUC: 20601234567\n");
        sb.append("--------------------------------\n");
        sb.append(compType.toUpperCase()).append(": ").append(venta.serieCorrelativa()).append("\n");
        sb.append("FECHA: ").append(TICKET_FMT.format(LocalDateTime.now())).append("\n");
        sb.append("CAJERO: ").append(context.session().displayName()).append("\n");
        sb.append("CLIENTE: ").append(client != null ? client.nombreRazonSocial() : "CLIENTES VARIOS").append("\n");
        if (client != null && client.numeroDocumento() != null) {
            sb.append("DOC: ").append(client.numeroDocumento()).append("\n");
        }
        sb.append("--------------------------------\n");
        sb.append("CANT  DESCRIPCION        TOTAL\n");
        sb.append("--------------------------------\n");
        for (CartLine l : lines) {
            String desc = l.product.nombreDescripcion();
            if (desc.length() > 18) {
                desc = desc.substring(0, 18);
            }
            sb.append(String.format("%-4d %-18s %7s%n", l.qty, desc, Formatters.money(l.subtotal())));
        }
        sb.append("--------------------------------\n");
        if (globalDiscount.compareTo(BigDecimal.ZERO) > 0) {
            sb.append(String.format("%-20s -%9s%n", "DESC. GLOBAL:", Formatters.money(globalDiscount)));
        }
        sb.append(String.format("%-20s %10s%n", "OP. GRAVADA:", Formatters.money(subtotal)));
        sb.append(String.format("%-20s %10s%n", "IGV (18%):", Formatters.money(igv)));
        sb.append(String.format("%-20s %10s%n", "TOTAL A PAGAR:", Formatters.money(total)));
        if (!creditMode) {
            sb.append(String.format("%-20s %10s%n", "VUELTO:", Formatters.money(vuelto)));
        } else {
            sb.append("MODALIDAD: VENTA A CREDITO\n");
        }
        sb.append("--------------------------------\n");
        sb.append("   Gracias por su preferencia!\n");

        Label receiptText = new Label(sb.toString());
        receiptText.setStyle("-fx-font-family: 'Courier New', monospace; -fx-font-size: 11.5px; -fx-text-fill: #0F172A;");
        VBox paper = new VBox(receiptText);
        paper.setStyle("-fx-background-color: #FFFEF8; -fx-padding: 16; -fx-border-color: #CBD5E1; -fx-border-style: dashed; -fx-background-radius: 6;");
        ScrollPane scroll = new ScrollPane(paper);
        scroll.setFitToWidth(true);

        dialog.content(scroll);
        dialog.submitText("Imprimir");
        dialog.cancelText("Cerrar");
        dialog.onSubmit(() -> {
            PrinterJob job = PrinterJob.createPrinterJob();
            if (job != null && job.showPrintDialog(context.navigator().ownerWindow())) {
                Text printable = new Text(sb.toString());
                printable.setFont(Font.font("Courier New", 10));
                if (job.printPage(printable)) {
                    job.endJob();
                }
            }
            dialog.close();
        });
        dialog.show();
    }

    private Label kbdBadge(String text) {
        Label l = new Label(text);
        l.getStyleClass().add("pos-kbd");
        return l;
    }

    private boolean contains(String source, String termLower) {
        return source != null && source.toLowerCase(Locale.ROOT).contains(termLower);
    }

    private int parsedInstallments() {
        Integer val = creditInstallmentsCombo.getValue();
        return val == null ? 3 : val;
    }

    private record PaymentPart(ComboBox<MetodoPagoResponse> methodCombo, TextField amountInput) {
    }

    private static final class CartLine {
        private final ProductoResponse product;
        private final BigDecimal price;
        private int qty;
        private BigDecimal discountInputVal = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        private boolean discountPercent = false;

        private CartLine(ProductoResponse product, BigDecimal price, int qty) {
            this.product = product;
            this.price = price;
            this.qty = qty;
        }

        private BigDecimal discountAmount() {
            BigDecimal lineBase = price.multiply(BigDecimal.valueOf(qty)).setScale(2, RoundingMode.HALF_UP);
            if (discountPercent) {
                BigDecimal pct = discountInputVal.min(HUNDRED).max(BigDecimal.ZERO);
                return lineBase.multiply(pct).divide(HUNDRED, 2, RoundingMode.HALF_UP).min(lineBase);
            }
            return discountInputVal.min(lineBase).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        }

        private BigDecimal subtotal() {
            return price.multiply(BigDecimal.valueOf(qty))
                    .subtract(discountAmount())
                    .max(BigDecimal.ZERO)
                    .setScale(2, RoundingMode.HALF_UP);
        }
    }
}
