package com.soldamaster.app.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.soldamaster.app.model.Catalogos.EstadoResponse;
import com.soldamaster.app.model.Catalogos.RolResponse;
import com.soldamaster.app.model.Catalogos.TipoEntidadResponse;

/** Entidades (clientes, proveedores, empleados) y usuarios. */
public final class Entidades {
    private Entidades() {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record EntidadResponse(
            Integer idEntidad,
            String tipoDocumento,
            String numeroDocumento,
            String nombreRazonSocial,
            String direccion,
            String telefono,
            String email,
            EstadoResponse idEstado,
            TipoEntidadResponse idTipoEntidad
    ) {
        @Override
        public String toString() {
            return nombreRazonSocial == null ? "" : nombreRazonSocial;
        }
    }

    /**
     * Usuario anidado en ventas/compras/órdenes.
     * La API nueva ya no expone el hash de contraseña.
     */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record UsuarioResponse(
            Integer idUsuario,
            String usuario,
            EntidadResponse idEntidad,
            EstadoResponse idEstado,
            RolResponse idRol
    ) {
        @Override
        public String toString() {
            return usuario == null ? "" : usuario;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record LoginResponse(Integer idUsuario, EntidadResponse entidad, String nombreRol,
                                String token) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LoginRequest(String usuario, String password) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record EntidadRequest(
            String tipoDocumento,
            String numeroDocumento,
            String nombreRazonSocial,
            String direccion,
            String telefono,
            String email,
            Integer idEstado,
            Integer idTipoEntidad
    ) {
    }
}
