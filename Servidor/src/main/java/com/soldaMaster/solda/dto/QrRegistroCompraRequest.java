package com.soldaMaster.solda.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class QrRegistroCompraRequest {
    private QrProveedorDTO proveedor;
    private String tipoComprobante;
    private String serieCorrelativa;
    private LocalDateTime fechaCompra;
    private BigDecimal montoTotal;
    private Integer idUsuario;
    private Integer idOrden;
    @NotNull(message = "La lista de items no puede ser nula")
    private List<QrItemDTO> items;
}
