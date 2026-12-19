# SoldaMaster Frontend — React Native + Expo

Aplicación móvil **ERP/POS para una ferretería** ("Solda Master"), construida con **React Native + Expo + TypeScript**. Es el frontend de una API REST Spring Boot separada; aquí se consume la API y se presenta la operación diaria del negocio.

> Repositorio: `https://github.com/Manuelito18/SoldaMaster-Frond-React`  
> El backend **no está incluido** en este repositorio. Debes tenerlo corriendo por separado.

---

## ¿Qué incluye?

- **Autenticación real con JWT:** login contra `POST /auth/login`, token persistido y enviado como `Authorization: Bearer <token>`.
- **Inicio / Dashboard:** KPIs del negocio, alertas de stock y actividad reciente.
- **Ventas / POS:** carrito, precios de venta/mayorista/distribuidor, descuentos, IGV 18 %, ventas al contado y al crédito, comprobantes `F001-...` / `B001-...`.
- **Créditos y pagos:** cuotas por cobrar, historial de pagos y registro de abonos.
- **Inventario:** productos con saldo inicial, stock mínimo, lotes, certificados y Kardex.
- **Compras:** órdenes a proveedores, pendientes, rechazo, conversión de orden a compra e historial.
- **Entidades:** clientes, proveedores y empleados con paginación y filtros.
- **Reportes:** ventas y compras por rango de fechas, cliente/proveedor y tipo de comprobante.
- **Roles de interfaz:** `ADMIN`, `VENDEDOR`, `CONTADOR`, `ALMACENERO`; el backend no usa el rol como autorización por endpoint.

---

## Stack

| Área | Tecnología |
|---|---|
| Framework | React Native + Expo SDK 58 |
| Lenguaje | TypeScript estricto |
| Navegación | Expo Router (Stacks + Native Tabs) |
| Autenticación | JWT + Zustand + AsyncStorage |
| API / caché | Axios + TanStack React Query |
| Estado global | Zustand (`auth`, carrito POS) |
| Formularios | React Hook Form + Zod |
| Estilos | NativeWind / Tailwind CSS |
| Iconos | lucide-react-native |
| Dinero | `decimal.js` |
| Fechas | `date-fns` |
| Gestor de paquetes | **pnpm** |

---

## Requisitos

- **Node.js 20 LTS o superior**
- **pnpm** (`corepack enable` o `npm i -g pnpm`)
- **Expo Go** en el teléfono, o emulador Android / simulador iOS
- **Backend Solda Master** corriendo y accesible por red
- Mismo Wi-Fi entre el teléfono y la PC para usar la IP LAN

---

## Configuración del backend

La app necesita la URL base de la API en `.env`:

```bash
cp .env.example .env
```

Edita `.env`:

```env
EXPO_PUBLIC_API_URL=http://192.168.18.47:8080
```

Referencias según el dispositivo:

- **Teléfono físico:** `http://<IP-LAN-DE-TU-PC>:8080`
- **Emulador Android:** `http://10.0.2.2:8080`
- **Simulador iOS / web en la misma PC:** `http://localhost:8080`

> La API nueva usa **JWT**. `POST /auth/login` devuelve `token`; el resto de endpoints responden `403` sin token o con token expirado. La app maneja ese flujo automáticamente.

---

## Instalación y ejecución

### 1. Clonar

```bash
git clone https://github.com/Manuelito18/SoldaMaster-Frond-React.git
cd SoldaMaster-Frond-React
```

### 2. Instalar dependencias

```bash
pnpm install
```

> Usa siempre **pnpm**. No mezcles con npm/yarn para evitar duplicados de React y problemas de Metro.

### 3. Configurar `.env`

```bash
cp .env.example .env
```

Ajusta `EXPO_PUBLIC_API_URL` como se explicó arriba.

### 4. Iniciar Expo

```bash
pnpm start
```

Opciones:

```bash
pnpm android      # emulador/dispositivo Android
pnpm ios          # simulador iOS
pnpm web          # versión web
```

