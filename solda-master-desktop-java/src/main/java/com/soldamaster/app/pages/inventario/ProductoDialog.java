package com.soldamaster.app.pages.inventario;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Catalogos.EstadoResponse;
import com.soldamaster.app.model.Productos.CertificadoRequest;
import com.soldamaster.app.model.Productos.LoteRequest;
import com.soldamaster.app.model.Productos.ProductoInventarioRequest;
import com.soldamaster.app.model.Productos.ProductoRequest;
import com.soldamaster.app.model.Productos.ProductoResponse;
import com.soldamaster.app.ui.ModalDialog;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import com.soldamaster.app.util.Formatters;
import javafx.geometry.Insets;
import javafx.scene.control.Button;
import javafx.scene.control.CheckBox;
import javafx.scene.control.ComboBox;
import javafx.scene.control.DatePicker;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.TextField;
import javafx.scene.layout.VBox;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** Alta (con saldo inicial/lote/certificado) y edición de productos. */
public final class ProductoDialog {
    private ProductoDialog() {
    }

    public static void show(AppContext context, ProductoResponse initial, Runnable onSaved) {
        if (context.catalogs().categorias.isEmpty()
                || context.catalogs().medidas.isEmpty()
                || context.catalogs().estados.isEmpty()) {
            ModalDialog.error(context.navigator().ownerWindow(), "Catálogos no disponibles",
                    "Espera a que terminen de cargar los catálogos del sistema o actualiza la pantalla.");
            return;
        }
        boolean editing = initial != null;
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(),
                editing ? "Editar producto" : "Nuevo producto",
                editing ? "El stock se gestiona desde lotes y movimientos, no aquí."
                        : "El saldo inicial se registra como movimiento de inventario.")
                .width(760);

        TextField nombre = Ui.input("Ej. Ariete soldador 200A");
        TextField codigoUnico = Ui.input("P001");
        TextField codigoBarras = Ui.input("Opcional");
        TextField precioVenta = Ui.input("0.00");
        TextField precioMayorista = Ui.input("Opcional");
        TextField precioDistribuidor = Ui.input("Opcional");
        TextField stock = Ui.input("0");
        TextField stockMinimo = Ui.input("0");
        TextField imagenUrl = Ui.input("https://…");
        CheckBox manejaLote = new CheckBox("Maneja lote");
        ComboBox<String> categoria = Ui.combo(context.catalogs().categorias.stream()
                .map(c -> c.nombre()).filter(java.util.Objects::nonNull).toList(), "Categoría");
        ComboBox<String> medida = Ui.combo(context.catalogs().medidas.stream()
                .map(m -> m.nombre()).filter(java.util.Objects::nonNull).toList(), "Unidad de medida");
        ComboBox<EstadoResponse> estado = Ui.combo(context.catalogs().estados, "Estado");

        TextField numeroLote = Ui.input("L-001");
        DatePicker fechaEntrada = new DatePicker(LocalDate.now());
        TextField certificadoNumero = Ui.input("CERT-001 (opcional)");
        DatePicker certificadoFecha = new DatePicker(LocalDate.now());
        TextField certificadoArchivo = Ui.input("https://… (opcional)");
        VBox loteBox = new VBox(12,
                Ui.text("Saldo inicial y lote", "text-section"),
                Ui.twoColumns(Ui.field("Número de lote", numeroLote),
                        Ui.field("Fecha de entrada", fechaEntrada)),
                Ui.softBox(Ui.text("Certificado (opcional)", "h3"),
                        Ui.twoColumns(Ui.field("Número", certificadoNumero),
                                Ui.field("Fecha de emisión", certificadoFecha)),
                        Ui.field("URL del archivo", certificadoArchivo)));
        loteBox.visibleProperty().bind(manejaLote.selectedProperty());
        loteBox.managedProperty().bind(manejaLote.selectedProperty());

