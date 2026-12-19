package com.soldamaster.app.session;

/** Secciones de primer nivel visibles en la barra lateral. */
public enum NavSection {
    INICIO("Inicio", "Resumen operativo"),
    VENTAS("Ventas", "POS, comprobantes y créditos"),
    INVENTARIO("Inventario", "Productos, lotes y kardex"),
    COMPRAS("Compras", "Órdenes y abastecimiento"),
    ENTIDADES("Entidades", "Clientes y proveedores"),
    REPORTES("Reportes", "Análisis de ventas y compras");

    private final String label;
    private final String subtitle;

    NavSection(String label, String subtitle) {
        this.label = label;
        this.subtitle = subtitle;
    }

    public String label() {
        return label;
    }

    public String subtitle() {
        return subtitle;
    }
}
