package com.soldaMaster.solda.dto;


import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class UsuarioResponse {
    private Integer idUsuario;
    private String usuario;
    private EntidadResponse idEntidad;
    private EstadoResponse idEstado;
    private RolResponse idRol;    

}
