package com.soldaMaster.solda.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.soldaMaster.solda.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

@Configuration
@RequiredArgsConstructor
public class ApplicationConfig {
    private final UsuarioRepository usuarioRepository;

    @Bean
    @Transactional
    public UserDetailsService userDetailsService() {
        return username -> {
            com.soldaMaster.solda.entity.Usuarios usuario = usuarioRepository.findByUsuarioConRol(username)
                    .orElseThrow(() -> new UsernameNotFoundException("Usuario no encontrado en la base de datos"));
            
            return User.builder()
                    .username(usuario.getUsuario())
                    .password(usuario.getPassword())
                    .roles(usuario.getIdRol().getNombre()) 
                    .build();
        };
    }

    @Bean
    public org.springframework.security.authentication.AuthenticationManager authenticationManager(
            org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }
    
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public ObjectMapper objectMapper() {
        return new ObjectMapper();
    }
}
