package com.soldaMaster.solda.service;
import java.util.ArrayList;
import java.util.List;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import com.soldaMaster.solda.dto.EntidadResponse;
import com.soldaMaster.solda.dto.LoginResponse;
import com.soldaMaster.solda.dto.RolResponse;
import com.soldaMaster.solda.dto.UsuarioCredenciales;
import com.soldaMaster.solda.dto.UsuarioRequest;
import com.soldaMaster.solda.dto.UsuarioResponse;
import com.soldaMaster.solda.entity.Roles;
import com.soldaMaster.solda.entity.Usuarios;
import com.soldaMaster.solda.exception.RecursoNoEncontradoException;
import com.soldaMaster.solda.mapper.RolMapper;
import com.soldaMaster.solda.mapper.UsuarioMapper;
import com.soldaMaster.solda.repository.EstadoRepository;
import com.soldaMaster.solda.repository.RolRepository;
import com.soldaMaster.solda.repository.UsuarioRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class UsuarioService {
    private final UsuarioRepository repository;
    private final EntidadService entidadService;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final RolRepository rolRepository;
    private final RolMapper rolMapper;
    private final UsuarioMapper mapper;
    private final EstadoRepository estadoRepository;


    public LoginResponse logear(UsuarioCredenciales credenciales){

        Usuarios encontrado = repository.findByUsuario(credenciales.getUsuario())
            .orElseThrow(()-> new RecursoNoEncontradoException("Usuario o contraseña incorrecta"));

        Boolean coincide = passwordEncoder.matches(credenciales.getPassword(),encontrado.getPassword());

        if(!coincide){
            throw new RuntimeException("Usuario o contraseña incorrectos");
        }
        
        EntidadResponse entidadInfo = entidadService.obtenerPorId(encontrado.getIdEntidad().getIdEntidad());

        String nombreRol = encontrado.getIdRol().getNombre();

        return new LoginResponse(encontrado.getIdUsuario(),entidadInfo, nombreRol);
        
    }

    public List<RolResponse> mostrarRoles(){
        List<Roles> roles = rolRepository.findAll();

        List<RolResponse> listaRoles = new ArrayList<>();

        for(Roles rol : roles){
            RolResponse agregar = rolMapper.toResponse(rol);
            listaRoles.add(agregar);
        }

        return listaRoles;
    }

    public UsuarioResponse obtenerUsuario(Integer id){
        Usuarios encontrado = repository.findById(id)
            .orElseThrow(()->new RecursoNoEncontradoException(id + " usuario no encontrado"));
    
        return mapper.toResponse(encontrado);
    }

    public UsuarioResponse actualizarUsuario(Integer id, UsuarioRequest request){
        Usuarios encontrado = repository.findById(id)
            .orElseThrow(()->new RecursoNoEncontradoException(id + " usuario no encontrado"));

        if(request.getPassword() == null || request.getPassword().isEmpty()){
            request.setPassword(encontrado.getPassword());
        }else{
            request.setPassword(passwordEncoder.encode(request.getPassword()));
        }

        mapper.actualizarUsuario(encontrado, request);

        encontrado = repository.save(encontrado);

        return mapper.toResponse(encontrado);
    }

    public List<UsuarioResponse> mostrarUsuarios(){
        return mapper.toEntityList(repository.findAll());
    }

    public UsuarioResponse crearUsuario(UsuarioRequest request){
        if(request.getPassword() != null && !request.getPassword().isEmpty()){
            request.setPassword(passwordEncoder.encode(request.getPassword()));
        } else {
            throw new IllegalArgumentException("La contraseña es obligatoria para crear un usuario");
        }

        Usuarios nuevoUsuario = mapper.toEntity(request);
        
        Usuarios usuarioGuardado = repository.save(nuevoUsuario);
        
        return mapper.toResponse(usuarioGuardado);
    }

    public void cambiarEstadoUsuario(Integer idUsuario){
        Usuarios encontrado = repository.findById(idUsuario)
            .orElseThrow(()-> new RecursoNoEncontradoException( idUsuario + " Usuario no encontrado"));

        Integer estadoActual = encontrado.getIdEstado().getIdEstado();

        if(estadoActual == 15){
            encontrado.setIdEstado(estadoRepository.getReferenceById(16));
        }else{
            encontrado.setIdEstado(estadoRepository.getReferenceById(15));
        }

        encontrado = repository.save(encontrado);

    }
}
