package com.soldaMaster.solda.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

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
public class QrComprobanteDTO {
    private String tipoComprobante;
    private String serie;
    private String correlativo;
    private String serieCorrelativa;
    private LocalDateTime fechaCompra;
    private BigDecimal montoTotal;
}
