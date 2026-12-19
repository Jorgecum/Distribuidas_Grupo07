package com.soldaMaster.solda.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.soldaMaster.solda.dto.RolResponse;
import com.soldaMaster.solda.dto.UsuarioRequest;
import com.soldaMaster.solda.dto.UsuarioResponse;
import com.soldaMaster.solda.service.UsuarioService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/usuarios")
@RequiredArgsConstructor
public class UsuarioController {
    private final UsuarioService service;
    @GetMapping("/roles")    
    public List<RolResponse> mostrarRoles(){
        return service.mostrarRoles();
    }

    @GetMapping
    public List<UsuarioResponse>listarUsuarios() {
        return service.mostrarUsuarios();
    }

    @GetMapping("/{id}")
    public UsuarioResponse obtenerUsuario(@PathVariable Integer id) {
        return service.obtenerUsuario(id);
    }

    @PostMapping
    public UsuarioResponse crearUsuario(@RequestBody UsuarioRequest request) {
        return service.crearUsuario(request);
    }

    @PutMapping("/{id}")
    public UsuarioResponse actualizarUsuario(
            @PathVariable Integer id, 
            @RequestBody UsuarioRequest request) {
        return service.actualizarUsuario(id, request);
    }

    @PatchMapping("/{id}/estado")
    public void cambiarEstado(@PathVariable Integer id) {
        service.cambiarEstadoUsuario(id);
    }
}