        if (editing) {
            nombre.setText(initial.nombreDescripcion());
            codigoUnico.setText(initial.codigoUnico());
            codigoBarras.setText(safe(initial.codigoBarras()));
            precioVenta.setText(initial.precioVenta() == null ? "0" : initial.precioVenta().toPlainString());
            precioMayorista.setText(initial.precioMayorista() == null ? "" : initial.precioMayorista().toPlainString());
            precioDistribuidor.setText(initial.precioDistribuidor() == null ? "" : initial.precioDistribuidor().toPlainString());
            stock.setText(String.valueOf(initial.stockSeguro()));
            stockMinimo.setText(String.valueOf(initial.stockMinimo() == null ? 0 : initial.stockMinimo()));
            imagenUrl.setText(safe(initial.imagenUrl()));
            manejaLote.setSelected(Boolean.TRUE.equals(initial.manejaLote()));
            if (initial.idCategoria() != null) {
                categoria.setValue(initial.idCategoria().nombre());
            }
            if (initial.idUnidadMedida() != null) {
                medida.setValue(initial.idUnidadMedida().nombre());
            }
            if (initial.idEstado() != null) {
                estado.getItems().stream()
                        .filter(e -> e.idEstado().equals(initial.idEstado().idEstado()))
                        .findFirst().ifPresent(estado::setValue);
            }
        } else {
            Integer defaultEstado = context.catalogs().idEstadoProductoActivo();
            if (defaultEstado != null) {
                estado.getItems().stream()
                        .filter(e -> e.idEstado().equals(defaultEstado))
                        .findFirst().ifPresent(estado::setValue);
            }
        }
        if (estado.getValue() == null && !estado.getItems().isEmpty()) {
            estado.getSelectionModel().selectFirst();
        }
        if (!editing && categoria.getValue() == null && !categoria.getItems().isEmpty()) {
            categoria.getSelectionModel().selectFirst();
        }
        if (!editing && medida.getValue() == null && !medida.getItems().isEmpty()) {
            medida.getSelectionModel().selectFirst();
        }

        VBox form = new VBox(12,
                Ui.text("Datos del producto", "text-section"),
                Ui.field("Nombre y descripción", nombre),
                Ui.twoColumns(Ui.field("Código único", codigoUnico), Ui.field("Código de barras", codigoBarras)),
                Ui.twoColumns(Ui.field("Precio de venta", precioVenta), Ui.field("Precio mayorista", precioMayorista)),
                Ui.field("Precio distribuidor", precioDistribuidor),
                editing ? new VBox() : Ui.twoColumns(Ui.field("Stock inicial", stock), Ui.field("Stock mínimo", stockMinimo)),
                editing ? Ui.field("Stock mínimo", stockMinimo) : new VBox(),
                Ui.twoColumns(Ui.field("Categoría (nombre)", categoria), Ui.field("Unidad de medida (nombre)", medida)),
                Ui.field("Estado", estado),
                Ui.field("URL de imagen (opcional)", imagenUrl),
                manejaLote,
                editing ? new VBox() : loteBox);
        if (editing) {
            // El stock actual se conserva en el cuerpo del PUT aunque no se edite.
            stock.setText(String.valueOf(initial.stockSeguro()));
        }

        ScrollPane scroll = new ScrollPane(form);
        scroll.setFitToWidth(true);
        scroll.setMaxHeight(500);
        scroll.setHbarPolicy(ScrollPane.ScrollBarPolicy.NEVER);
        scroll.setPadding(new Insets(0));
        dialog.content(scroll);
        dialog.submitText(editing ? "Guardar cambios" : "Crear producto");

