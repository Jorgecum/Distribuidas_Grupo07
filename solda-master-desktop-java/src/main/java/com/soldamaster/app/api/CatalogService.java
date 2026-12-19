package com.soldamaster.app.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.soldamaster.app.model.Catalogos.CategoriaResponse;
import com.soldamaster.app.model.Catalogos.EstadoResponse;
import com.soldamaster.app.model.Catalogos.MedidaResponse;
import com.soldamaster.app.model.Catalogos.MetodoPagoResponse;
import com.soldamaster.app.model.Catalogos.RolResponse;
import com.soldamaster.app.model.Catalogos.TipoEntidadResponse;

import java.util.List;

public final class CatalogService {
    private final ApiClient api;

    public CatalogService(ApiClient api) {
        this.api = api;
    }

    public List<CategoriaResponse> categorias() {
        return api.get("/categoria", null, new TypeReference<>() {
        });
    }

    public List<MedidaResponse> medidas() {
        return api.get("/medida", null, new TypeReference<>() {
        });
    }

    public List<EstadoResponse> estados() {
        return api.get("/estado", null, new TypeReference<>() {
        });
    }

    public List<EstadoResponse> estadosPorCodigo(String codigo) {
        return api.get("/estado/" + codigo, null, new TypeReference<>() {
        });
    }

    public List<TipoEntidadResponse> tiposEntidad() {
        return api.get("/tipo-entidad", null, new TypeReference<>() {
        });
    }

    public List<RolResponse> roles() {
        return api.get("/usuarios/roles", null, new TypeReference<>() {
        });
    }

    public List<MetodoPagoResponse> metodosPago() {
        return api.get("/venta/metodo-pago", null, new TypeReference<>() {
        });
    }
}
