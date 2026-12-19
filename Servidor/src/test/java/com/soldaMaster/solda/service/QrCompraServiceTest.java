package com.soldaMaster.solda.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.soldaMaster.solda.dto.CompraRequest;
import com.soldaMaster.solda.dto.CompraResponse;
import com.soldaMaster.solda.dto.QrItemDTO;
import com.soldaMaster.solda.dto.QrProveedorDTO;
import com.soldaMaster.solda.dto.QrRegistroCompraRequest;
import com.soldaMaster.solda.dto.QrScanRequest;
import com.soldaMaster.solda.dto.QrScanResponse;
import com.soldaMaster.solda.entity.Entidades;
import com.soldaMaster.solda.entity.EstadosSistema;
import com.soldaMaster.solda.entity.Productos;
import com.soldaMaster.solda.entity.TiposEntidad;
import com.soldaMaster.solda.repository.EntidadRepository;
import com.soldaMaster.solda.repository.EstadoRepository;
import com.soldaMaster.solda.repository.ProductoRepository;
import com.soldaMaster.solda.repository.TipoEntidadRepository;

@ExtendWith(MockitoExtension.class)
class QrCompraServiceTest {

    @Mock
    private EntidadRepository entidadRepository;

    @Mock
    private ProductoRepository productoRepository;

    @Mock
    private EstadoRepository estadoRepository;

    @Mock
    private TipoEntidadRepository tipoEntidadRepository;

    @Mock
    private CompraService compraService;

    private QrCompraService qrCompraService;

    @BeforeEach
    void setUp() {
        qrCompraService = new QrCompraService(
                entidadRepository,
                productoRepository,
                estadoRepository,
                tipoEntidadRepository,
                compraService,
                new ObjectMapper()
        );
    }

    @Test
    void testEscanearQr_ConProveedorYProductosExistentesYNuevos() {
        // Proveedor existente
        Entidades proveedorMock = new Entidades();
        proveedorMock.setIdEntidad(10);
        proveedorMock.setNumeroDocumento("20601234567");
        proveedorMock.setNombreRazonSocial("PROVEEDOR SAC");
        when(entidadRepository.findByNumeroDocumento("20601234567")).thenReturn(Optional.of(proveedorMock));

        // Producto 1 existe y maneja lote
        Productos prod1 = new Productos();
        prod1.setIdProducto(1);
        prod1.setCodigoBarras("7751111111111");
        prod1.setNombreDescripcion("Disco de corte");
        prod1.setManejaLote(true);
        when(productoRepository.findByCodigoBarras("7751111111111")).thenReturn(Optional.of(prod1));

        // Producto 2 no existe
        when(productoRepository.findByCodigoBarras("7752222222222")).thenReturn(Optional.empty());

        // Cadena con separador ^ para campos de items
        String qrData = "20601234567|PROVEEDOR SAC|FACTURA|F001|0001234|2026-11-13|500.00|7751111111111^Disco de corte^5^10.00;7752222222222^Electrodo E6013^2^45.00";

        QrScanRequest request = new QrScanRequest();
        request.setQrData(qrData);

        QrScanResponse response = qrCompraService.escanearQr(request);

        assertNotNull(response);
        // Proveedor
        assertFalse(response.getProveedor().getEsNuevoProveedor());
        assertEquals(10, response.getProveedor().getIdProveedor());
        assertEquals("20601234567", response.getProveedor().getRuc());

        // Comprobante
        assertEquals("F001-0001234", response.getComprobante().getSerieCorrelativa());
        assertEquals(new BigDecimal("500.00"), response.getComprobante().getMontoTotal());

        // Items
        assertEquals(2, response.getItems().size());

        // Item 1
        QrItemDTO item1 = response.getItems().get(0);
        assertFalse(item1.getEsNuevoProducto());
        assertTrue(item1.getRequiereLote());
        assertEquals(1, item1.getIdProducto());

        // Item 2
        QrItemDTO item2 = response.getItems().get(1);
        assertTrue(item2.getEsNuevoProducto());
        assertFalse(item2.getRequiereLote());
        assertNull(item2.getIdProducto());
    }

