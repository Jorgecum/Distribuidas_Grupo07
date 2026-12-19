package com.soldaMaster.solda.dto;

import java.math.BigDecimal;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QrItemDTO {
    private Integer idProducto;
    private String codigoBarras;
    private String descripcion;
    private Integer cantidad;
    private BigDecimal precioCostoUnitario;
    private Boolean esNuevoProducto;
    private Boolean requiereLote;
    private String numeroLote;
}
