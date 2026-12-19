package com.soldaMaster.solda.repository;


import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.soldaMaster.solda.entity.Usuarios;

public interface UsuarioRepository extends JpaRepository<Usuarios, Integer> {
    
    Optional<Usuarios> findByUsuario(String usuario);
    
    @Query("SELECT u FROM Usuarios u JOIN FETCH u.idRol WHERE u.usuario = :usuario")
    Optional<Usuarios> findByUsuarioConRol(@Param("usuario") String usuario);
}   
