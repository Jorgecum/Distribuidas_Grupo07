package com.soldamaster.app.session;

import com.soldamaster.app.model.Entidades.EntidadResponse;
import com.soldamaster.app.model.Entidades.LoginResponse;

/**
 * Perfil autenticado y JWT entregado por POST /auth/login.
 * El token va en Authorization: Bearer &lt;token&gt; en todas las demás rutas.
 */
public record Session(int idUsuario, EntidadResponse entidad, String nombreRol, String token) {

    public static Session from(LoginResponse response) {
        return new Session(response.idUsuario(), response.entidad(), response.nombreRol(), response.token());
    }

    public String displayName() {
        if (entidad != null && entidad.nombreRazonSocial() != null && !entidad.nombreRazonSocial().isBlank()) {
            return entidad.nombreRazonSocial();
        }
        return "Usuario #" + idUsuario;
    }

    public String roleLabel() {
        if (nombreRol == null) {
            return "Sin rol";
        }
        return switch (nombreRol.toUpperCase()) {
            case "ADMIN", "ADMINISTRADOR" -> "Administrador";
            case "VENDEDOR" -> "Vendedor";
            case "CONTADOR" -> "Contador";
            case "ALMACENERO" -> "Almacenero";
            default -> nombreRol;
        };
    }

    public boolean isAdmin() {
        return "ADMIN".equalsIgnoreCase(nombreRol) || "ADMINISTRADOR".equalsIgnoreCase(nombreRol);
    }

    public boolean isVendedor() {
        return "VENDEDOR".equalsIgnoreCase(nombreRol);
    }

    /** Solo Administrador y Vendedor pueden acceder al Punto de Venta. */
    public boolean isPosAllowed() {
        return isAdmin() || isVendedor();
    }

    public boolean isContador() {
        return "CONTADOR".equalsIgnoreCase(nombreRol);
    }

    public boolean isAlmacenero() {
        return "ALMACENERO".equalsIgnoreCase(nombreRol);
    }

    /**
     * El rol controla únicamente la visibilidad de menús; el backend protege el
     * acceso con JWT pero no valida roles por endpoint.
     */
    public boolean canAccess(NavSection section) {
        if (isAdmin()) {
            return true;
        }
        if (isVendedor()) {
            return section != NavSection.COMPRAS;
        }
        if (isContador()) {
            return section != NavSection.INVENTARIO;
        }
        if (isAlmacenero()) {
            // Igual que la app móvil: sin pestaña de ventas.
            return section != NavSection.VENTAS;
        }
        return section == NavSection.INICIO
                || section == NavSection.ENTIDADES
                || section == NavSection.REPORTES;
    }
}
