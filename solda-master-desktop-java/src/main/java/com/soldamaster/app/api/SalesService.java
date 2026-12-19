package com.soldamaster.app.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.soldamaster.app.model.Ventas.CuotaResponse;
import com.soldamaster.app.model.Ventas.PagoRequest;
import com.soldamaster.app.model.Ventas.PagoResponse;
import com.soldamaster.app.model.Ventas.VentaCreditoResponse;
import com.soldamaster.app.model.Ventas.VentaRequest;
import com.soldamaster.app.model.Ventas.VentaResponse;

import java.util.List;

public final class SalesService {
    private final ApiClient api;

    public SalesService(ApiClient api) {
        this.api = api;
    }

    public VentaResponse create(VentaRequest request) {
        return api.post("/venta", request, new TypeReference<>() {
        });
    }

    public List<VentaResponse> all() {
        return api.get("/venta", null, new TypeReference<>() {
        });
    }

    public VentaResponse byId(int id) {
        return api.get("/venta/" + id, null, new TypeReference<>() {
        });
    }

    public List<VentaCreditoResponse> creditos() {
        return api.get("/venta/credito", null, new TypeReference<>() {
        });
    }

    public List<CuotaResponse> cuotasPorCobrar() {
        return api.get("/pago/cuotas", null, new TypeReference<>() {
        });
    }

    public List<CuotaResponse> cuotasPorVenta(int idVenta) {
        return api.get("/pago/cuotas/" + idVenta, null, new TypeReference<>() {
        });
    }

    public List<PagoResponse> pagos() {
        return api.get("/pago", null, new TypeReference<>() {
        });
    }

    public PagoResponse registrarPago(PagoRequest request) {
        return api.post("/pago", request, new TypeReference<>() {
        });
    }
}
