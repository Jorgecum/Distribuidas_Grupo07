package com.soldamaster.app.pages.compras;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Compras.CompraRequest;
import com.soldamaster.app.model.Compras.CompraResponse;
import com.soldamaster.app.model.Compras.DetalleCompraRequest;
import com.soldamaster.app.model.Compras.DetalleOrdenResponse;
import com.soldamaster.app.model.Compras.OrdenCompraResponse;
import com.soldamaster.app.model.Entidades.EntidadResponse;
import com.soldamaster.app.model.Productos.ProductoResponse;
import com.soldamaster.app.ui.ModalDialog;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import com.soldamaster.app.util.Formatters;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.DatePicker;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.TextField;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;
import javafx.util.StringConverter;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/** Registro de compras, incluyendo la conversión de una orden pendiente. */
public final class CompraDialog {
    private CompraDialog() {
    }

    public static void show(AppContext context, List<EntidadResponse> entidades,
                            List<ProductoResponse> productos, OrdenCompraResponse initialOrder,
                            Consumer<CompraResponse> onSaved) {
        boolean fromOrder = initialOrder != null;
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(),
                fromOrder ? "Registrar compra desde orden #" + initialOrder.idOrden() : "Registrar compra",
                fromOrder ? "Al guardar, el backend aprobará la orden y aumentará el stock."
                        : "La compra aumenta el stock de cada producto.")
                .width(840);

        TextField tipo = Ui.input("Factura");
        tipo.setText("Factura");
        TextField serie = Ui.input("F001-000001");
        serie.setText(fromOrder ? "OC-" + initialOrder.idOrden() : "");
        DatePicker fechaCompra = new DatePicker(java.time.LocalDate.now());
        ComboBox<EntidadResponse> proveedor = Ui.combo(entidades.stream()
                .filter(e -> e.idTipoEntidad() != null && e.idTipoEntidad().nombre() != null
                        && "PROVEEDOR".equalsIgnoreCase(e.idTipoEntidad().nombre()))
                .toList(), "Selecciona un proveedor");
        if (fromOrder && initialOrder.idProveedor() != null) {
            proveedor.getItems().stream()
                    .filter(e -> e.idEntidad().equals(initialOrder.idProveedor().idEntidad()))
                    .findFirst().ifPresent(proveedor::setValue);
        }
        if (proveedor.getValue() == null && !proveedor.getItems().isEmpty()) {
            proveedor.getSelectionModel().selectFirst();
        }

        VBox rowsBox = new VBox(9);
        List<PurchaseRow> rows = new ArrayList<>();
        Runnable addRow = () -> {
            PurchaseRow row = new PurchaseRow(productos);
            rows.add(row);
            rowsBox.getChildren().add(row.node);
            row.remove.setOnAction(event -> {
                if (rows.size() > 1) {
                    rows.remove(row);
                    rowsBox.getChildren().remove(row.node);
                }
            });
        };
        if (fromOrder && initialOrder.listaDetalles() != null) {
            for (DetalleOrdenResponse detail : initialOrder.listaDetalles()) {
                PurchaseRow row = new PurchaseRow(productos);
                row.selectProduct(detail.idProducto());
                row.qty.setText(String.valueOf(detail.cantidadPedida()));
                row.price.setText(detail.precioUnitarioPactado() == null
                        ? "0.00" : detail.precioUnitarioPactado().toPlainString());
                rows.add(row);
                rowsBox.getChildren().add(row.node);
                row.remove.setOnAction(event -> {
                    if (rows.size() > 1) {
                        rows.remove(row);
                        rowsBox.getChildren().remove(row.node);
                    }
                });
            }
        }
        if (rows.isEmpty()) {
            addRow.run();
        }
        Button add = Ui.secondary("Agregar producto", "plus");
        add.setOnAction(event -> addRow.run());

        VBox content = new VBox(12,
                Ui.twoColumns(Ui.field("Tipo de comprobante", tipo), Ui.field("Serie correlativa", serie)),
                Ui.twoColumns(Ui.field("Fecha de compra", fechaCompra), Ui.field("Proveedor", proveedor)),
                Ui.divider(),
                Ui.text("Detalle de compra", "text-section"),
                rowsBox,
                add);
        ScrollPane scroll = new ScrollPane(content);
        scroll.setFitToWidth(true);
        scroll.setMaxHeight(500);
        scroll.setHbarPolicy(ScrollPane.ScrollBarPolicy.NEVER);
        dialog.content(scroll);
        dialog.submitText("Registrar compra");

