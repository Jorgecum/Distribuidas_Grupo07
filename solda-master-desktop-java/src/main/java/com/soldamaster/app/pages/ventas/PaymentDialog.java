package com.soldamaster.app.pages.ventas;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Catalogos.MetodoPagoResponse;
import com.soldamaster.app.model.Ventas.PagoRequest;
import com.soldamaster.app.model.Ventas.PagoResponse;
import com.soldamaster.app.model.Ventas.VentaResponse;
import com.soldamaster.app.ui.ModalDialog;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import com.soldamaster.app.util.Formatters;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.TextField;
import javafx.scene.layout.VBox;

import java.math.BigDecimal;

/** Formulario reutilizable de cobro de una venta a crédito. */
public final class PaymentDialog {
    private PaymentDialog() {
    }

    public static void show(AppContext context, VentaResponse venta, BigDecimal pendiente,
                            Runnable onDone) {
        BigDecimal max = pendiente == null ? BigDecimal.ZERO : pendiente;
        if (max.compareTo(BigDecimal.ZERO) <= 0) {
            ModalDialog.info(context.navigator().ownerWindow(), "Venta sin pendiente",
                    "Esta venta no tiene cuotas pendientes por cobrar.");
            return;
        }

        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(), "Registrar pago",
                "Comprobante " + safe(venta.serieCorrelativa()) + " · pendiente " + Formatters.money(max));
        TextField monto = Ui.input("0.00");
        monto.setText(max.toPlainString());
        TextField referencia = Ui.input("Referencia del pago (opcional)");
        ComboBox<MetodoPagoResponse> metodo = Ui.combo(context.catalogs().metodosPago, "Método de pago");
        if (!metodo.getItems().isEmpty()) {
            metodo.getSelectionModel().selectFirst();
        }
        Label hint = Ui.muted("El servidor distribuye el pago sobre las cuotas pendientes en orden.");
        hint.setWrapText(true);

        VBox content = new VBox(12,
                Ui.field("Monto a cobrar", monto),
                Ui.field("Método de pago", metodo),
                Ui.field("Referencia", referencia),
                hint);
        dialog.content(content);
        dialog.submitText("Registrar pago");

        dialog.onSubmit(() -> {
            dialog.clearError();
            BigDecimal value = Formatters.parseMoney(monto.getText());
            if (value.compareTo(BigDecimal.ZERO) <= 0) {
                dialog.showError("El monto debe ser mayor que cero.");
                return;
            }
            if (value.compareTo(max) > 0) {
                dialog.showError("El monto no puede superar el pendiente de " + Formatters.money(max) + ".");
                return;
            }
            if (metodo.getValue() == null) {
                dialog.showError("Selecciona un método de pago. Si no aparece ninguno, el backend no los tiene configurados.");
                return;
            }
            dialog.setBusy(true);
            PagoRequest request = new PagoRequest(value,
                    referencia.getText() == null || referencia.getText().isBlank()
                            ? "COBRO-" + System.currentTimeMillis()
                            : referencia.getText().trim(),
                    metodo.getValue().idMetodoPago(), venta.idVenta());
            Async.supply(() -> context.sales().registrarPago(request),
                    response -> {
                        dialog.setBusy(false);
                        dialog.close();
                        context.navigator().toast("Pago de " + Formatters.money(response.montoTotal())
                                + " registrado.", false);
                        if (onDone != null) {
                            onDone.run();
                        }
                    },
                    error -> {
                        dialog.setBusy(false);
                        dialog.showError(error instanceof ApiException api
                                ? api.getMessage() : "No se pudo registrar el pago.");
                    });
        });
        dialog.show();
    }

    private static String safe(String value) {
        return value == null || value.isBlank() ? "—" : value;
    }
}
