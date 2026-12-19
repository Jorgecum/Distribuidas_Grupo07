package com.soldamaster.app.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.soldamaster.app.model.Catalogos.CategoriaResponse;
import com.soldamaster.app.model.Catalogos.EstadoResponse;
import com.soldamaster.app.model.Catalogos.MedidaResponse;
import com.soldamaster.app.model.Catalogos.TipoMovimientoResponse;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** Productos, lotes, certificados y kardex. */
public final class Productos {
    private Productos() {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ProductoResponse(
            Integer idProducto,
            String codigoBarras,
            String nombreDescripcion,
            BigDecimal precioVenta,
            Integer stock,
            Integer stockMinimo,
            String imagenUrl,
            Boolean manejaLote,
            BigDecimal precioMayorista,
            BigDecimal precioDistribuidor,
            String codigoUnico,
            CategoriaResponse idCategoria,
            EstadoResponse idEstado,
            MedidaResponse idUnidadMedida
    ) {
        public int stockSeguro() {
            return stock == null ? 0 : stock;
        }

        public BigDecimal precioSeguro(String tipoPrecio) {
            BigDecimal valor = switch (tipoPrecio) {
                case "precioMayorista" -> precioMayorista;
                case "precioDistribuidor" -> precioDistribuidor;
                default -> precioVenta;
            };
            return valor == null ? BigDecimal.ZERO : valor;
        }

        public boolean stockCritico() {
            return stockSeguro() <= (stockMinimo == null ? 0 : stockMinimo);
        }

        @Override
        public String toString() {
            return nombreDescripcion == null ? "" : nombreDescripcion;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CertificadoResponse(
            Integer idCertificado,
            String numero,
            LocalDate fechaEmision,
            String archivoUrl
    ) {
        @Override
        public String toString() {
            return numero == null ? "" : numero;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record LoteResponse(
            Integer idLote,
            String numeroLote,
            LocalDateTime fechaEntrada,
            Integer stockLote,
            CertificadoResponse idCertificado,
            ProductoResponse idProducto
    ) {
        @Override
        public String toString() {
            return numeroLote == null ? "Lote " + idLote : numeroLote;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record MovimientoInventarioResponse(
            Integer idMovimiento,
            int cantidad,
            LocalDateTime fecha,
            String referencia,
            LoteResponse idLote,
            ProductoResponse idProducto,
            TipoMovimientoResponse idTipoMovimiento
    ) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ProductoRequest(
            String codigoBarras,
            String nombreDescripcion,
            BigDecimal precioVenta,
            Integer stock,
            Integer stockMinimo,
            String imagenUrl,
            Boolean manejaLote,
            BigDecimal precioMayorista,
            BigDecimal precioDistribuidor,
            String codigoUnico,
            String idCategoria,
            Integer idEstado,
            String idUnidadMedida
    ) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LoteRequest(
            String numeroLote,
            LocalDateTime fechaEntrada,
            Integer stockLote,
            Integer idCertificado,
            Integer idProducto
    ) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CertificadoRequest(String numero, LocalDate fechaEmision, String archivoUrl) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ProductoInventarioRequest(
            ProductoRequest producto,
            LoteRequest lote,
            CertificadoRequest certificado
    ) {
    }
}