        dialog.onSubmit(() -> {
            dialog.clearError();
            if (tipo.getText() == null || tipo.getText().isBlank()) {
                dialog.showError("Indica el tipo de comprobante.");
                return;
            }
            if (serie.getText() == null || serie.getText().isBlank()) {
                dialog.showError("Indica la serie correlativa.");
                return;
            }
            if (proveedor.getValue() == null) {
                dialog.showError("Selecciona un proveedor.");
                return;
            }
            if (rows.isEmpty()) {
                dialog.showError("Agrega al menos un producto.");
                return;
            }
            List<DetalleCompraRequest> details = new ArrayList<>();
            BigDecimal total = BigDecimal.ZERO;
            for (PurchaseRow row : rows) {
                if (row.product.getValue() == null) {
                    dialog.showError("Selecciona un producto en todas las líneas.");
                    return;
                }
                int qty = parseInt(row.qty.getText());
                BigDecimal cost = Formatters.parseMoney(row.price.getText());
                if (qty <= 0 || cost.compareTo(BigDecimal.ZERO) < 0) {
                    dialog.showError("Revisa cantidades y costos de las líneas.");
                    return;
                }
                details.add(new DetalleCompraRequest(qty, cost, null, null,
                        row.lote.getText() == null || row.lote.getText().isBlank()
                                ? null : row.lote.getText().trim(),
                        row.product.getValue().idProducto()));
                total = total.add(cost.multiply(BigDecimal.valueOf(qty)));
            }
            CompraRequest request = new CompraRequest(
                    tipo.getText().trim(), serie.getText().trim(),
                    fechaCompra.getValue() == null ? LocalDateTime.now().withNano(0)
                            : fechaCompra.getValue().atStartOfDay(),
                    total.setScale(2, java.math.RoundingMode.HALF_UP),
                    fromOrder ? initialOrder.idOrden() : null,
                    proveedor.getValue().idEntidad(),
                    context.session().idUsuario(), details);
            dialog.setBusy(true);
            Async.supply(() -> context.purchases().crearCompra(request),
                    compra -> {
                        dialog.setBusy(false);
                        dialog.close();
                        context.navigator().toast("Compra " + compra.serieCorrelativa() + " registrada.", false);
                        if (onSaved != null) {
                            onSaved.accept(compra);
                        }
                    },
                    error -> {
                        dialog.setBusy(false);
                        dialog.showError(error instanceof ApiException api
                                ? api.getMessage() : "No se pudo registrar la compra.");
                    });
        });
        dialog.show();
    }

    private static int parseInt(String value) {
        try {
            return Integer.parseInt(value == null ? "0" : value.trim());
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static final class PurchaseRow {
        private final ComboBox<ProductoResponse> product = new ComboBox<>();
        private final TextField qty = Ui.input("1");
        private final TextField price = Ui.input("0.00");
        private final TextField lote = Ui.input("Lote (opcional)");
        private final Button remove = Ui.iconButton("trash");
        private final HBox node;

        private PurchaseRow(List<ProductoResponse> products) {
            product.getItems().setAll(products);
            product.setPromptText("Producto");
            product.setMaxWidth(Double.MAX_VALUE);
            product.setConverter(new StringConverter<>() {
                @Override
                public String toString(ProductoResponse object) {
                    return object == null ? "" : object.codigoUnico() + " · " + object.nombreDescripcion();
                }

                @Override
                public ProductoResponse fromString(String string) {
                    return null;
                }
            });
            if (!products.isEmpty()) {
                product.getSelectionModel().selectFirst();
            }
            qty.setPrefWidth(75);
            price.setPrefWidth(100);
            lote.setPrefWidth(135);
            HBox.setHgrow(product, Priority.ALWAYS);
            node = new HBox(8, Ui.field("Producto", product), Ui.field("Cantidad", qty),
                    Ui.field("Costo unitario", price), Ui.field("Lote", lote), remove);
            node.setAlignment(Pos.BOTTOM_LEFT);
            node.setPadding(new Insets(8));
            node.setStyle("-fx-background-color: #F8FAFC; -fx-background-radius: 10; "
                    + "-fx-border-color: #E2E8F0; -fx-border-radius: 10;");
        }

        private void selectProduct(ProductoResponse selected) {
            if (selected == null) {
                return;
            }
            product.getItems().stream()
                    .filter(p -> p.idProducto().equals(selected.idProducto()))
                    .findFirst().ifPresent(product::setValue);
        }
    }
}