Para abrir desde otro dispositivo de la red local:

```bash
npx expo start --lan --web --port 8081
```

- **Expo Go:** abre la app y usa “Enter URL manually” con `exp://<IP-LAN>:8081`.
- **Navegador del otro dispositivo:** `http://<IP-LAN>:8081`.

Si no conecta desde otro dispositivo, revisa que el firewall permita los puertos **8080** (backend) y **8081** (Metro/Expo).

### 5. Iniciar sesión

Credenciales de prueba de la base de desarrollo:

```text
Usuario: admin
Contraseña: admin123
```

---

## Scripts disponibles

| Comando | Descripción |
|---|---|
| `pnpm start` | Inicia Metro/Expo |
| `pnpm android` | Abre en emulador o dispositivo Android |
| `pnpm ios` | Abre en simulador iOS |
| `pnpm web` | Inicia la versión web |
| `pnpm typecheck` | Verifica tipos con TypeScript |

Comprobaciones adicionales:

```bash
npx expo-doctor
npx expo export --platform web
```

---

## Estructura del proyecto

```text
SoldaMaster-Frond-React/
├── app/                          # Rutas Expo Router
│   ├── _layout.tsx               # Stack raíz + ErrorBoundary + QueryProvider
│   ├── (auth)/
│   │   └── login.tsx             # Login JWT
│   └── (tabs)/
│       ├── index.tsx             # Dashboard / inicio
│       ├── ventas/               # Listado, POS, créditos y pagos
│       ├── inventario/           # Productos, stock, lotes, certificados y Kardex
│       ├── compras/              # Órdenes, pendientes y compras
│       └── mas/                  # Entidades, reportes y cerrar sesión
│
├── src/
│   ├── api/
│   │   ├── client.ts             # Axios + JWT + manejo de 401/403
│   │   └── services/             # Servicios tipados por dominio
│   ├── components/               # UI compartida y formularios
│   ├── constants/                # Roles y estados del sistema
│   ├── hooks/                    # React Query + query keys
│   ├── providers/                # QueryClientProvider
│   ├── screens/                  # Pantalla compleja del POS
│   ├── store/                    # Zustand: sesión y carrito
│   ├── theme/                    # Tokens visuales
│   ├── types/                    # Contratos de la API
│   └── utils/                    # Formato de dinero/fechas y utilidades
│
├── index.js                      # Entry point
├── app.json                      # Configuración Expo
├── tailwind.config.js            # NativeWind
├── BACKEND_API_GUIDE.md          # Contratos y notas del backend
├── MEMORIA.md                    # Registro de decisiones del proyecto
└── README.md
```

---

## Notas de integración

- Las rutas de detalle se cargan con `GET /venta/{id}`, `GET /compra/{id}` y `GET /orden-compra/{id}`; los listados pueden devolver las listas internas en `null`.
- Los estados de orden/venta/cuota dependen de la base del backend. La app usa los IDs que el backend fuerza para los flujos de venta, compra y pago.
- Los productos requieren categoría y unidad de medida por nombre; la app selecciona las primeras del catálogo si el usuario no las cambia.
- El backend nuevo también expone endpoints QR y CRUD de usuarios; **esta versión del frontend no incluye esas pantallas**.
- El backend no incluye un manejador global de errores: algunos errores de negocio pueden llegar como `500` o `403` sin cuerpo útil. La app muestra mensajes genéricos y revalida el token antes de cerrar sesión.

---

## Estado del proyecto

Verificado contra el backend nuevo con JWT:

- Login y sesión persistida.
- Dashboard, ventas, POS, créditos, pagos, inventario, compras, entidades y reportes.
- Venta al contado y venta a crédito.
- Registro de pagos y cancelación de cuotas.
- Alta de producto con saldo inicial.
- Orden pendiente → rechazo / compra → aprobación.
- `pnpm typecheck` y exportación web.

> Proyecto académico. Las credenciales y datos de prueba son de un entorno de desarrollo local.
