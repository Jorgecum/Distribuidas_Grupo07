package com.soldamaster.app.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.soldamaster.app.model.Dashboard.ActividadDTO;
import com.soldamaster.app.model.Dashboard.ReporteCompraDTO;
import com.soldamaster.app.model.Dashboard.ReporteVentaDTO;
import com.soldamaster.app.model.Dashboard.ResumenDashboardDTO;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class DashboardService {
    private final ApiClient api;

    public DashboardService(ApiClient api) {
        this.api = api;
    }

    public ResumenDashboardDTO resumen() {
        return api.get("/dashboard/resumen", null, new TypeReference<>() {
        });
    }

    public List<ActividadDTO> actividad() {
        return api.get("/dashboard/actividad", null, new TypeReference<>() {
        });
    }

    public ReporteVentaDTO reporteVentas(int page, int size, String dateStart, String dateEnd,
                                         String docType, String client) {
        Map<String, Object> query = new LinkedHashMap<>();
        query.put("page", page);
        query.put("size", size);
        query.put("dateStart", dateStart);
        query.put("dateEnd", dateEnd);
        query.put("docType", docType);
        query.put("client", client);
        return api.get("/reporte/ventas", query, new TypeReference<>() {
        });
    }

    public ReporteCompraDTO reporteCompras(int page, int size, Integer proveedor,
                                           String dateStart, String dateEnd) {
        Map<String, Object> query = new LinkedHashMap<>();
        query.put("page", page);
        query.put("size", size);
        query.put("proveedor", proveedor);
        query.put("dateStart", dateStart);
        query.put("dateEnd", dateEnd);
        return api.get("/reporte/compras", query, new TypeReference<>() {
        });
    }
}
