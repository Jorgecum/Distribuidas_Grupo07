package com.soldamaster.app.pages.inventario;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Productos.CertificadoRequest;
import com.soldamaster.app.model.Productos.LoteRequest;
import com.soldamaster.app.model.Productos.LoteResponse;
import com.soldamaster.app.model.Productos.ProductoResponse;
import com.soldamaster.app.ui.ModalDialog;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import javafx.scene.control.ComboBox;
import javafx.scene.control.DatePicker;
import javafx.scene.control.TextField;
import javafx.scene.layout.VBox;

import java.time.LocalDate;
import java.util.List;

/** Ingreso manual de un lote (aumenta el stock del producto). */
public final class LoteDialog {
    private LoteDialog() {
    }

    public static void show(AppContext context, List<ProductoResponse> productos,
                            ProductoResponse preselected, Runnable onSaved) {
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(), "Registrar lote",
                "El ingreso aumenta el stock del producto y queda en el kardex.").width(620);
        ComboBox<ProductoResponse> producto = Ui.combo(productos, "Producto");
        TextField numero = Ui.input("L-001");
        DatePicker fecha = new DatePicker(LocalDate.now());
        TextField stock = Ui.input("0");
        TextField certificadoNumero = Ui.input("CERT-001 (opcional)");
        DatePicker certificadoFecha = new DatePicker(LocalDate.now());
        TextField certificadoArchivo = Ui.input("https://… (opcional)");

        if (preselected != null) {
            producto.getItems().stream()
                    .filter(p -> p.idProducto().equals(preselected.idProducto()))
                    .findFirst().ifPresent(producto::setValue);
        }
        if (producto.getValue() == null && !producto.getItems().isEmpty()) {
            producto.getSelectionModel().selectFirst();
        }

        VBox content = new VBox(12,
                Ui.field("Producto", producto),
                Ui.twoColumns(Ui.field("Número de lote", numero), Ui.field("Fecha de entrada", fecha)),
                Ui.field("Stock del lote", stock, "Debe ser un entero mayor que cero."),
                Ui.softBox(Ui.text("Certificado (opcional)", "h3"),
                        Ui.twoColumns(Ui.field("Número", certificadoNumero),
                                Ui.field("Fecha de emisión", certificadoFecha)),
                        Ui.field("URL del archivo", certificadoArchivo)));
        dialog.content(content);
        dialog.submitText("Registrar lote");
        dialog.onSubmit(() -> {
            dialog.clearError();
            if (producto.getValue() == null) {
                dialog.showError("Selecciona un producto.");
                return;
            }
            String lotNumber = numero.getText() == null ? "" : numero.getText().trim();
            if (lotNumber.isBlank()) {
                dialog.showError("El número de lote es obligatorio.");
                return;
            }
            int qty;
            try {
                qty = Integer.parseInt(stock.getText() == null ? "0" : stock.getText().trim());
            } catch (NumberFormatException e) {
                qty = 0;
            }
            if (qty <= 0) {
                dialog.showError("El stock del lote debe ser mayor que cero.");
                return;
            }
            if (fecha.getValue() == null) {
                dialog.showError("Indica la fecha de entrada.");
                return;
            }
            LoteRequest request = new LoteRequest(lotNumber, fecha.getValue().atStartOfDay(),
                    qty, null, producto.getValue().idProducto());
            CertificadoRequest certificado = certificadoNumero.getText() == null
                    || certificadoNumero.getText().isBlank()
                    ? null
                    : new CertificadoRequest(certificadoNumero.getText().trim(),
                    certificadoFecha.getValue(), blankToNull(certificadoArchivo.getText()));

            dialog.setBusy(true);
            Async.supply(() -> {
                LoteResponse lote = context.products().crearLote(request);
                if (certificado != null && lote != null && lote.idLote() != null) {
                    context.products().crearCertificado(lote.idLote(), certificado);
                }
                return lote;
            }, lote -> {
                dialog.setBusy(false);
                dialog.close();
                context.navigator().toast("Lote registrado y stock actualizado.", false);
                if (onSaved != null) {
                    onSaved.run();
                }
            }, error -> {
                dialog.setBusy(false);
                dialog.showError(error instanceof ApiException api
                        ? api.getMessage() : "No se pudo registrar el lote.");
            });
        });
        dialog.show();
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
