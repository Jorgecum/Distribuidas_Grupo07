package com.soldamaster.app.ui;

import com.soldamaster.app.api.CatalogService;
import com.soldamaster.app.model.Catalogos.CategoriaResponse;
import com.soldamaster.app.model.Catalogos.EstadoResponse;
import com.soldamaster.app.model.Catalogos.MedidaResponse;
import com.soldamaster.app.model.Catalogos.MetodoPagoResponse;
import com.soldamaster.app.model.Catalogos.RolResponse;
import com.soldamaster.app.model.Catalogos.TipoEntidadResponse;
import com.soldamaster.app.util.Async;
import javafx.collections.FXCollections;
import javafx.collections.ObservableList;

import java.util.List;
import java.util.function.Consumer;

/** Catálogos compartidos por todos los formularios. */
public final class CatalogCache {
    public final ObservableList<CategoriaResponse> categorias = FXCollections.observableArrayList();
    public final ObservableList<MedidaResponse> medidas = FXCollections.observableArrayList();
    public final ObservableList<EstadoResponse> estados = FXCollections.observableArrayList();
    public final ObservableList<EstadoResponse> estadosGenerales = FXCollections.observableArrayList();
    public final ObservableList<EstadoResponse> estadosOrden = FXCollections.observableArrayList();
    public final ObservableList<EstadoResponse> estadosVenta = FXCollections.observableArrayList();
    public final ObservableList<EstadoResponse> estadosCuota = FXCollections.observableArrayList();
    public final ObservableList<TipoEntidadResponse> tiposEntidad = FXCollections.observableArrayList();
    public final ObservableList<RolResponse> roles = FXCollections.observableArrayList();
    public final ObservableList<MetodoPagoResponse> metodosPago = FXCollections.observableArrayList();

    private boolean loaded;
    private boolean loading;

    public boolean isLoaded() {
        return loaded;
    }

    public boolean isLoading() {
        return loading;
    }

    public void load(CatalogService service, Runnable onDone, Consumer<Throwable> onError) {
        if (loading) {
            return;
        }
        loading = true;
        Async.run(() -> {
            List<EstadoResponse> all = service.estados();
            List<CategoriaResponse> cats = service.categorias();
            List<MedidaResponse> meds = service.medidas();
            List<TipoEntidadResponse> tipos = service.tiposEntidad();
            List<RolResponse> rolesList = service.roles();
            List<MetodoPagoResponse> metodos = service.metodosPago();

            List<EstadoResponse> general = service.estadosPorCodigo("GENERAL");
            List<EstadoResponse> orden = service.estadosPorCodigo("ORDEN");
            List<EstadoResponse> venta = service.estadosPorCodigo("VENTA");
            List<EstadoResponse> cuota = service.estadosPorCodigo("CUOTA");

            javafx.application.Platform.runLater(() -> {
                estados.setAll(all);
                categorias.setAll(cats);
                medidas.setAll(meds);
                tiposEntidad.setAll(tipos);
                roles.setAll(rolesList);
                metodosPago.setAll(metodos);
                estadosGenerales.setAll(general);
                estadosOrden.setAll(orden);
                estadosVenta.setAll(venta);
                estadosCuota.setAll(cuota);
                loaded = true;
            });
        }, () -> {
            loading = false;
            if (onDone != null) {
                onDone.run();
            }
        }, error -> {
            loading = false;
            if (onError != null) {
                onError.accept(error);
            }
        });
    }

    public void reset() {
        loaded = false;
        loading = false;
        categorias.clear();
        medidas.clear();
        estados.clear();
        estadosGenerales.clear();
        estadosOrden.clear();
        estadosVenta.clear();
        estadosCuota.clear();
        tiposEntidad.clear();
        roles.clear();
        metodosPago.clear();
    }

    /**
     * Estado por defecto para entidades/usuarios. La BD nueva usa ACTIVO/USUARIO
     * (id 2); se toleran otras semillas.
     */
    public Integer idEstadoActivo() {
        Integer byUsuario = estados.stream()
                .filter(e -> "ACTIVO".equalsIgnoreCase(e.nombre()))
                .filter(e -> e.tipoCodigo() != null && "USUARIO".equalsIgnoreCase(e.tipoCodigo()))
                .map(EstadoResponse::idEstado)
                .findFirst()
                .orElse(null);
        if (byUsuario != null) {
            return byUsuario;
        }
        Integer byName = estados.stream()
                .filter(e -> "ACTIVO".equalsIgnoreCase(e.nombre()))
                .map(EstadoResponse::idEstado)
                .findFirst()
                .orElse(null);
        if (byName != null) {
            return byName;
        }
        return estados.isEmpty() ? null : estados.get(0).idEstado();
    }

