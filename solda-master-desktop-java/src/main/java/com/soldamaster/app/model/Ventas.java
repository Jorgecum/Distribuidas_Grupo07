package com.soldamaster.app.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.soldamaster.app.model.Catalogos.EstadoResponse;
import com.soldamaster.app.model.Catalogos.MetodoPagoResponse;
import com.soldamaster.app.model.Entidades.EntidadResponse;
import com.soldamaster.app.model.Entidades.UsuarioResponse;
import com.soldamaster.app.model.Productos.LoteResponse;
import com.soldamaster.app.model.Productos.ProductoResponse;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Ventas, detalles, créditos, pagos y cuotas. */
public final class Ventas {
    private Ventas() {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record DetalleVentaResponse(
            Integer cantidad,
            BigDecimal precioUnitario,
            BigDecimal descuentoProducto,
            BigDecimal subTotal,
            LoteResponse idLote,
            ProductoResponse idProducto,
            VentaResponse idVenta
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record VentaResponse(
            Integer idVenta,
            Integer idVentaOrigen,
            String tipoComprobante,
            LocalDateTime fechaEmision,
            String serieCorrelativa,
            BigDecimal total,
            BigDecimal subtotal,
            BigDecimal descuentoGlobal,
            EntidadResponse idCliente,
            EstadoResponse idEstadoVenta,
            UsuarioResponse idUsuario,
            List<DetalleVentaResponse> detallesVentasList
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record VentaCreditoResponse(
            Integer idVenta,
            String serieCorrelativa,
            BigDecimal total,
            BigDecimal totalPendiente,
            String estado,
            EntidadResponse cliente
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CuotaResponse(
            Integer idCuota,
            Integer numeroCuota,
            LocalDate fechaVencimiento,
            BigDecimal monto,
            EstadoResponse idEstadoCuota,
            VentaResponse idVenta,
            BigDecimal montoPagado,
            BigDecimal montoPendiente
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record PagoResponse(
            Integer idPago,
            BigDecimal montoTotal,
            LocalDateTime fecha,
            String referenciaPago,
            MetodoPagoResponse idMetodoPago,
            VentaResponse idVenta
    ) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PagoRequest(
            BigDecimal montoTotal,
            String referenciaPago,
            Integer idMetodoPago,
            Integer idVenta
    ) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CuotaRequest(
            Integer numeroCuota,
            LocalDate fechaVencimiento,
            BigDecimal monto,
            Integer idEstadoCuota,
            Integer idVenta
    ) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record DetalleVentaRequest(
            Integer cantidad,
            BigDecimal precioUnitario,
            BigDecimal descuentoProducto,
            BigDecimal subTotal,
            Integer idLote,
            Integer idProducto,
            Integer idVenta
    ) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record VentaRequest(
            Integer idVentaOrigen,
            String serieCorrelativa,
            String tipoComprobante,
            LocalDateTime fechaEmision,
            BigDecimal total,
            BigDecimal subtotal,
            BigDecimal descuentoGlobal,
            Integer idCliente,
            Integer idEstadoVenta,
            Integer idUsuario,
            List<DetalleVentaRequest> detallesVentasList,
            List<PagoRequest> pagosList,
            List<CuotaRequest> cuotasList
    ) {
    }
}
