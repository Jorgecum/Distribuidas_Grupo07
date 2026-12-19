package com.soldaMaster.solda.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.soldaMaster.solda.dto.CompraRequest;
import com.soldaMaster.solda.dto.CompraResponse;
import com.soldaMaster.solda.dto.DetalleCompraRequest;
import com.soldaMaster.solda.dto.QrComprobanteDTO;
import com.soldaMaster.solda.dto.QrItemDTO;
import com.soldaMaster.solda.dto.QrProveedorDTO;
import com.soldaMaster.solda.dto.QrRegistroCompraRequest;
import com.soldaMaster.solda.dto.QrScanRequest;
import com.soldaMaster.solda.dto.QrScanResponse;
import com.soldaMaster.solda.entity.Compras;
import com.soldaMaster.solda.entity.Entidades;
import com.soldaMaster.solda.entity.EstadosSistema;
import com.soldaMaster.solda.entity.Productos;
import com.soldaMaster.solda.entity.TiposEntidad;
import com.soldaMaster.solda.exception.RecursoNoEncontradoException;
import com.soldaMaster.solda.repository.EntidadRepository;
import com.soldaMaster.solda.repository.EstadoRepository;
import com.soldaMaster.solda.repository.ProductoRepository;
import com.soldaMaster.solda.repository.TipoEntidadRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class QrCompraService {

    private final EntidadRepository entidadRepository;
    private final ProductoRepository productoRepository;
    private final EstadoRepository estadoRepository;
    private final TipoEntidadRepository tipoEntidadRepository;
    private final CompraService compraService;
    private final ObjectMapper objectMapper;

    /**
     * Procesa la cadena QR extendida y devuelve la información validada con el estado
     * de proveedor y productos (si son nuevos y si requieren lote).
     */
    public QrScanResponse escanearQr(QrScanRequest request) {
        if (request == null || request.getQrData() == null || request.getQrData().trim().isEmpty()) {
            throw new IllegalArgumentException("La cadena de código QR no puede estar vacía");
        }

        String qrRaw = request.getQrData().trim();

        // 1. Verificar si viene como JSON estructurado
        if (qrRaw.startsWith("{") && qrRaw.endsWith("}")) {
            return parsearJsonQr(qrRaw);
        }

        // 2. Parseo de cadena delimitada
        return parsearCadenaDelimitada(qrRaw);
    }

    private QrScanResponse parsearCadenaDelimitada(String qrRaw) {
        // Formato esperado de cabecera:
        // RUC|RAZON_SOCIAL|TIPO_COMPROBANTE|SERIE|CORRELATIVO|FECHA|TOTAL|ITEMS
        String[] partes = qrRaw.split("\\|", 8);
        if (partes.length < 7) {
            throw new IllegalArgumentException(
                "Formato de QR no válido. Debe contener al menos 7 campos separados por '|' (RUC|RAZON_SOCIAL|TIPO|SERIE|CORRELATIVO|FECHA|TOTAL)"
            );
        }

        String ruc = partes[0].trim();
        String razonSocial = partes[1].trim();
        String tipoComprobante = partes[2].trim();
        String serie = partes[3].trim();
        String correlativo = partes[4].trim();
        String fechaStr = partes[5].trim();
        String totalStr = partes[6].trim();
        String itemsBloque = partes.length > 7 ? partes[7].trim() : "";

        // Formato de serie correlativa unificada
        String serieCorrelativa = serie + "-" + correlativo;

        LocalDateTime fechaCompra = parsearFecha(fechaStr);
        BigDecimal montoTotal = parsearMonto(totalStr);

        // Validación de Proveedor
        QrProveedorDTO proveedorDTO = validarProveedor(ruc, razonSocial);

        // Cabecera comprobante
        QrComprobanteDTO comprobanteDTO = QrComprobanteDTO.builder()
                .tipoComprobante(tipoComprobante)
                .serie(serie)
                .correlativo(correlativo)
                .serieCorrelativa(serieCorrelativa)
                .fechaCompra(fechaCompra)
                .montoTotal(montoTotal)
                .build();

        // Parseo y validación de Items
        List<QrItemDTO> itemsDTO = parsearItems(itemsBloque);

        return QrScanResponse.builder()
                .proveedor(proveedorDTO)
                .comprobante(comprobanteDTO)
                .items(itemsDTO)
                .build();
    }

    private QrProveedorDTO validarProveedor(String ruc, String razonSocial) {
        Optional<Entidades> optEntidad = entidadRepository.findByNumeroDocumento(ruc);
        if (optEntidad.isPresent()) {
            Entidades entidad = optEntidad.get();
            return QrProveedorDTO.builder()
                    .idProveedor(entidad.getIdEntidad())
                    .ruc(entidad.getNumeroDocumento())
                    .razonSocial(entidad.getNombreRazonSocial())
                    .direccion(entidad.getDireccion())
                    .esNuevoProveedor(false)
                    .build();
        } else {
            return QrProveedorDTO.builder()
                    .idProveedor(null)
                    .ruc(ruc)
                    .razonSocial(razonSocial)
                    .direccion(null)
                    .esNuevoProveedor(true)
                    .build();
        }
    }

    private List<QrItemDTO> parsearItems(String itemsBloque) {
        List<QrItemDTO> resultado = new ArrayList<>();
        if (itemsBloque == null || itemsBloque.isEmpty()) {
            return resultado;
        }

        // Cada producto se separa por ';' o por salto de línea
        String[] lineasProductos = itemsBloque.split("[;\\r\\n]+");

        for (String linea : lineasProductos) {
            String itemStr = linea.trim();
            if (itemStr.isEmpty()) {
                continue;
            }

            // Separadores seguros de campos dentro del producto:
            // Soportamos '^', '~', '\t' o ','
            String[] campos;
            if (itemStr.contains("^")) {
                campos = itemStr.split("\\^");
            } else if (itemStr.contains("~")) {
                campos = itemStr.split("~");
            } else if (itemStr.contains("\t")) {
                campos = itemStr.split("\t");
            } else {
                campos = itemStr.split(",");
            }

            if (campos.length < 4) {
                log.warn("Línea de producto omitida por formato insuficiente: {}", itemStr);
                continue;
            }

            String codigoBarras = campos[0].trim();
            String descripcion = campos[1].trim();
            int cantidad = 1;
            try {
                cantidad = Integer.parseInt(campos[2].trim());
            } catch (NumberFormatException e) {
                log.warn("Cantidad inválida '{}' para código de barras {}, usando 1", campos[2], codigoBarras);
            }

            BigDecimal precioCosto = BigDecimal.ZERO;
            try {
                precioCosto = new BigDecimal(campos[3].trim());
            } catch (Exception e) {
                log.warn("Precio costo inválido '{}' para código de barras {}, usando 0", campos[3], codigoBarras);
            }

            // Buscar exclusivamente por codigoBarras en ProductoRepository
            Optional<Productos> optProd = productoRepository.findByCodigoBarras(codigoBarras);

            if (optProd.isPresent()) {
                Productos prod = optProd.get();
                boolean manejaLote = Boolean.TRUE.equals(prod.getManejaLote());
                resultado.add(QrItemDTO.builder()
                        .idProducto(prod.getIdProducto())
                        .codigoBarras(prod.getCodigoBarras())
                        .descripcion(prod.getNombreDescripcion())
                        .cantidad(cantidad)
                        .precioCostoUnitario(precioCosto)
                        .esNuevoProducto(false)
                        .requiereLote(manejaLote)
                        .numeroLote(null)
                        .build());
            } else {
                // Producto nuevo: no bloquea el flujo y prepara datos por defecto
                resultado.add(QrItemDTO.builder()
                        .idProducto(null)
                        .codigoBarras(codigoBarras)
                        .descripcion(descripcion)
                        .cantidad(cantidad)
                        .precioCostoUnitario(precioCosto)
                        .esNuevoProducto(true)
                        .requiereLote(false)
                        .numeroLote(null)
                        .build());
            }
        }

        return resultado;
    }

    private QrScanResponse parsearJsonQr(String jsonRaw) {
        try {
            JsonNode root = objectMapper.readTree(jsonRaw);
            String ruc = root.path("ruc").asText("");
            String razonSocial = root.path("razonSocial").asText("");
            String tipoComprobante = root.path("tipoComprobante").asText("FACTURA");
            String serie = root.path("serie").asText("");
            String correlativo = root.path("correlativo").asText("");
            String serieCorrelativa = root.path("serieCorrelativa").asText(serie + "-" + correlativo);
            String fechaStr = root.path("fecha").asText("");
            BigDecimal montoTotal = root.path("total").isNumber() ? root.path("total").decimalValue() : BigDecimal.ZERO;

            QrProveedorDTO proveedorDTO = validarProveedor(ruc, razonSocial);
            QrComprobanteDTO comprobanteDTO = QrComprobanteDTO.builder()
                    .tipoComprobante(tipoComprobante)
                    .serie(serie)
                    .correlativo(correlativo)
                    .serieCorrelativa(serieCorrelativa)
                    .fechaCompra(parsearFecha(fechaStr))
                    .montoTotal(montoTotal)
                    .build();

            List<QrItemDTO> items = new ArrayList<>();
            JsonNode itemsNode = root.path("items");
            if (itemsNode.isArray()) {
                for (JsonNode itemNode : itemsNode) {
                    String codBarras = itemNode.path("codigoBarras").asText("");
                    String desc = itemNode.path("descripcion").asText("");
                    int cantidad = itemNode.path("cantidad").asInt(1);
                    BigDecimal precio = itemNode.path("precioCosto").isNumber()
                            ? itemNode.path("precioCosto").decimalValue()
                            : BigDecimal.ZERO;

                    Optional<Productos> optProd = productoRepository.findByCodigoBarras(codBarras);
                    if (optProd.isPresent()) {
                        Productos prod = optProd.get();
                        items.add(QrItemDTO.builder()
                                .idProducto(prod.getIdProducto())
                                .codigoBarras(prod.getCodigoBarras())
                                .descripcion(prod.getNombreDescripcion())
                                .cantidad(cantidad)
                                .precioCostoUnitario(precio)
                                .esNuevoProducto(false)
                                .requiereLote(Boolean.TRUE.equals(prod.getManejaLote()))
                                .numeroLote(null)
                                .build());
                    } else {
                        items.add(QrItemDTO.builder()
                                .idProducto(null)
                                .codigoBarras(codBarras)
                                .descripcion(desc)
                                .cantidad(cantidad)
                                .precioCostoUnitario(precio)
                                .esNuevoProducto(true)
                                .requiereLote(false)
                                .numeroLote(null)
                                .build());
                    }
                }
            }

            return QrScanResponse.builder()
                    .proveedor(proveedorDTO)
                    .comprobante(comprobanteDTO)
                    .items(items)
                    .build();

        } catch (Exception e) {
            log.error("Error al procesar JSON QR: {}", e.getMessage());
            throw new IllegalArgumentException("No se pudo parsear el formato JSON del código QR: " + e.getMessage());
        }
    }

    /**
     * Confirmación y Registro Transaccional de la compra con creación automática
     * de proveedor y productos nuevos y actualización de Kardex y stock.
     */
    @Transactional
    public CompraResponse registrarCompraQr(QrRegistroCompraRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("El request de confirmación de compra no puede ser nulo");
        }
        if (request.getItems() == null || request.getItems().isEmpty()) {
            throw new IllegalArgumentException("La compra debe tener al menos un producto");
        }

        // 1. Obtener estados y tipos por defecto
        EstadosSistema estadoEntidadActivo = obtenerEstadoEntidadActivo();
        EstadosSistema estadoProductoActivo = obtenerEstadoProductoActivo();
        TiposEntidad tipoProveedor = obtenerTipoProveedor();

        // 2. Procesar o Crear Proveedor si es nuevo
        Integer idProveedor = resolverProveedor(request.getProveedor(), estadoEntidadActivo, tipoProveedor);

        // 3. Procesar o Crear Productos si son nuevos
        List<DetalleCompraRequest> listaDetalles = new ArrayList<>();

        for (QrItemDTO item : request.getItems()) {
            Integer idProducto = item.getIdProducto();

            if (Boolean.TRUE.equals(item.getEsNuevoProducto()) || idProducto == null) {
                // Verificar si ya fue creado con ese código de barras
                Optional<Productos> prodExistente = productoRepository.findByCodigoBarras(item.getCodigoBarras());
                if (prodExistente.isPresent()) {
                    idProducto = prodExistente.get().getIdProducto();
                } else {
                    Productos nuevoProducto = new Productos();
                    nuevoProducto.setCodigoBarras(item.getCodigoBarras());

                    String desc = item.getDescripcion() != null && !item.getDescripcion().trim().isEmpty()
                            ? item.getDescripcion().trim()
                            : "PRODUCTO QR " + item.getCodigoBarras();
                    if (desc.length() > 150) {
                        desc = desc.substring(0, 150);
                    }
                    nuevoProducto.setNombreDescripcion(desc);

                    nuevoProducto.setPrecioVenta(BigDecimal.ZERO);
                    nuevoProducto.setStock(0);
                    nuevoProducto.setStockMinimo(0);

                    // Si el usuario le ingresó un número de lote en la confirmación, se marca manejaLote = true
                    boolean tieneLoteIngresado = item.getNumeroLote() != null && !item.getNumeroLote().trim().isEmpty();
                    nuevoProducto.setManejaLote(tieneLoteIngresado);

                    nuevoProducto.setCodigoUnico(generarCodigoUnico());
                    nuevoProducto.setIdEstado(estadoProductoActivo);

                    nuevoProducto = productoRepository.save(nuevoProducto);
                    idProducto = nuevoProducto.getIdProducto();
                    log.info("Creado nuevo producto automáticamente con ID: {}, Código Barras: {}", idProducto, nuevoProducto.getCodigoBarras());
                }
            }

            DetalleCompraRequest detReq = new DetalleCompraRequest();
            detReq.setIdProducto(idProducto);
            detReq.setCantidad(item.getCantidad() != null && item.getCantidad() > 0 ? item.getCantidad() : 1);
            detReq.setPrecioCostoUnitario(item.getPrecioCostoUnitario() != null ? item.getPrecioCostoUnitario() : BigDecimal.ZERO);
            detReq.setNumeroLote(item.getNumeroLote());

            listaDetalles.add(detReq);
        }

        // 4. Delegar guardado final transaccional a CompraService
        CompraRequest compraRequest = new CompraRequest();
        compraRequest.setIdProveedor(idProveedor);
        compraRequest.setTipoComprobante(request.getTipoComprobante() != null ? request.getTipoComprobante() : "FACTURA");
        compraRequest.setSerieCorrelativa(request.getSerieCorrelativa());
        compraRequest.setFechaCompra(request.getFechaCompra() != null ? request.getFechaCompra() : LocalDateTime.now());
        compraRequest.setMontoTotal(request.getMontoTotal());
        compraRequest.setIdUsuario(request.getIdUsuario() != null ? request.getIdUsuario() : 1);
        compraRequest.setIdOrden(request.getIdOrden());
        compraRequest.setListaDetalleCompra(listaDetalles);

        return compraService.crearCompra(compraRequest);
    }

    private Integer resolverProveedor(QrProveedorDTO provDTO, EstadosSistema estadoActivo, TiposEntidad tipoProveedor) {
        if (provDTO == null) {
            throw new IllegalArgumentException("Los datos del proveedor son obligatorios");
        }

        if (!Boolean.TRUE.equals(provDTO.getEsNuevoProveedor()) && provDTO.getIdProveedor() != null) {
            return provDTO.getIdProveedor();
        }

        // Si es nuevo o idProveedor es null, verificar si ya existe por RUC
        String ruc = provDTO.getRuc() != null ? provDTO.getRuc().trim() : "";
        if (!ruc.isEmpty()) {
            Optional<Entidades> existente = entidadRepository.findByNumeroDocumento(ruc);
            if (existente.isPresent()) {
                return existente.get().getIdEntidad();
            }
        }

        // Crear nueva entidad Proveedor
        Entidades nuevoProveedor = new Entidades();
        nuevoProveedor.setTipoDocumento("RUC");
        nuevoProveedor.setNumeroDocumento(ruc);

        String razonSocial = provDTO.getRazonSocial() != null && !provDTO.getRazonSocial().trim().isEmpty()
                ? provDTO.getRazonSocial().trim()
                : "PROVEEDOR RUC " + ruc;
        if (razonSocial.length() > 150) {
            razonSocial = razonSocial.substring(0, 150);
        }
        nuevoProveedor.setNombreRazonSocial(razonSocial);
        nuevoProveedor.setDireccion(provDTO.getDireccion());
        nuevoProveedor.setIdTipoEntidad(tipoProveedor);
        nuevoProveedor.setIdEstado(estadoActivo);

        nuevoProveedor = entidadRepository.save(nuevoProveedor);
        log.info("Creado nuevo proveedor con ID: {}, RUC: {}", nuevoProveedor.getIdEntidad(), ruc);
        return nuevoProveedor.getIdEntidad();
    }

    private String generarCodigoUnico() {
        String codigo;
        int intentos = 0;
        do {
            String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 7).toUpperCase();
            codigo = "P" + suffix; // Longitud: 8 caracteres (máx. 10)
            intentos++;
            if (intentos > 10) {
                codigo = "P" + System.currentTimeMillis() % 10000000;
                break;
            }
        } while (productoRepository.existsByCodigoUnico(codigo));
        return codigo;
    }

    private EstadosSistema obtenerEstadoEntidadActivo() {
        return estadoRepository.findById(12)
                .orElseGet(() -> estadoRepository.findByTipoCodigo("ENTIDAD").stream()
                        .filter(e -> "ACTIVO".equalsIgnoreCase(e.getNombre()))
                        .findFirst()
                        .orElseGet(() -> estadoRepository.findAll().stream().findFirst().orElseThrow(
                                () -> new RecursoNoEncontradoException("No se encontró estado para Entidad")
                        )));
    }

    private EstadosSistema obtenerEstadoProductoActivo() {
        return estadoRepository.findById(19)
                .orElseGet(() -> estadoRepository.findByTipoCodigo("PRODUCTO").stream()
                        .filter(e -> "ACTIVO".equalsIgnoreCase(e.getNombre()))
                        .findFirst()
                        .orElseGet(() -> estadoRepository.findAll().stream().findFirst().orElseThrow(
                                () -> new RecursoNoEncontradoException("No se encontró estado para Producto")
                        )));
    }

    private TiposEntidad obtenerTipoProveedor() {
        return tipoEntidadRepository.findById(2)
                .orElseGet(() -> tipoEntidadRepository.findAll().stream()
                        .filter(t -> "PROVEEDOR".equalsIgnoreCase(t.getNombre()))
                        .findFirst()
                        .orElse(null));
    }

    private LocalDateTime parsearFecha(String fechaStr) {
        if (fechaStr == null || fechaStr.trim().isEmpty()) {
            return LocalDateTime.now();
        }
        try {
            if (fechaStr.length() == 10) {
                return LocalDate.parse(fechaStr, DateTimeFormatter.ISO_LOCAL_DATE).atStartOfDay();
            }
            return LocalDateTime.parse(fechaStr, DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        } catch (Exception e) {
            log.warn("No se pudo parsear la fecha '{}', usando fecha actual", fechaStr);
            return LocalDateTime.now();
        }
    }

    private BigDecimal parsearMonto(String montoStr) {
        if (montoStr == null || montoStr.trim().isEmpty()) {
            return BigDecimal.ZERO;
        }
        try {
            return new BigDecimal(montoStr.trim().replace(",", "."));
        } catch (Exception e) {
            log.warn("No se pudo parsear el monto '{}', usando 0.00", montoStr);
            return BigDecimal.ZERO;
        }
    }
}