    @Test
    void testRegistrarCompraQr_CreaProveedorYProductoNuevoYGuardaCompra() {
        EstadosSistema estadoEntidad = new EstadosSistema();
        estadoEntidad.setIdEstado(12);
        when(estadoRepository.findById(12)).thenReturn(Optional.of(estadoEntidad));

        EstadosSistema estadoProducto = new EstadosSistema();
        estadoProducto.setIdEstado(19);
        when(estadoRepository.findById(19)).thenReturn(Optional.of(estadoProducto));

        TiposEntidad tipoProv = new TiposEntidad();
        tipoProv.setIdTipoEntidad(2);
        when(tipoEntidadRepository.findById(2)).thenReturn(Optional.of(tipoProv));

        // Mock proveedor nuevo a guardar
        when(entidadRepository.findByNumeroDocumento("20999999999")).thenReturn(Optional.empty());
        when(entidadRepository.save(any(Entidades.class))).thenAnswer(invocation -> {
            Entidades e = invocation.getArgument(0);
            e.setIdEntidad(99);
            return e;
        });

        // Mock producto nuevo a guardar
        when(productoRepository.findByCodigoBarras("7759999999999")).thenReturn(Optional.empty());
        when(productoRepository.existsByCodigoUnico(anyString())).thenReturn(false);
        when(productoRepository.save(any(Productos.class))).thenAnswer(invocation -> {
            Productos p = invocation.getArgument(0);
            p.setIdProducto(88);
            return p;
        });

        when(compraService.crearCompra(any(CompraRequest.class))).thenReturn(new CompraResponse());

        QrRegistroCompraRequest request = new QrRegistroCompraRequest();
        request.setProveedor(QrProveedorDTO.builder()
                .ruc("20999999999")
                .razonSocial("NUEVO PROVEEDOR SAC")
                .esNuevoProveedor(true)
                .build());
        request.setTipoComprobante("FACTURA");
        request.setSerieCorrelativa("F001-0005555");
        request.setMontoTotal(new BigDecimal("120.00"));
        request.setIdUsuario(1);

        QrItemDTO item = QrItemDTO.builder()
                .codigoBarras("7759999999999")
                .descripcion("Nuevo Producto Soldadura")
                .cantidad(2)
                .precioCostoUnitario(new BigDecimal("60.00"))
                .esNuevoProducto(true)
                .numeroLote("LT-2026-X")
                .build();
        request.setItems(List.of(item));

        CompraResponse response = qrCompraService.registrarCompraQr(request);

        assertNotNull(response);

        // Verificar que se guardó el proveedor
        verify(entidadRepository, times(1)).save(any(Entidades.class));

        // Verificar que se guardó el producto nuevo con valores por defecto
        ArgumentCaptor<Productos> prodCaptor = ArgumentCaptor.forClass(Productos.class);
        verify(productoRepository, times(1)).save(prodCaptor.capture());
        Productos prodGuardado = prodCaptor.getValue();
        assertEquals("7759999999999", prodGuardado.getCodigoBarras());
        assertEquals(BigDecimal.ZERO, prodGuardado.getPrecioVenta());
        assertEquals(0, prodGuardado.getStock());
        assertTrue(prodGuardado.getCodigoUnico().startsWith("P"));
        assertTrue(prodGuardado.getCodigoUnico().length() <= 10);
        assertTrue(prodGuardado.getManejaLote()); // Ya que el usuario le asignó LT-2026-X

        // Verificar que delegó a CompraService
        ArgumentCaptor<CompraRequest> compraCaptor = ArgumentCaptor.forClass(CompraRequest.class);
        verify(compraService, times(1)).crearCompra(compraCaptor.capture());
        CompraRequest cr = compraCaptor.getValue();
        assertEquals(99, cr.getIdProveedor());
        assertEquals("F001-0005555", cr.getSerieCorrelativa());
        assertEquals(1, cr.getListaDetalleCompra().size());
        assertEquals(88, cr.getListaDetalleCompra().get(0).getIdProducto());
        assertEquals("LT-2026-X", cr.getListaDetalleCompra().get(0).getNumeroLote());
    }
}
