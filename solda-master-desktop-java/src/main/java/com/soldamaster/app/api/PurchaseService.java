package com.soldamaster.app.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.soldamaster.app.model.Compras.CompraRequest;
import com.soldamaster.app.model.Compras.CompraResponse;
import com.soldamaster.app.model.Compras.OrdenCompraRequest;
import com.soldamaster.app.model.Compras.OrdenCompraResponse;
import com.soldamaster.app.model.PageResponse;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class PurchaseService {
    private final ApiClient api;

    public PurchaseService(ApiClient api) {
        this.api = api;
    }

    public OrdenCompraResponse crearOrden(OrdenCompraRequest request) {
        return api.post("/orden-compra", request, new TypeReference<>() {
        });
    }

    public PageResponse<OrdenCompraResponse> ordenes(int page, int size, String search) {
        Map<String, Object> query = new LinkedHashMap<>();
        query.put("page", page);
        query.put("size", size);
        query.put("search", search);
        return api.get("/orden-compra/global", query, new TypeReference<>() {
        });
    }

    public OrdenCompraResponse orden(int id) {
        return api.get("/orden-compra/" + id, null, new TypeReference<>() {
        });
    }

    public List<OrdenCompraResponse> pendientes() {
        return api.get("/orden-compra/pendientes", null, new TypeReference<>() {
        });
    }

    public OrdenCompraResponse rechazarOrden(int id) {
        return api.put("/orden-compra/" + id + "/rechazar", null, new TypeReference<>() {
        });
    }

    public PageResponse<CompraResponse> compras(int page, int size, String search) {
        Map<String, Object> query = new LinkedHashMap<>();
        query.put("page", page);
        query.put("size", size);
        query.put("search", search);
        return api.get("/compra/global", query, new TypeReference<>() {
        });
    }

    public CompraResponse compra(int id) {
        return api.get("/compra/" + id, null, new TypeReference<>() {
        });
    }

    public CompraResponse crearCompra(CompraRequest request) {
        return api.post("/compra", request, new TypeReference<>() {
        });
    }
}