        dialog.onSubmit(() -> {
            dialog.clearError();
            String name = trim(nombre.getText());
            if (name.isBlank()) {
                dialog.showError("El nombre del producto es obligatorio.");
                return;
            }
            String code = trim(codigoUnico.getText());
            if (code.isBlank()) {
                dialog.showError("El código único es obligatorio.");
                return;
            }
            if (code.length() > 10) {
                dialog.showError("El código único no puede superar 10 caracteres.");
                return;
            }
            BigDecimal price = Formatters.parseMoney(precioVenta.getText());
            if (price.compareTo(BigDecimal.ZERO) < 0) {
                dialog.showError("El precio de venta no puede ser negativo.");
                return;
            }
            int stockValue = parseInt(stock.getText());
            int minValue = parseInt(stockMinimo.getText());
            if (stockValue < 0 || minValue < 0) {
                dialog.showError("El stock y el stock mínimo deben ser enteros mayores o iguales a cero.");
                return;
            }
            if (estado.getValue() == null) {
                dialog.showError("Selecciona un estado válido.");
                return;
            }
            String cat = categoria.getValue();
            String unit = medida.getValue();
            if (cat == null || cat.isBlank() || unit == null || unit.isBlank()) {
                dialog.showError("Selecciona una categoría y una unidad de medida.");
                return;
            }
            if (!editing && manejaLote.isSelected() && trim(numeroLote.getText()).isBlank()) {
                dialog.showError("El número de lote es obligatorio cuando el producto maneja lote.");
                return;
            }

            BigDecimal wholesale = blankToNullMoney(precioMayorista.getText());
            BigDecimal distributor = blankToNullMoney(precioDistribuidor.getText());
            if ((wholesale != null && wholesale.compareTo(BigDecimal.ZERO) < 0)
                    || (distributor != null && distributor.compareTo(BigDecimal.ZERO) < 0)) {
                dialog.showError("Los precios no pueden ser negativos.");
                return;
            }
            ProductoRequest producto = new ProductoRequest(
                    nullIfBlank(codigoBarras.getText()),
                    name, price, stockValue, minValue,
                    nullIfBlank(imagenUrl.getText()),
                    manejaLote.isSelected(),
                    wholesale, distributor, code, cat,
                    estado.getValue().idEstado(), unit);

            dialog.setBusy(true);
            if (editing) {
                Async.supply(() -> context.products().update(initial.idProducto(), producto),
                        saved -> {
                            dialog.setBusy(false);
                            dialog.close();
                            context.navigator().toast("Producto actualizado.", false);
                            if (onSaved != null) {
                                onSaved.run();
                            }
                        },
                        error -> {
                            dialog.setBusy(false);
                            dialog.showError(message(error));
                        });
            } else {
                LocalDateTime entrada = fechaEntrada.getValue() == null
                        ? LocalDateTime.now().withNano(0)
                        : fechaEntrada.getValue().atStartOfDay();
                LoteRequest lote = new LoteRequest(
                        nullIfBlank(numeroLote.getText()), entrada, stockValue, null, null);
                CertificadoRequest certificado = trim(certificadoNumero.getText()).isBlank()
                        ? null
                        : new CertificadoRequest(trim(certificadoNumero.getText()),
                        certificadoFecha.getValue(), nullIfBlank(certificadoArchivo.getText()));
                ProductoInventarioRequest request = new ProductoInventarioRequest(producto, lote, certificado);
                Async.supply(() -> context.products().createWithStock(request),
                        saved -> {
                            dialog.setBusy(false);
                            dialog.close();
                            context.navigator().toast("Producto creado con saldo inicial.", false);
                            if (onSaved != null) {
                                onSaved.run();
                            }
                        },
                        error -> {
                            dialog.setBusy(false);
                            dialog.showError(message(error));
                        });
            }
        });
        dialog.show();
    }

    private static int parseInt(String value) {
        try {
            return Integer.parseInt(value == null ? "0" : value.trim());
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    private static BigDecimal blankToNullMoney(String value) {
        return value == null || value.isBlank() ? null : Formatters.parseMoney(value);
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }

    private static String nullIfBlank(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String safe(String value) {
        return value == null ? "" : value;
    }

    private static String message(Throwable error) {
        return error instanceof ApiException api ? api.getMessage() : "No se pudo guardar el producto.";
    }
}
