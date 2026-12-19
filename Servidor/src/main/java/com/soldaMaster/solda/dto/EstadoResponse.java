package com.soldaMaster.solda.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class EstadoResponse {
    private Integer idEstado;
    private String tipoCodigo;
    private String nombre;
}