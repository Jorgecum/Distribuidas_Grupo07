package com.soldamaster.app.pages.ventas;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;import com.soldamaster.app.model.Catalogos.CategoriaResponse;
import com.soldamaster.app.model.Catalogos.MetodoPagoResponse;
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
import javafx.collections.FXCollections;
import javafx.collections.ObservableList;
import javafx.collections.transformation.FilteredList;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.DatePicker;
import javafx.scene.control.Label;
import javafx.scene.control.ProgressIndicator;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.Separator;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.control.TextField;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Punto de venta de escritorio: catálogo, carrito y cobro. */
public final class PosPane extends BorderPane {
    private static final BigDecimal IGV = new BigDecimal("0.18");

    private final AppContext context;
    private final Runnable onSale;

    private final ObservableList<ProductoResponse> productos = FXCollections.observableArrayList();
    private final FilteredList<ProductoResponse> productosFiltrados = new FilteredList<>(productos, p -> true);
    private final TableView<ProductoResponse> tablaProductos;
    private final ComboBox<CategoriaResponse> categoria = new ComboBox<>();
    private final TextField busqueda = Ui.input("Buscar por nombre, código único o barras…");
    private final ProgressIndicator productProgress = new ProgressIndicator();

    private final ComboBox<EntidadResponse> cliente = new ComboBox<>();
    private final ComboBox<String> comprobante = new ComboBox<>();
    private final ComboBox<String> precioTipo = new ComboBox<>();
    private final TextField cantidad = Ui.input("1");
    private final TextField descuentoProducto = Ui.input("0.00");
    private final Button agregar = Ui.primary("Agregar al carrito", "plus");
    private final Label selectedInfo = Ui.text("Selecciona un producto del catálogo", "field-hint");
    private ProductoResponse seleccionado;

    private final ObservableList<CartLine> carrito = FXCollections.observableArrayList();
    private final VBox carritoBox = new VBox(8);
    private final Label subtotalLabel = Ui.text("S/ 0.00", "text-body");
    private final Label descuentoLabel = Ui.text("S/ 0.00", "text-body");
    private final Label baseLabel = Ui.text("S/ 0.00", "text-body");
    private final Label igvLabel = Ui.text("S/ 0.00", "text-body");
    private final Label totalLabel = Ui.text("S/ 0.00", "kpi-value");
    private final TextField descuentoGlobal = Ui.input("0.00");
    private final ComboBox<String> modoPago = new ComboBox<>();
    private final ComboBox<MetodoPagoResponse> metodoPago = new ComboBox<>();
    private final TextField numeroCuotas = Ui.input("2");
    private final DatePicker vencimiento = new DatePicker(LocalDate.now().plusDays(30));
    private final VBox contadoBox;
    private final VBox creditoBox;
    private final Label error = new Label();
    private final HBox errorBox = new HBox(error);
    private final Button registrar = Ui.primary("Registrar venta", "check");
    private final Label cartCount = Ui.muted("0 ítems");

    public PosPane(AppContext context, Runnable onSale) {
        this.context = context;
        this.onSale = onSale;

        tablaProductos = buildProductTable();
        contadoBox = buildContado();
        creditoBox = buildCredito();

        setCenter(buildLayout());
        wire();
        context.catalogs().categorias.addListener(
                (javafx.collections.ListChangeListener<CategoriaResponse>) change -> {
                    categoria.getItems().setAll(context.catalogs().categorias);
                    applyFilter();
                });
        context.catalogs().metodosPago.addListener(
                (javafx.collections.ListChangeListener<MetodoPagoResponse>) change -> {
                    metodoPago.getItems().setAll(context.catalogs().metodosPago);
                    if (metodoPago.getValue() == null && !metodoPago.getItems().isEmpty()) {
                        metodoPago.getSelectionModel().selectFirst();
                    }
                    updatePaymentMode();
                });
        loadData();
    }

    /* -------------------------------- Datos ------------------------------- */

