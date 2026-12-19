package com.soldamaster.app.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.soldamaster.app.model.PageResponse;
import com.soldamaster.app.model.Productos.CertificadoRequest;
import com.soldamaster.app.model.Productos.LoteRequest;
import com.soldamaster.app.model.Productos.LoteResponse;
import com.soldamaster.app.model.Productos.MovimientoInventarioResponse;
import com.soldamaster.app.model.Productos.ProductoInventarioRequest;
import com.soldamaster.app.model.Productos.ProductoRequest;
import com.soldamaster.app.model.Productos.ProductoResponse;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class ProductService {
    private final ApiClient api;

    public ProductService(ApiClient api) {
        this.api = api;
    }

    public List<ProductoResponse> all() {
        return api.get("/productos/todos", null, new TypeReference<>() {
        });
    }

    public PageResponse<ProductoResponse> list(int page, int size, String busqueda, Integer idCategoria) {
        Map<String, Object> query = new LinkedHashMap<>();
        query.put("page", page);
        query.put("size", size);
        query.put("busqueda", busqueda);
        query.put("idCategoria", idCategoria);
        return api.get("/productos", query, new TypeReference<>() {
        });
    }

    public ProductoResponse byId(int id) {
        return api.get("/productos/" + id, null, new TypeReference<>() {
        });
    }

    public ProductoResponse update(int id, ProductoRequest request) {
        return api.put("/productos/" + id, request, new TypeReference<>() {
        });
    }

    /** No existe POST /productos: el alta se hace con saldo inicial vía inventario. */
    public MovimientoInventarioResponse createWithStock(ProductoInventarioRequest request) {
        return api.post("/inventario/producto", request, new TypeReference<>() {
        });
    }

    public LoteResponse crearLote(LoteRequest request) {
        return api.post("/inventario/lote", request, new TypeReference<>() {
        });
    }

    public LoteResponse crearCertificado(int idLote, CertificadoRequest request) {
        return api.post("/inventario/certificado/" + idLote, request, new TypeReference<>() {
        });
    }

    public List<LoteResponse> lotesPorProducto(int idProducto) {
        return api.get("/lote/producto/" + idProducto, null, new TypeReference<>() {
        });
    }

    public List<MovimientoInventarioResponse> kardexProducto(int idProducto) {
        return api.get("/kardex/producto/" + idProducto, null, new TypeReference<>() {
        });
    }

    public List<MovimientoInventarioResponse> kardexGlobal() {
        return api.get("/kardex/global", null, new TypeReference<>() {
        });
    }
}
