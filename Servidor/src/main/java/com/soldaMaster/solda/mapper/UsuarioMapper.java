package com.soldaMaster.solda.mapper;

import java.util.List;

import org.mapstruct.InheritConfiguration;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.springframework.beans.factory.annotation.Autowired;

import com.soldaMaster.solda.dto.UsuarioRequest;
import com.soldaMaster.solda.dto.UsuarioResponse;
import com.soldaMaster.solda.entity.Usuarios;
import com.soldaMaster.solda.exception.RecursoNoEncontradoException;
import com.soldaMaster.solda.repository.UsuarioRepository;

@Mapper(componentModel = "spring", uses = {EntidadMapper.class, EstadoMapper.class, RolMapper.class})
public abstract class UsuarioMapper {
    @Autowired
    protected UsuarioRepository repository;
    
    @Mapping(target = "idUsuario", ignore = true)
    @Mapping(target = "comprasList", ignore = true)
    @Mapping(target = "ordenesCompraList", ignore = true)
    @Mapping(target = "ventasList", ignore = true)
    public abstract Usuarios toEntity(UsuarioRequest request );

    public abstract UsuarioResponse toResponse(Usuarios usuarios);

    @InheritConfiguration(name = "toEntity")
    public abstract void actualizarUsuario(@MappingTarget Usuarios actualizar, UsuarioRequest datos);

    public abstract List<UsuarioResponse> toEntityList(List<Usuarios> listaUsuarios);

    public Usuarios map(Integer id){
        return repository.findById(id)
            .orElseThrow(()-> new RecursoNoEncontradoException(id + " Usuario no encotrado"));
    }
}
