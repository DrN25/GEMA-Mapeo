# GEMA-Mapeo (Ventanas Geomecánicas 2.0)

Plataforma web para el levantamiento, validación geomecánica y gestión de **ventanas de mapeo superficial**, **discontinuidades estructurales** y **ensayos de carga puntual irregulares (PLT)**, alineada a la base de datos SQL Server **GEMA**.

**Stack principal:** FastAPI · SQLAlchemy · PyODBC · Pandas / OpenPyXL · React 19 · TypeScript · Vite · Tailwind CSS 3.4

---

## Acceso al sistema

| Modalidad | URL | Descripción |
|---|---|---|
| **Autohosteado (activo)** | https://gema-mapoe.netlify.app | Instancia autohosteada y mantenida por nuestro equipo, lista para acceso directo |
| **Equipo host propio** | https://mapeo.mapeogema.dpdns.org/ | Requiere instalación, configuración en un equipo host propio y mantenerlo encendido |
| **Solo local (`.bat`)** | http://localhost:5174 | Uso únicamente en la misma PC ejecutando `Sistema/iniciar_proyecto.bat` |

---

## Funcionalidades principales

- **Mapeo por Ventana:** registro de cabecera, coordenadas 3D (`FROM` / `TO`), litologías por proyecto (`Ferrobamba` / `Chalcobamba`), RMR '76 / '89 (PCHIP y CubicSpline), GSI visual y familias de discontinuidades.
- **Ensayos PLT Irregulares:** vista interactiva por lote (`A–D`), tabla editable, grilla virtualizada, resumen estadístico y consulta global paginada con exportación a plantilla Excel.
- **Validación QA/QC unificada:** evaluación en tiempo real (cabecera, RMR/GSI, juntas y PLT), más módulos de **Auditoría Masiva Excel**, **Comparativo de auditorías** y **Congruencia geomecánica**.
- **Escáner IA de fichas de campo:** digitalización de planillas mediante imágenes vía OpenRouter (`Sistema/backend/app/agents`).
- **Autenticación y roles:** control de acceso con JWT y gestión de usuarios/roles (`admin`, `mapeador`, `lectura`) con recuperación vía Brevo.

---

## Requisitos previos

| Herramienta | Versión / Detalle | Uso |
|---|---|---|
| **Python** | `3.11+` (recomendado; compatible con `3.10+`) | Backend FastAPI y motor de validación |
| **Node.js / npm** | Node `18+` y npm `9+` | Frontend React + Vite |
| **SQL Server + ODBC** | MS SQL Server / Express + **ODBC Driver 17** (o **18**) for SQL Server | Base de datos principal `GEMA` (si falla la conexión, cae a SQLite local `ventanas.db`) |
| **Docker** *(opcional)* | Docker + Docker Compose | Contenedor backend en puerto `8001` |

---

## Estructura del repositorio

```text
GEMA-Mapeo/
├── docker-compose.yml              # Servicio backend en contenedor (puerto 8001)
└── Sistema/
    ├── iniciar_proyecto.bat        # Arranque automático en Windows (backend + frontend)
    ├── compartir_proyecto.bat      # Túnel Cloudflare para frontend + backend
    ├── compartir_servidor.bat      # Túnel para exponer servidor local
    ├── backend/
    │   ├── run.py                  # Punto de entrada local (uvicorn en 127.0.0.1:8001)
    │   ├── requirements.txt        # Dependencias Python
    │   ├── Dockerfile              # Imagen python:3.11-slim + msodbcsql17
    │   ├── migrations/             # Script 001_auth_sistemas.sql e instrucciones
    │   ├── tests/                  # Pruebas Pytest (API, validación, CRUD, PLT)
    │   └── app/                    # Routers, modelos, validación, auth y escáner IA
    └── frontend/
        ├── package.json            # Dependencias y scripts Vite/TypeScript
        ├── vite.config.ts          # Puerto 5174 + proxy /api -> 127.0.0.1:8001
        └── src/                    # Componentes, vistas, grilla, PLT y estilos
```

---

## Configuración de variables de entorno

### 1. Backend (`Sistema/backend/.env`)

