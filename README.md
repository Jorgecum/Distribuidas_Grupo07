# SoldaMaster — Sistema Cliente-Servidor (Grupo 07)

ERP/POS **SoldaMaster** compuesto por un backend REST (Spring Boot + PostgreSQL) y tres clientes: escritorio (JavaFX), móvil/web (React Native + Expo) y web SPA (HTML/CSS/JS).

## Estructura del proyecto

> **Importante antes de subir a Git:** descomprime los `.zip` y **no** subas `node_modules/`, `target/`, carpetas `.git/` internas, archivos `.zip` pesados ni el video `.mp4` directamente al repositorio (GitHub rechaza archivos mayores a **100 MB**).

```text
Distribuidas_Grupo07/
├── Servidor/                     # Backend Spring Boot + Docker Compose (PostgreSQL 16 + pgAdmin)
├── solda-master-desktop-java/    # Cliente de escritorio JavaFX
├── SoldaMaster-Frond-React/      # Cliente móvil / web React Native + Expo
├── webapp/                       # Cliente web SPA (HTML / CSS / JS)
└── README.md
```

## Video de exposición

El archivo `exposiciónPAF_Grupo07.mp4` pesa **506 MB**, por lo que **no se puede subir como archivo normal a GitHub** (límite de 100 MB por archivo).

Opciones recomendadas:
- Subirlo a **YouTube** (modo *Oculto*), **Google Drive** o **OneDrive** y pegar el enlace aquí.
- O subirlo como adjunto en **GitHub Releases** (límite de 2 GB por archivo).

> **Enlace al video (GitHub Releases):** https://github.com/Jorgecum/Distribuidas_Grupo07/releases

---

## Requisitos previos

| Componente | Requisitos |
|---|---|
| Base de datos | Docker y Docker Compose (o PostgreSQL 16 local) |
| Servidor | Java **25** y Maven (incluye wrapper `./mvnw` / `mvnw.cmd`) |
| Cliente Java | JDK **21+** y Maven **3.9+** |
| Cliente React Native | Node.js **20+**, **pnpm** (`npm i -g pnpm`) y Expo Go / emulador |
| Cliente Web | Python 3 (o extensión Live Server de VS Code) |

---

## 1. Levantar el Servidor (Backend + PostgreSQL)

### 1.1 Base de datos con Docker

```bash
cd Servidor
docker compose up -d
```

Esto levanta:
- **PostgreSQL 16** en `localhost:5432` (BD: `smaster_bd`, usuario: `postgres`, contraseña: `admin123`), cargando automáticamente `init-scripts/respaldo.sql` en el primer arranque.
- **pgAdmin 4** en `http://localhost:5050` (correo: `cleo@cuquin.com`, contraseña: `admin123`).

### 1.2 Backend Spring Boot

En Linux / macOS:
```bash
cd Servidor
./mvnw spring-boot:run
```

En Windows (PowerShell o CMD):
```powershell
cd Servidor
.\mvnw.cmd spring-boot:run
```

La API quedará disponible en: `http://localhost:8080`

> La API usa `spring.jpa.hibernate.ddl-auto=validate`, así que la base `smaster_bd` debe existir con el esquema de `init-scripts/respaldo.sql` antes de iniciar.

**Credenciales de prueba:**
- **Usuario:** `admin`
- **Contraseña:** `admin123`

---

## 2. Ejecutar los Clientes

> Mantén el servidor corriendo en `http://localhost:8080` antes de iniciar cualquier cliente.

### 2.1 Cliente de escritorio (JavaFX)

```bash
cd solda-master-desktop-java
mvn compile javafx:run
```

En Linux / macOS también puedes usar:
```bash
./run.sh
```

La URL del servidor se puede cambiar desde la pantalla de login (por defecto `http://localhost:8080`).

### 2.2 Cliente móvil / web (React Native + Expo)

1. Configura la URL del backend en `SoldaMaster-Frond-React/.env`:

```env
# Teléfono físico (usa la IP LAN de tu PC, nunca localhost):
EXPO_PUBLIC_API_URL=http://<TU-IP-LAN>:8080

# Emulador Android: http://10.0.2.2:8080
# Web / Simulador iOS en la misma PC: http://localhost:8080
```

2. Instala dependencias y ejecuta:

```bash
cd SoldaMaster-Frond-React
pnpm install
pnpm start
```

Atajos útiles:
```bash
pnpm web       # Abrir en el navegador
pnpm android   # Emulador Android
pnpm ios       # Simulador iOS
```

### 2.3 Cliente Web SPA (HTML/CSS/JS)

La app web consume `http://localhost:8080`. Levántala con un servidor estático (no la abras con `file://`):

```bash
cd webapp
python3 -m http.server 5500
```

Luego abre `http://localhost:5500` en tu navegador. (En VS Code también puedes abrir `webapp/index.html` con **Live Server**.)

---

## Comandos para subir el proyecto a Git

Primero descomprime los `.zip` y asegúrate de **eliminar** (o ignorar) el `.git/` interno de `SoldaMaster-Frond-React`, las carpetas `node_modules/` y `target/`, y los archivos `.zip` y `.mp4`.

### `.gitignore` sugerido en la raíz

```gitignore
*.zip
*.mp4
node_modules/
target/
.expo/
.vscode/
.DS_Store
```

### Inicializar y subir a GitHub

```bash
git init
git add .
git commit -m "Subida inicial proyecto SoldaMaster Grupo 07"
git branch -M main
git remote add origin https://github.com/<USUARIO>/<REPOSITORIO>.git
git push -u origin main
```

---

## Solución rápida de problemas

- **Error `ddl-auto=validate` al iniciar el servidor:** verifica que PostgreSQL esté arriba (`docker compose ps`) y que `respaldo.sql` se haya cargado. Si necesitas reiniciar la BD desde cero:
  ```bash
  cd Servidor
  docker compose down -v
  docker compose up -d
  ```
- **La app móvil no se conecta al backend:** usa la IP LAN de tu PC en `.env` (ambos equipos en el mismo Wi-Fi) y revisa que el firewall permita el puerto `8080`.
- **GitHub rechaza el `push` por tamaño:** revisa que no hayas incluido `SoldaMaster-Frond-React.zip` (250 MB), `exposiciónPAF_Grupo07.mp4` (506 MB) ni `node_modules/`.
