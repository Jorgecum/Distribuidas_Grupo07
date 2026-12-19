package com.soldaMaster.solda.dto;

import java.util.List;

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
public class QrScanResponse {
    private QrProveedorDTO proveedor;
    private QrComprobanteDTO comprobante;
    private List<QrItemDTO> items;
}