    /** Estado por defecto para productos (la BD actual reutiliza ACTIVO/USUARIO). */
    public Integer idEstadoProductoActivo() {
        Integer byUsuario = estados.stream()
                .filter(e -> "ACTIVO".equalsIgnoreCase(e.nombre()))
                .filter(e -> e.tipoCodigo() != null && "USUARIO".equalsIgnoreCase(e.tipoCodigo()))
                .map(EstadoResponse::idEstado)
                .findFirst()
                .orElse(null);
        if (byUsuario != null) {
            return byUsuario;
        }
        Integer byProducto = estados.stream()
                .filter(e -> "ACTIVO".equalsIgnoreCase(e.nombre()))
                .filter(e -> e.tipoCodigo() != null && "PRODUCTO".equalsIgnoreCase(e.tipoCodigo()))
                .map(EstadoResponse::idEstado)
                .findFirst()
                .orElse(null);
        if (byProducto != null) {
            return byProducto;
        }
        return idEstadoActivo();
    }

    /** El backend consulta el id 3 para /orden-compra/pendientes. */
    public Integer idEstadoOrdenPendiente() {
        return estados.stream()
                .filter(e -> e.idEstado() != null && e.idEstado() == 3)
                .map(EstadoResponse::idEstado)
                .findFirst()
                .orElse(null);
    }

    /**
     * Acepta los estados de cuota que el backend considera "por cobrar":
     * 9 (POR COBRAR), 16 y 11 (PENDIENTE/PARCIAL).
     */
    public Integer idEstadoCuotaPorCobrar() {
        for (int candidate : new int[]{9, 16, 11}) {
            if (estados.stream().anyMatch(e -> e.idEstado() != null && e.idEstado() == candidate)) {
                return candidate;
            }
        }
        Integer byName = estadosCuota.stream()
                .filter(e -> e.nombre() != null && isPendingQuotaName(e.nombre()))
                .map(EstadoResponse::idEstado)
                .findFirst()
                .orElse(null);
        if (byName != null) {
            return byName;
        }
        return estados.stream()
                .filter(e -> e.nombre() != null && isPendingQuotaName(e.nombre()))
                .map(EstadoResponse::idEstado)
                .findFirst()
                .orElse(null);
    }

    private boolean isPendingQuotaName(String name) {
        String upper = name.toUpperCase();
        return upper.contains("POR COBRAR") || upper.contains("PENDIENTE") || upper.contains("PARCIAL");
    }

    public Integer findEstado(List<EstadoResponse> source, String nombre, Integer fallback) {
        return source.stream()
                .filter(e -> e.nombre() != null && e.nombre().equalsIgnoreCase(nombre))
                .map(EstadoResponse::idEstado)
                .findFirst()
                .orElseGet(() -> estados.stream()
                        .filter(e -> e.nombre() != null && e.nombre().equalsIgnoreCase(nombre))
                        .map(EstadoResponse::idEstado)
                        .findFirst()
                        .orElse(fallback));
    }

    public EstadoResponse estado(Integer id) {
        return estados.stream()
                .filter(e -> e.idEstado() != null && e.idEstado().equals(id))
                .findFirst()
                .orElse(null);
    }

    public String nombreMetodoPago(Integer id) {
        return metodosPago.stream()
                .filter(m -> m.idMetodoPago() != null && m.idMetodoPago().equals(id))
                .map(MetodoPagoResponse::nombre)
                .findFirst()
                .orElse("—");
    }

    public List<String> nombresCategorias() {
        return categorias.stream()
                .map(c -> c.nombre() == null ? "" : c.nombre().trim())
                .filter(s -> !s.isBlank())
                .toList();
    }

    public List<String> nombresMedidas() {
        return medidas.stream()
                .map(m -> m.nombre() == null ? "" : m.nombre().trim())
                .filter(s -> !s.isBlank())
                .toList();
    }
}
