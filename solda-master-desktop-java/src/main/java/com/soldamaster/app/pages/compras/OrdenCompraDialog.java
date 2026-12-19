package com.soldamaster.app.pages.compras;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Compras.DetalleOrdenRequest;
import com.soldamaster.app.model.Compras.OrdenCompraRequest;
import com.soldamaster.app.model.Compras.OrdenCompraResponse;
import com.soldamaster.app.model.Entidades.EntidadResponse;
import com.soldamaster.app.model.Productos.ProductoResponse;
import com.soldamaster.app.ui.ModalDialog;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import com.soldamaster.app.util.Formatters;
import javafx.collections.FXCollections;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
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
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/** Alta de órdenes de compra a proveedores. */
public final class OrdenCompraDialog {
    private OrdenCompraDialog() {
    }

    public static void show(AppContext context, List<EntidadResponse> entidades,
                            List<ProductoResponse> productos, Consumer<OrdenCompraResponse> onSaved) {
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(), "Nueva orden de compra",
                "La orden queda pendiente hasta registrar la compra.").width(820);

        ComboBox<EntidadResponse> proveedor = Ui.combo(entidades.stream()
                .filter(e -> e.idTipoEntidad() != null && e.idTipoEntidad().nombre() != null
                        && "PROVEEDOR".equalsIgnoreCase(e.idTipoEntidad().nombre()))
                .toList(), "Selecciona un proveedor");
        DatePicker entrega = new DatePicker(LocalDate.now().plusDays(7));
        DatePicker pedido = new DatePicker(LocalDate.now());
        VBox rowsBox = new VBox(9);
        List<OrderRow> rows = new ArrayList<>();

        Runnable refreshTotal = () -> { };
        Runnable addRow = () -> {
            OrderRow row = new OrderRow(productos);
            rows.add(row);
            rowsBox.getChildren().add(row.node);
            row.remove.setOnAction(event -> {
                if (rows.size() > 1) {
                    rows.remove(row);
                    rowsBox.getChildren().remove(row.node);
                }
            });
        };
        addRow.run();
        Button add = Ui.secondary("Agregar producto", "plus");
        add.setOnAction(event -> addRow.run());

        VBox content = new VBox(12,
                Ui.field("Proveedor", proveedor),
                Ui.twoColumns(Ui.field("Fecha del pedido", pedido), Ui.field("Fecha de entrega", entrega)),
                Ui.divider(),
                Ui.text("Productos solicitados", "text-section"),
                rowsBox,
                add);
        ScrollPane scroll = new ScrollPane(content);
        scroll.setFitToWidth(true);
        scroll.setMaxHeight(500);
        scroll.setHbarPolicy(ScrollPane.ScrollBarPolicy.NEVER);
        dialog.content(scroll);
        dialog.submitText("Crear orden");

        dialog.onSubmit(() -> {
            dialog.clearError();
            if (proveedor.getValue() == null) {
                dialog.showError("Selecciona un proveedor.");
                return;
            }
            if (rows.isEmpty()) {
                dialog.showError("Agrega al menos un producto.");
                return;
            }
            Integer pending = context.catalogs().idEstadoOrdenPendiente();
            if (pending == null) {
                dialog.showError("El backend no tiene configurado el estado PENDIENTE (id 3) de orden.");
                return;
            }
            List<DetalleOrdenRequest> details = new ArrayList<>();
            BigDecimal total = BigDecimal.ZERO;
            for (OrderRow row : rows) {
                if (row.product.getValue() == null) {
                    dialog.showError("Selecciona un producto en todas las líneas.");
                    return;
                }
                int qty = parseInt(row.qty.getText());
                BigDecimal price = Formatters.parseMoney(row.price.getText());
                if (qty <= 0 || price.compareTo(BigDecimal.ZERO) < 0) {
                    dialog.showError("Revisa cantidades y precios de las líneas.");
                    return;
                }
                details.add(new DetalleOrdenRequest(qty, price, null,
                        row.product.getValue().idProducto()));
                total = total.add(price.multiply(BigDecimal.valueOf(qty)));
            }
            OrdenCompraRequest request = new OrdenCompraRequest(
                    pedido.getValue() == null ? LocalDateTime.now().withNano(0)
                            : pedido.getValue().atStartOfDay(),
                    entrega.getValue(),
                    total.setScale(2, java.math.RoundingMode.HALF_UP),
                    proveedor.getValue().idEntidad(), pending,
                    context.session().idUsuario(), details);
            dialog.setBusy(true);
            Async.supply(() -> context.purchases().crearOrden(request),
                    order -> {
                        dialog.setBusy(false);
                        dialog.close();
                        context.navigator().toast("Orden #" + order.idOrden() + " creada.", false);
                        if (onSaved != null) {
                            onSaved.accept(order);
                        }
                    },
                    error -> {
                        dialog.setBusy(false);
                        dialog.showError(error instanceof ApiException api
                                ? api.getMessage() : "No se pudo crear la orden.");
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

    private static final class OrderRow {
        private final ComboBox<ProductoResponse> product = new ComboBox<>();
        private final TextField qty = Ui.input("1");
        private final TextField price = Ui.input("0.00");
        private final Button remove = Ui.iconButton("trash");
        private final HBox node;

        private OrderRow(List<ProductoResponse> products) {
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
            price.setPrefWidth(105);
            HBox.setHgrow(product, Priority.ALWAYS);
            node = new HBox(8, Ui.field("Producto", product), Ui.field("Cantidad", qty),
                    Ui.field("Precio pactado", price), remove);
            node.setAlignment(Pos.BOTTOM_LEFT);
            node.setPadding(new Insets(8));
            node.setStyle("-fx-background-color: #F8FAFC; -fx-background-radius: 10; "
                    + "-fx-border-color: #E2E8F0; -fx-border-radius: 10;");
        }
    }
}
