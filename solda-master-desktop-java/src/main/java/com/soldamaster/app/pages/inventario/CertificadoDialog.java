package com.soldamaster.app.pages.inventario;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Productos.CertificadoRequest;
import com.soldamaster.app.model.Productos.LoteResponse;
import com.soldamaster.app.ui.ModalDialog;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import javafx.scene.control.DatePicker;
import javafx.scene.control.TextField;
import javafx.scene.layout.VBox;

import java.time.LocalDate;

/** Adjunta un certificado a un lote existente. */
public final class CertificadoDialog {
    private CertificadoDialog() {
    }

    public static void show(AppContext context, LoteResponse lote, Runnable onSaved) {
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(), "Certificado de lote",
                "Lote " + (lote.numeroLote() == null ? "#" + lote.idLote() : lote.numeroLote())).width(560);
        TextField numero = Ui.input("CERT-001");
        DatePicker fecha = new DatePicker(LocalDate.now());
        TextField archivo = Ui.input("https://… (opcional)");

        VBox content = new VBox(12,
                Ui.field("Número de certificado", numero),
                Ui.field("Fecha de emisión", fecha),
                Ui.field("URL del archivo", archivo));
        dialog.content(content);
        dialog.submitText("Guardar certificado");
        dialog.onSubmit(() -> {
            dialog.clearError();
            if (numero.getText() == null || numero.getText().isBlank()) {
                dialog.showError("El número de certificado es obligatorio.");
                return;
            }
            if (fecha.getValue() == null) {
                dialog.showError("Indica la fecha de emisión.");
                return;
            }
            CertificadoRequest request = new CertificadoRequest(numero.getText().trim(),
                    fecha.getValue(), archivo.getText() == null || archivo.getText().isBlank()
                    ? null : archivo.getText().trim());
            dialog.setBusy(true);
            Async.supply(() -> context.products().crearCertificado(lote.idLote(), request),
                    updated -> {
                        dialog.setBusy(false);
                        dialog.close();
                        context.navigator().toast("Certificado adjuntado al lote.", false);
                        if (onSaved != null) {
                            onSaved.run();
                        }
                    },
                    error -> {
                        dialog.setBusy(false);
                        dialog.showError(error instanceof ApiException api
                                ? api.getMessage() : "No se pudo guardar el certificado.");
                    });
        });
        dialog.show();
    }
}