    private void loadData() {
        if (productProgress.isVisible()) {
            return;
        }
        productProgress.setVisible(true);
        productProgress.setManaged(true);
        Async.supply(() -> new LoadedData(
                        context.products().all(),
                        context.entities().all(),
                        context.catalogs().metodosPago),
                data -> {
                    productProgress.setVisible(false);
                    productProgress.setManaged(false);
                    productos.setAll(data.productos());
                    cliente.getItems().setAll(data.entidades().stream()
                            .filter(e -> e.idTipoEntidad() != null
                                    && e.idTipoEntidad().nombre() != null
                                    && "CLIENTE".equalsIgnoreCase(e.idTipoEntidad().nombre()))
                            .toList());
                    metodoPago.getItems().setAll(context.catalogs().metodosPago);
                    if (metodoPago.getValue() == null && !metodoPago.getItems().isEmpty()) {
                        metodoPago.getSelectionModel().selectFirst();
                    }
                    categoria.getItems().setAll(context.catalogs().categorias);                },
                error -> {
                    productProgress.setVisible(false);
                    productProgress.setManaged(false);
                    showError(message(error));
                });
    }

    private record LoadedData(List<ProductoResponse> productos, List<EntidadResponse> entidades,
                              ObservableList<MetodoPagoResponse> metodos) {
    }

    public void refresh() {
        loadData();
    }

    /* -------------------------------- Layout ------------------------------ */

    private Node buildLayout() {
        VBox left = buildCatalog();
        VBox right = buildCartPanel();
        HBox.setHgrow(left, Priority.ALWAYS);
        HBox.setHgrow(right, Priority.ALWAYS);
        left.setMaxWidth(Double.MAX_VALUE);
        right.setMaxWidth(Double.MAX_VALUE);

        HBox body = new HBox(16, left, right);
        body.setPadding(new Insets(0, 0, 16, 0));
        left.setPrefWidth(650);
        right.setPrefWidth(460);

        VBox page = new VBox(14, body);
        page.setPadding(new Insets(18, 20, 20, 20));
        ScrollPane scroll = Ui.scroll(page);
        scroll.getStyleClass().add("page");
        scroll.setFitToHeight(true);
        return scroll;
    }

    private VBox buildCatalog() {
        Label title = Ui.text("Catálogo", "text-section");
        Label hint = Ui.muted("Doble clic para agregar al precio de venta");

        busqueda.textProperty().addListener((obs, old, value) -> applyFilter());
        categoria.valueProperty().addListener((obs, old, value) -> applyFilter());
        categoria.setConverter(new javafx.util.StringConverter<>() {
            @Override
            public String toString(CategoriaResponse object) {
                return object == null ? "Todas las categorías" : object.nombre().trim();
            }

            @Override
            public CategoriaResponse fromString(String string) {
                return null;
            }
        });

        categoria.setPrefWidth(190);
        busqueda.setPrefHeight(36);
        VBox filterBox = new VBox(8, busqueda, categoria);
        categoria.setMaxWidth(Double.MAX_VALUE);
        Button todas = Ui.ghost("Todas");
        todas.setOnAction(event -> categoria.setValue(null));
        filterBox.getChildren().add(todas);

        StackPane tableStack = new StackPane(tablaProductos, productProgress);
        VBox.setVgrow(tableStack, Priority.ALWAYS);
        VBox card = new VBox(12, new VBox(2, title, hint), filterBox, tableStack,
                buildAddBox());
        card.getStyleClass().add("card");
        VBox.setVgrow(card, Priority.ALWAYS);
        tableStack.setMinHeight(330);
        return card;
    }

