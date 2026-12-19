package com.soldamaster.app.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.soldamaster.app.model.Entidades.EntidadRequest;
import com.soldamaster.app.model.Entidades.EntidadResponse;
import com.soldamaster.app.model.Entidades.LoginRequest;
import com.soldamaster.app.model.Entidades.LoginResponse;
import com.soldamaster.app.model.PageResponse;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class EntityService {
    private final ApiClient api;

    public EntityService(ApiClient api) {
        this.api = api;
    }

    public LoginResponse login(String usuario, String password) {
        return api.post("/auth/login", new LoginRequest(usuario, password), new TypeReference<>() {
        });
    }

    public PageResponse<EntidadResponse> list(int page, int size, String tipoEntidad,
                                              String tipoDocumento, String busqueda) {
        Map<String, Object> query = new LinkedHashMap<>();
        query.put("page", page);
        query.put("size", size);
        query.put("tipoEntidad", tipoEntidad);
        query.put("tipoDocumento", tipoDocumento);
        query.put("busqueda", busqueda);
        return api.get("/entidad", query, new TypeReference<>() {
        });
    }

    public List<EntidadResponse> all() {
        return api.get("/entidad/todas", null, new TypeReference<>() {
        });
    }

    public EntidadResponse byId(int id) {
        return api.get("/entidad/" + id, null, new TypeReference<>() {
        });
    }

    public EntidadResponse create(EntidadRequest request) {
        return api.post("/entidad", request, new TypeReference<>() {
        });
    }

    public EntidadResponse update(int id, EntidadRequest request) {
        return api.put("/entidad/" + id, request, new TypeReference<>() {
        });
    }
}
