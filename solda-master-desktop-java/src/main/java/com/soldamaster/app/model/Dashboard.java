package com.soldamaster.app.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.math.BigDecimal;

/** Dashboard y reportes. */
public final class Dashboard {
    private Dashboard() {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ActividadDTO(String time, String label, String desc) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ResumenDashboardDTO(
            BigDecimal ventasHoy,
            BigDecimal ventasMes,
            BigDecimal comprasMes,
            BigDecimal utilidadNeta,
            Long totalClientes,
            Long totalProductos,
            Long inventarioUnidades,
            BigDecimal inventarioValor,
            Long alertasStockCritico
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ReporteCompraDTO(
            PageResponse<Compras.CompraResponse> pagina,
            BigDecimal totalRango,
            BigDecimal totalGlobal,
            Long cantidadGlobal
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ReporteVentaDTO(
            PageResponse<Ventas.VentaResponse> pagina,
            BigDecimal totalRango,
            BigDecimal totalGlobal,
            Long cantidadGlobal,
            BigDecimal ventasHoy,
            BigDecimal ventasMes
    ) {
    }
}