    private TableView<ProductoResponse> buildProductTable() {
        TableView<ProductoResponse> table = Ui.table(productosFiltrados,
                Ui.column("Producto", p -> p.nombreDescripcion(), 260),
                Ui.column("Código", p -> p.codigoUnico(), 100),
                Ui.column("Stock", p -> String.valueOf(p.stockSeguro()), 60, Pos.CENTER_RIGHT),
                Ui.column("Precio", p -> Formatters.money(p.precioVenta()), 95, Pos.CENTER_RIGHT));
        table.setPrefHeight(420);
        table.getColumns().get(0).setMinWidth(170);
        table.getColumns().get(1).setMinWidth(62);
        table.getColumns().get(2).setMinWidth(60);
        table.getColumns().get(3).setMinWidth(82);
        table.setPlaceholder(Ui.emptyState("search", "Sin productos", "Ajusta la búsqueda o el filtro de categoría."));
        table.getSelectionModel().selectedItemProperty().addListener((obs, old, value) -> {
            if (value != null) {
                seleccionado = value;
                actualizarPrecios();
            }
        });
        table.setRowFactory(ignored -> {
            javafx.scene.control.TableRow<ProductoResponse> row = new javafx.scene.control.TableRow<>();
            row.setOnMouseClicked(event -> {
                if (event.getClickCount() == 2 && !row.isEmpty()) {
                    seleccionado = row.getItem();
                    precioTipo.setValue("Precio de venta");
                    cantidad.setText("1");
                    descuentoProducto.setText("0.00");
                    addSelected();
                }
            });
            return row;
        });
        return table;
    }

    private Node buildAddBox() {
        precioTipo.setItems(FXCollections.observableArrayList(
                "Precio de venta", "Precio mayorista", "Precio distribuidor"));
        precioTipo.setValue("Precio de venta");
        precioTipo.setPrefWidth(165);
        precioTipo.setDisable(true);
        cantidad.setPrefWidth(70);
        descuentoProducto.setPrefWidth(90);
        agregar.setDisable(true);
        agregar.setMaxWidth(Double.MAX_VALUE);

        Label selectedLabel = selectedInfo;
        selectedLabel.setMaxWidth(Double.MAX_VALUE);
        HBox fields = new HBox(8,
                Ui.field("Precio", precioTipo),
                Ui.field("Cantidad", cantidad),
                Ui.field("Descuento", descuentoProducto));
        HBox.setHgrow(fields.getChildren().get(0), Priority.ALWAYS);

        VBox box = new VBox(8, selectedLabel, fields, agregar);
        box.getStyleClass().add("card-soft");
        box.setPadding(new Insets(11));
        box.setStyle("-fx-background-color: #F8FAFC; -fx-background-radius: 11; -fx-border-color: #E2E8F0; -fx-border-radius: 11;");
        return box;
    }

    private VBox buildCartPanel() {
        cliente.setPromptText("Selecciona un cliente");
        cliente.setPrefHeight(36);
        comprobante.setItems(FXCollections.observableArrayList("Factura", "Boleta"));
        comprobante.setValue("Factura");
        comprobante.setMaxWidth(Double.MAX_VALUE);

        VBox clienteBox = new VBox(8, Ui.field("Cliente", cliente), Ui.field("Comprobante", comprobante));

        carritoBox.setFillWidth(true);
        ScrollPane cartScroll = new ScrollPane(carritoBox);
        cartScroll.setFitToWidth(true);
        cartScroll.setPrefHeight(250);
        cartScroll.setMinHeight(150);
        cartScroll.setHbarPolicy(ScrollPane.ScrollBarPolicy.NEVER);
        cartScroll.setStyle("-fx-background-color: transparent;");
        carritoBox.setPadding(new Insets(2));

        VBox totals = new VBox(4,
                amountRow("Subtotal", subtotalLabel),
                amountRow("Descuento global", descuentoLabel),
                amountRow("Base imponible", baseLabel),
                amountRow("IGV (18%)", igvLabel),
                new Separator(),
                amountRow("Total", totalLabel));
        totals.setPadding(new Insets(8, 0, 2, 0));

        descuentoGlobal.textProperty().addListener((obs, old, value) -> recalcular());
        descuentoGlobal.setPrefWidth(120);
        HBox descRow = new HBox(10, Ui.field("Descuento global", descuentoGlobal));
        HBox.setHgrow(descRow.getChildren().get(0), Priority.ALWAYS);

        modoPago.setItems(FXCollections.observableArrayList("Contado", "Crédito"));
        modoPago.setValue("Contado");
        modoPago.setPrefWidth(130);
        modoPago.valueProperty().addListener((obs, old, value) -> updatePaymentMode());

        error.setWrapText(true);
        error.getStyleClass().add("text-danger");
        errorBox.getStyleClass().addAll("alert", "alert-error");
        errorBox.setVisible(false);
        errorBox.setManaged(false);

        registrar.setMaxWidth(Double.MAX_VALUE);
        registrar.setOnAction(event -> registrarVenta());

        VBox payment = new VBox(9,
                Ui.field("Forma de pago", modoPago),
                contadoBox,
                creditoBox);
        updatePaymentMode();

        VBox header = new VBox(3, Ui.text("Carrito y cobro", "text-section"),
                Ui.muted("Revisa cantidades y completa los datos de pago"));
        HBox titleRow = Ui.rowBetween(header, cartCount);
        cartCount.setMinWidth(Region.USE_PREF_SIZE);

        VBox card = new VBox(12, titleRow, clienteBox, cartScroll, totals, descRow, payment,
                errorBox, registrar);
        card.getStyleClass().add("card");
        VBox.setVgrow(cartScroll, Priority.ALWAYS);
        VBox.setVgrow(card, Priority.ALWAYS);
        return card;
    }

