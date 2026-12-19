package com.soldamaster.app;

import com.soldamaster.app.model.Entidades.LoginResponse;
import com.soldamaster.app.session.Session;

/** Verificación rápida de reglas de acceso por rol en el POS. */
public final class PosSmokeTest {
    public static void main(String[] args) {
        assert Session.from(new LoginResponse(1, null, "ADMINISTRADOR", "tok")).isPosAllowed();
        assert Session.from(new LoginResponse(2, null, "admin", "tok")).isPosAllowed();
        assert Session.from(new LoginResponse(3, null, "VENDEDOR", "tok")).isPosAllowed();
        assert !Session.from(new LoginResponse(4, null, "CONTADOR", "tok")).isPosAllowed();
        assert !Session.from(new LoginResponse(5, null, "ALMACENERO", "tok")).isPosAllowed();
        assert !Session.from(new LoginResponse(6, null, null, "tok")).isPosAllowed();
        System.out.println("PosSmokeTest OK");
    }
}
