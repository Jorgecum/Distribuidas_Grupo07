package com.soldaMaster.solda.dto;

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
public class QrProveedorDTO {
    private Integer idProveedor;
    private String ruc;
    private String razonSocial;
    private String direccion;
    private Boolean esNuevoProveedor;
}