    private HBox amountRow(String label, Label value) {
        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);
        HBox row = new HBox(8, Ui.muted(label), spacer, value);
        row.setAlignment(Pos.CENTER_LEFT);
        return row;
    }

    private VBox buildContado() {
        metodoPago.setPromptText("Método de pago");
        metodoPago.setPrefHeight(36);
        Label empty = Ui.text("No hay métodos de pago configurados en el backend.", "text-danger");
        empty.setWrapText(true);
        empty.setVisible(false);
        empty.setManaged(false);
        VBox box = new VBox(6, Ui.field("Método de pago", metodoPago), empty);
        metodoPago.getItems().addListener((javafx.collections.ListChangeListener<MetodoPagoResponse>) change -> {
            boolean isEmpty = metodoPago.getItems().isEmpty();
            empty.setVisible(isEmpty);
            empty.setManaged(isEmpty);
        });
        return box;
    }

    private VBox buildCredito() {
        numeroCuotas.setPrefWidth(80);
        vencimiento.setPrefWidth(150);
        HBox row = new HBox(10,
                Ui.field("N° de cuotas", numeroCuotas),
                Ui.field("1er vencimiento", vencimiento));
        Label hint = Ui.text("El servidor calcula el estado de la venta según los pagos y cuotas.", "field-hint");
        hint.setWrapText(true);
        VBox box = new VBox(7, row, hint);
        return box;
    }

    /* ------------------------------- Acciones ----------------------------- */

    private void wire() {
        agregar.setOnAction(event -> addSelected());
        cliente.valueProperty().addListener((obs, old, value) -> clearError());
        comprobante.valueProperty().addListener((obs, old, value) -> clearError());
    }

    private void applyFilter() {
        String term = busqueda.getText() == null ? "" : busqueda.getText().trim().toLowerCase();
        CategoriaResponse cat = categoria.getValue();
        String catName = cat == null ? null : cat.nombre().trim();
        productosFiltrados.setPredicate(producto -> {
            boolean matchesTerm = term.isBlank()
                    || producto.nombreDescripcion().toLowerCase().contains(term)
                    || (producto.codigoUnico() != null && producto.codigoUnico().toLowerCase().contains(term))
                    || (producto.codigoBarras() != null && producto.codigoBarras().toLowerCase().contains(term));
            boolean matchesCategory = catName == null
                    || (producto.idCategoria() != null
                    && producto.idCategoria().nombre() != null
                    && producto.idCategoria().nombre().trim().equalsIgnoreCase(catName));
            return matchesTerm && matchesCategory;
        });
    }

    private void actualizarPrecios() {
        boolean has = seleccionado != null;
        precioTipo.setDisable(!has);
        agregar.setDisable(!has || seleccionado.stockSeguro() <= 0);
        if (has) {
            precioTipo.setValue("Precio de venta");
            selectedInfo.setText(seleccionado.codigoUnico() + " · " + seleccionado.nombreDescripcion());
        } else {
            selectedInfo.setText("Selecciona un producto del catálogo");
        }
    }

    private BigDecimal precioSeleccionado() {
        if (seleccionado == null) {
            return BigDecimal.ZERO;
        }
        return switch (precioTipo.getValue() == null ? "Precio de venta" : precioTipo.getValue()) {
            case "Precio mayorista" -> seleccionado.precioSeguro("precioMayorista");
            case "Precio distribuidor" -> seleccionado.precioSeguro("precioDistribuidor");
            default -> seleccionado.precioSeguro("precioVenta");
        };
    }

    private void addSelected() {
        if (seleccionado == null) {
            showError("Selecciona un producto del catálogo.");
            return;
        }
        BigDecimal precio = precioSeleccionado();
        if (precio.compareTo(BigDecimal.ZERO) <= 0) {
            showError("El producto no tiene precio para la lista seleccionada.");
            return;
        }
        int qty;
        try {
            qty = Integer.parseInt(cantidad.getText().trim());
        } catch (NumberFormatException e) {
            qty = 0;
        }
        if (qty < 1) {
            showError("La cantidad debe ser mayor que cero.");
            return;
        }
        if (qty > seleccionado.stockSeguro()) {
            showError("Stock insuficiente. Disponible: " + seleccionado.stockSeguro() + ".");
            return;
        }
        BigDecimal desc = Formatters.parseMoney(descuentoProducto.getText());
        if (desc.compareTo(precio.multiply(BigDecimal.valueOf(qty))) > 0) {
            showError("El descuento no puede superar el importe del producto.");
            return;
        }
        CartLine existing = carrito.stream()
                .filter(line -> line.producto.idProducto().equals(seleccionado.idProducto()))
                .findFirst().orElse(null);
        if (existing != null) {
            int newQty = existing.cantidad + qty;
            if (newQty > seleccionado.stockSeguro()) {
                showError("Stock insuficiente. Ya tienes " + existing.cantidad + " en el carrito.");
                return;
            }
            existing.cantidad = newQty;
            existing.precio = precio;
            existing.descuento = desc;
        } else {
            carrito.add(new CartLine(seleccionado, precio, qty, desc));
        }
        clearError();
        renderCart();
        recalcular();
    }

    private void renderCart() {
        carritoBox.getChildren().clear();
        cartCount.setText(carrito.size() + (carrito.size() == 1 ? " ítem" : " ítems"));
        if (carrito.isEmpty()) {
            VBox empty = new VBox(4, Icons.icon("cart", 24, "#CBD5E1"),
                    Ui.text("Carrito vacío", "h3"),
                    Ui.muted("Agrega productos desde el catálogo."));
            empty.setAlignment(Pos.CENTER);
            empty.setPadding(new Insets(30));
            empty.setStyle("-fx-background-color: #F8FAFC; -fx-background-radius: 11;");
            carritoBox.getChildren().add(empty);
            return;
        }
        for (CartLine line : carrito) {
            carritoBox.getChildren().add(cartRow(line));
        }
    }

    private Node cartRow(CartLine line) {
        Label name = Ui.text(line.producto.nombreDescripcion(), "text-body");
        name.setStyle("-fx-font-weight: 700;");
        Label detail = Ui.caption(Formatters.money(line.precio) + "  ·  stock " + line.producto.stockSeguro());
        VBox texts = new VBox(1, name, detail);
        HBox.setHgrow(texts, Priority.ALWAYS);

        Button minus = Ui.secondary("−");
        minus.setPadding(new Insets(2, 8, 2, 8));
        minus.setOnAction(event -> {
            line.cantidad = Math.max(1, line.cantidad - 1);
            renderCart();
            recalcular();
        });
        Label qty = Ui.text(String.valueOf(line.cantidad), "text-body");
        qty.setMinWidth(22);
        qty.setAlignment(Pos.CENTER);
        Button plus = Ui.secondary("+");
        plus.setPadding(new Insets(2, 8, 2, 8));
        plus.setDisable(line.cantidad >= line.producto.stockSeguro());
        plus.setOnAction(event -> {
            line.cantidad = Math.min(line.producto.stockSeguro(), line.cantidad + 1);
            renderCart();
            recalcular();
        });

        Label sub = Ui.text(Formatters.money(line.subtotal()), "money");
        Button remove = Ui.iconButton("trash");
        remove.setOnAction(event -> {
            carrito.remove(line);
            renderCart();
            recalcular();
        });

        HBox row = new HBox(7, texts, minus, qty, plus, sub, remove);
        row.setAlignment(Pos.CENTER_LEFT);
        row.setPadding(new Insets(8));
        row.setStyle("-fx-background-color: #FFFFFF; -fx-background-radius: 10; -fx-border-color: #E2E8F0; -fx-border-radius: 10;");
        return row;
    }

    private void recalcular() {
        BigDecimal subtotal = carrito.stream()
                .map(CartLine::subtotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal descuento = Formatters.parseMoney(descuentoGlobal.getText())
                .min(subtotal)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal base = subtotal.subtract(descuento).max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal igv = base.multiply(IGV).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = base.add(igv).setScale(2, RoundingMode.HALF_UP);

        subtotalLabel.setText(Formatters.money(subtotal));
        descuentoLabel.setText("- " + Formatters.money(descuento));
        baseLabel.setText(Formatters.money(base));
        igvLabel.setText(Formatters.money(igv));
        totalLabel.setText(Formatters.money(total));
    }

    private BigDecimal totalActual() {
        BigDecimal subtotal = carrito.stream().map(CartLine::subtotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal descuento = Formatters.parseMoney(descuentoGlobal.getText()).min(subtotal);
        BigDecimal base = subtotal.subtract(descuento).max(BigDecimal.ZERO);
        BigDecimal igv = base.multiply(IGV).setScale(2, RoundingMode.HALF_UP);
        return base.add(igv).setScale(2, RoundingMode.HALF_UP);
    }

    private void registrarVenta() {
        clearError();
        if (carrito.isEmpty()) {
            showError("Agrega al menos un producto al carrito.");
            return;
        }
        if (cliente.getValue() == null) {
            showError("Selecciona un cliente.");
            return;
        }

        BigDecimal subtotal = carrito.stream().map(CartLine::subtotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = totalActual();
        BigDecimal descuento = Formatters.parseMoney(descuentoGlobal.getText()).min(subtotal)
                .setScale(2, RoundingMode.HALF_UP);
        boolean credito = "Crédito".equals(modoPago.getValue());

        List<PagoRequest> pagos = new ArrayList<>();
        List<CuotaRequest> cuotas = new ArrayList<>();

        if (!credito) {
            if (metodoPago.getValue() == null) {
                showError(metodoPago.getItems().isEmpty()
                        ? "El backend no tiene métodos de pago configurados. No se puede cobrar al contado."
                        : "Selecciona un método de pago.");
                return;
            }
            pagos.add(new PagoRequest(total, "POS-" + System.currentTimeMillis(),
                    metodoPago.getValue().idMetodoPago(), null));
        } else {
            Integer estadoCuota = context.catalogs().idEstadoCuotaPorCobrar();
            if (estadoCuota == null) {
                showError("El backend no tiene el estado de cuota POR COBRAR. No se puede registrar una venta a crédito.");
                return;
            }
            int n;
            try {
                n = Integer.parseInt(numeroCuotas.getText().trim());
            } catch (NumberFormatException e) {
                n = 0;
            }
            if (n < 1) {
                showError("Indica un número de cuotas válido.");
                return;
            }
            if (vencimiento.getValue() == null) {
                showError("Indica la fecha del primer vencimiento.");
                return;
            }
            BigDecimal valor = total.divide(BigDecimal.valueOf(n), 2, RoundingMode.DOWN);
            for (int i = 0; i < n; i++) {
                BigDecimal monto = i == n - 1
                        ? total.subtract(valor.multiply(BigDecimal.valueOf(n - 1))).setScale(2, RoundingMode.HALF_UP)
                        : valor;
                cuotas.add(new CuotaRequest(i + 1, vencimiento.getValue().plusMonths(i), monto, estadoCuota, null));
            }
        }

        List<DetalleVentaRequest> detalles = carrito.stream().map(line -> new DetalleVentaRequest(
                line.cantidad, line.precio, line.descuento, line.subtotal(), null,
                line.producto.idProducto(), null)).toList();

        VentaRequest request = new VentaRequest(
                null, null,
                "Factura".equals(comprobante.getValue()) ? "Factura" : "Boleta",
                LocalDateTime.now().withNano(0), total, subtotal, descuento,
                cliente.getValue().idEntidad(), 8,
                context.session().idUsuario(), detalles,
                pagos.isEmpty() ? null : pagos,
                cuotas.isEmpty() ? null : cuotas);

        registrar.setDisable(true);
        registrar.setText("Registrando…");
        Async.supply(() -> context.sales().create(request),
                venta -> {
                    registrar.setDisable(false);
                    registrar.setText("Registrar venta");
                    carrito.clear();
                    descuentoGlobal.setText("0.00");
                    renderCart();
                    recalcular();
                    productos.clear();
                    loadData();
                    if (onSale != null) {
                        onSale.run();
                    }
                    successDialog(venta);
                },
                error -> {
                    registrar.setDisable(false);
                    registrar.setText("Registrar venta");
                    showError(message(error));
                });
    }

    private void successDialog(VentaResponse venta) {
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(), "Venta registrada",
                "El comprobante fue generado por el servidor.");
        VBox content = new VBox(8,
                Ui.text("Comprobante " + venta.serieCorrelativa(), "h2"),
                Ui.muted("Total cobrado"),
                Ui.text(Formatters.money(venta.total()), "kpi-value"),
                Ui.text("La venta ya aparece en el listado y en el dashboard.", "text-muted"));
        dialog.content(content);
        dialog.submitText("Ver detalle");
        dialog.cancelText("Seguir vendiendo");
        dialog.onSubmit(() -> {
            dialog.close();
            context.navigator().openVenta(venta.idVenta());
        });
        dialog.show();
    }

    private void updatePaymentMode() {
        boolean credito = "Crédito".equals(modoPago.getValue());
        contadoBox.setVisible(!credito);
        contadoBox.setManaged(!credito);
        creditoBox.setVisible(credito);
        creditoBox.setManaged(credito);
        if (!credito && metodoPago.getValue() == null && !metodoPago.getItems().isEmpty()) {
            metodoPago.getSelectionModel().selectFirst();
        }
    }

    private void showError(String message) {
        error.setText(message);
        errorBox.setVisible(true);
        errorBox.setManaged(true);
    }

    private void clearError() {
        errorBox.setVisible(false);
        errorBox.setManaged(false);
    }

    private String message(Throwable error) {
        return error instanceof ApiException api ? api.getMessage() : "No se pudo completar la operación.";
    }

    /** Línea del carrito; mutable solo dentro de esta pantalla. */
    private static final class CartLine {
        private final ProductoResponse producto;
        private BigDecimal precio;
        private int cantidad;
        private BigDecimal descuento;

        private CartLine(ProductoResponse producto, BigDecimal precio, int cantidad, BigDecimal descuento) {
            this.producto = producto;
            this.precio = precio;
            this.cantidad = cantidad;
            this.descuento = descuento;
        }

        private BigDecimal subtotal() {
            return precio.multiply(BigDecimal.valueOf(cantidad))
                    .subtract(descuento)
                    .setScale(2, RoundingMode.HALF_UP);
        }
    }
}