| Variable | Requerida | Descripción |
|---|---|---|
| `HOST` / `PORT` | Opcional | Host y puerto de escucha local (por defecto `127.0.0.1` y `8001`). |
| `DATABASE_URL` | Opcional | Cadena SQLAlchemy completa (si se omite, usa `DB_*`). |
| `DB_SERVER` | Sí *(SQL Server)* | Instancia SQL Server (por defecto `localhost\SQLEXPRESS`). |
| `DB_NAME` | Sí *(SQL Server)* | Nombre de la base de datos (por defecto `GEMA`). |
| `DB_TRUSTED` | Sí *(SQL Server)* | `yes` para autenticación integrada Windows; `no` para usuario/clave. |
| `DB_USER` / `DB_PASSWORD` | Si `DB_TRUSTED=no` | Credenciales SQL Server. |
| `DB_DRIVER` | Opcional | Driver ODBC alternativo si no están Driver 17/18. |
| `JWT_SECRET_KEY` | Sí *(Auth)* | Clave secreta para firmar tokens JWT de sesión. |
| `BREVO_API_KEY`, `BREVO_SENDER_NAME`, `BREVO_SENDER_EMAIL` | Opcional | Envío de códigos de recuperación de contraseña por correo. |
| `OPENROUTER_API_KEY`, `LLM_FREE_MODEL`, `LLM_PAID_MODEL`, `SCAN_*` | Opcional | Credenciales y límites del **Escáner IA** de fichas de mapeo. |

### 2. Frontend (`Sistema/frontend/.env`)

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `VITE_API_BASE` | *(vacío)* | URL base explícita de la API (vacío usa proxy local `/api`). |
| `VITE_PROXY_TARGET` | `http://localhost:8001` | Destino al que Vite redirige `/api` en desarrollo. |

---

## Instalación y ejecución

### Opción 1: Inicio automático en Windows

Ejecuta el script ubicado dentro de `Sistema/`:

```bat
cd Sistema
iniciar_proyecto.bat
```

El script verifica `python` y `node`, crea `Sistema/backend/venv`, instala `requirements.txt` y `node_modules` si faltan, libera los puertos `5174` y `8001`, inicia ambos servidores y abre `http://localhost:5174`.

- Para compartir temporalmente mediante Cloudflare Tunnel, usa `Sistema\compartir_proyecto.bat`.

### Opción 2: Instalación manual (Windows / Linux / macOS)

1. **Clonar el repositorio:**
   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd GEMA-Mapeo
   ```

2. **Configurar e iniciar el Backend (`http://127.0.0.1:8001`):**
   ```bash
   cd Sistema/backend
   python -m venv venv
   # Windows:
   venv\Scripts\activate
   # Linux/macOS:
   # source venv/bin/activate

   pip install -r requirements.txt
   python run.py
   ```
   Documentación interactiva Swagger disponible en `http://127.0.0.1:8001/docs` y chequeo en `GET /api/health`.

3. **Configurar e iniciar el Frontend (`http://127.0.0.1:5174`):**
   ```bash
   cd Sistema/frontend
   npm install
   npm run dev
   ```

### Opción 3: Backend con Docker

Requiere tener creada la red externa `gema_proxy` (`docker network create gema_proxy`) y el archivo `Sistema/backend/.env`:

```bash
docker compose up -d --build
```

---

## Base de datos y migraciones

- El backend intenta conectar primero vía `DATABASE_URL` y luego con **SQL Server** probando `ODBC Driver 17`, `ODBC Driver 18` y `DB_DRIVER`. Si fallan, cae en SQLite local (`Sistema/backend/app/ventanas.db`).
- Para inicializar usuarios y roles de autenticación en SQL Server, revisa y ejecuta [Sistema/backend/migrations/001_auth_sistemas.sql](Sistema/backend/migrations/001_auth_sistemas.sql) siguiendo la guía en [Sistema/backend/migrations/README.md](Sistema/backend/migrations/README.md).

---

## Pruebas y compilación

```bash
# Tests backend
cd Sistema/backend
pytest -v

# Verificación de tipos y build de producción frontend
cd Sistema/frontend
npm run build
npm run lint
```
