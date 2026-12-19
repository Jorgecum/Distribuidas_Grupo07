package com.soldamaster.app.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Catálogos y referencias simples del backend. */
public final class Catalogos {
    private Catalogos() {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record EstadoResponse(Integer idEstado, String tipoCodigo, String nombre) {
        @Override
        public String toString() {
            return nombre == null ? "" : nombre;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CategoriaResponse(Integer idCategoria, String nombre) {
        @Override
        public String toString() {
            return nombre == null ? "" : nombre.trim();
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record MedidaResponse(Integer idMedida, String nombre) {
        @Override
        public String toString() {
            return nombre == null ? "" : nombre;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record TipoEntidadResponse(Integer idTipoEntidad, String nombre) {
        @Override
        public String toString() {
            return nombre == null ? "" : nombre;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record RolResponse(Integer idRol, String nombre) {
        @Override
        public String toString() {
            return nombre == null ? "" : nombre;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record MetodoPagoResponse(Integer idMetodoPago, String nombre) {
        @Override
        public String toString() {
            return nombre == null ? "" : nombre;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record TipoMovimientoResponse(Integer idTipoMovimiento, String nombre) {
        @Override
        public String toString() {
            return nombre == null ? "" : nombre;
        }
    }
}
