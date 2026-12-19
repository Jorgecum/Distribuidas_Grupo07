package com.soldamaster.app.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.soldamaster.app.model.Catalogos.EstadoResponse;
import com.soldamaster.app.model.Entidades.EntidadResponse;
import com.soldamaster.app.model.Entidades.UsuarioResponse;
import com.soldamaster.app.model.Productos.LoteResponse;
import com.soldamaster.app.model.Productos.ProductoResponse;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Órdenes de compra y compras a proveedores. */
public final class Compras {
    private Compras() {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record DetalleOrdenResponse(
            Integer idDetalleOrden,
            Integer cantidadPedida,
            BigDecimal precioUnitarioPactado,
            OrdenCompraResponse idOrden,
            ProductoResponse idProducto
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record OrdenCompraResponse(
            Integer idOrden,
            LocalDateTime fechaPedido,
            LocalDate fechaEntrega,
            BigDecimal totalEstimado,
            EntidadResponse idProveedor,
            EstadoResponse idEstadoOrden,
            UsuarioResponse idUsuario,
            List<DetalleOrdenResponse> listaDetalles
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record DetalleCompraResponse(
            Integer idDetalleCompra,
            Integer cantidad,
            BigDecimal precioCostoUnitario,
            CompraResponse idCompra,
            LoteResponse idLote,
            ProductoResponse idProducto
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CompraResponse(
            Integer idCompra,
            String tipoComprobante,
            String serieCorrelativa,
            LocalDateTime fechaCompra,
            BigDecimal montoTotal,
            OrdenCompraResponse idOrden,
            EntidadResponse idProveedor,
            UsuarioResponse idUsuario,
            List<DetalleCompraResponse> listaDetalleCompra
    ) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record DetalleOrdenRequest(
            Integer cantidadPedida,
            BigDecimal precioUnitarioPactado,
            Integer idOrden,
            Integer idProducto
    ) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OrdenCompraRequest(
            LocalDateTime fechaPedido,
            LocalDate fechaEntrega,
            BigDecimal totalEstimado,
            Integer idProveedor,
            Integer idEstadoOrden,
            Integer idUsuario,
            List<DetalleOrdenRequest> listaDetalles
    ) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record DetalleCompraRequest(
            Integer cantidad,
            BigDecimal precioCostoUnitario,
            Integer idCompra,
            Integer idLote,
            String numeroLote,
            Integer idProducto
    ) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CompraRequest(
            String tipoComprobante,
            String serieCorrelativa,
            LocalDateTime fechaCompra,
            BigDecimal montoTotal,
            Integer idOrden,
            Integer idProveedor,
            Integer idUsuario,
            List<DetalleCompraRequest> listaDetalleCompra
    ) {
    }
}
