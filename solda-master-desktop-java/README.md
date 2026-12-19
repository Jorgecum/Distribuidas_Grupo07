# Solda Master · Cliente de escritorio (JavaFX)

Cliente de escritorio del ERP/POS **Solda Master**. Está construido con
**Java 21 + JavaFX + Maven**, consume la API REST del backend Spring Boot
(`backend/Solda_Maste`) y replica los flujos de la app móvil
(`clientes/appMovil/app_react`).

Repositorio: <https://github.com/Manuelito18/solda-master-desktop-java>

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="Dashboard de Solda Master" width="72%">
</p>

## Vista general del frontend

La interfaz está pensada como un panel de administración de escritorio:

- **Barra lateral** con accesos a Inicio, Ventas, Inventario, Compras,
  Entidades y Reportes. Los accesos se filtran según el rol de la sesión.
- **Encabezado** con el módulo actual, la URL del backend, la fecha y un botón
  para refrescar catálogos y datos.
- **Tema claro** con tarjetas, tablas, badges de estado, formularios modales,
  avisos flotantes y estados de carga/error/vacío.
- **Diseño responsive** para resoluciones de escritorio (mínimo 1080×680).
- **Operación asíncrona**: las llamadas HTTP no bloquean el hilo de JavaFX.

<p align="center">
  <img src="docs/screenshots/login.png" alt="Login" width="46%">
  <img src="docs/screenshots/pos.png" alt="Punto de venta" width="46%">
</p>

## Requisitos

- **JDK 21 o superior** (probado con JDK 27).
- **Maven 3.9+**.
- Backend de Solda Master en ejecución, por defecto en `http://localhost:8080`.
- PostgreSQL con la base `smaster_bd` preparada (la API usa `ddl-auto=validate`).

## Ejecutar

```bash
cd clientes/appJava
mvn compile javafx:run
# o simplemente
./run.sh
```

La URL del servidor se puede cambiar desde la pantalla de acceso y queda
guardada en `~/.solda-master/config.properties`.

Usuario de ejemplo del backend:

```text
usuario: admin
contraseña: admin123
```

## Autenticación

La API actual usa **Spring Security + JWT**:

- `POST /auth/login` devuelve `{ idUsuario, entidad, nombreRol, token }`.
- El token expira a las 10 horas.
- Todas las demás peticiones envían `Authorization: Bearer <token>`.
- El cliente no persiste el token: al cerrar la aplicación hay que iniciar
  sesión de nuevo.
- Si el token deja de ser válido, la aplicación avisa y vuelve al login.

## Módulos

| Módulo | Funcionalidad |
|---|---|
| **Inicio** | KPIs de `/dashboard/resumen`, alertas de stock y actividad reciente. |
| **Ventas** | POS con búsqueda de productos, precios venta/mayorista/distribuidor, descuentos, IGV 18 %, contado/crédito, cuotas mensuales y comprobante generado. Historial de ventas y detalle con cuotas. |
| **Créditos** | Ventas con cuotas, pendiente por cobrar y registro de pagos. |
| **Pagos** | Cuotas por cobrar e historial de pagos. |
| **Inventario** | Productos paginados, stock crítico, alta con saldo inicial/lote/certificado, edición, lotes y kardex global/por producto. |
| **Compras** | Órdenes de compra, pendientes, rechazo, conversión de orden a compra, registro e historial de compras. |
| **Entidades** | Clientes, proveedores y empleados: listado paginado, filtros, alta y edición. |
| **Reportes** | Reportes de ventas y compras por fechas, cliente/proveedor y comprobante, con totales y paginación. |

Los roles `ADMIN`, `VENDEDOR`, `CONTADOR` y `ALMACENERO` controlan únicamente
la visibilidad de los menús, igual que en la app móvil. El backend protege el
acceso con JWT, pero no valida roles por endpoint.

## Estructura

```text
src/main/java/com/soldamaster/app/
├── SoldaMasterApp.java       # Entrada JavaFX
├── LoginView.java            # Login + URL del servidor
├── ShellView.java            # Sidebar, header y navegación
├── AppContext.java           # Servicios y sesión compartidos
├── api/                      # ApiClient + servicios REST
├── model/                    # DTOs que respetan el JSON del backend
├── pages/                    # Pantallas de primer nivel
│   ├── ventas/               # POS, ventas, créditos y pagos
│   ├── inventario/           # Formularios de producto/lote/certificado
│   └── compras/              # Formularios de orden y compra
├── session/                  # Sesión JWT y permisos de UI
├── ui/                       # Tema, iconos, diálogos y componentes
└── util/                     # Formato y ejecución asíncrona
```

## Notas de integración

- No existe `DELETE /entidad`; por eso el directorio solo permite alta y edición.
- El alta de productos se hace con `POST /inventario/producto` (saldo inicial),
  no con `POST /productos`.
- `POST /venta` exige un `idEstadoVenta` válido aunque el servidor lo
  recalcule; se envía `8` como en la app móvil.
- Varios errores de negocio se enmascaran como `403`; el cliente comprueba el
  token contra `/categoria` antes de cerrar la sesión.
- Los listados paginados devuelven el detalle en `null`; los detalles se cargan
  con `/venta/{id}`, `/compra/{id}` y `/orden-compra/{id}`.
- Los IDs de estado se descubren desde `/estado`; la base actual usa
  `ACTIVO` id 2 tanto para entidades/usuarios como para productos,
  `Pendiente` id 3 para órdenes y `Pendiente` id 9/16 para cuotas.

## Compilar y empaquetar

```bash
mvn clean package
```
