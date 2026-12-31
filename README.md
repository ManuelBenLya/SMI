# SMI — Sistema Centralizado de Supervisión de Infraestructuras IT

![FastAPI](https://img.shields.io/badge/FastAPI-0.141-009688?style=flat-square&logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js&logoColor=white)
![TimescaleDB](https://img.shields.io/badge/TimescaleDB-PostgreSQL_15-fdb515?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?style=flat-square&logo=typescript&logoColor=white)

Plataforma integral y escalable para la monitorización en tiempo real de servidores e infraestructura de red, bajo un modelo **SaaS B2B Multi-Tenant**. Proporciona telemetría continua de hardware, supervisión de carpetas críticas, detección de anomalías con alertas multicanal, generación de reportes ejecutivos en PDF y visualización avanzada mediante un cuadro de mando web interactivo.

**[Probar la demo](https://tfg-sigma-jet.vercel.app/demo)**: entra sin cuenta en el panel de una empresa ficticia con seis servidores, como administrador o como técnico. Los datos se simulan en el navegador (detalles en [7.8](#78-demo-sin-cuenta)).

<p align="center">
  <a href="https://tfg-sigma-jet.vercel.app/demo"><img src="assets/capturas/panel-global.png" alt="Panel principal de SMI: servidores online, alertas activas, una fila por servidor con su CPU, RAM, disco y latencia, alertas de los últimos 14 días y previsión del disco" width="100%"></a>
</p>

### Capturas

Todas son de la [demo](https://tfg-sigma-jet.vercel.app/demo) publicada, con sus datos simulados. Pulsa una para verla a tamaño completo.

<table>
  <tr>
    <td width="50%" valign="top"><a href="assets/capturas/panel-servidor.png"><img src="assets/capturas/panel-servidor.png" alt="Panel de un servidor con las gráficas de CPU, RAM, latencia y disco, la previsión del disco y el mapa de lo normal de cada hora"></a><br><sub><b>Un servidor.</b> Gráficas con la banda de lo normal para cada hora, previsión del disco y el mapa de lo normal de cada hora (en rojo, la copia nocturna de db-01).</sub></td>
    <td width="50%" valign="top"><a href="assets/capturas/panel-global-claro.png"><img src="assets/capturas/panel-global-claro.png" alt="Panel principal en tema claro"></a><br><sub><b>Tema claro.</b> El mismo panel con el tema claro, que se cambia desde la barra lateral.</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="assets/capturas/servidores.png"><img src="assets/capturas/servidores.png" alt="Inventario de servidores con sus límites, estado, servicios vigilados y acciones"></a><br><sub><b>Servidores.</b> Inventario con los límites de cada uno, su estado y sus servicios vigilados, y las acciones: servicios, informe PDF, renombrar, técnicos asignados, reglas de alerta, token y baja.</sub></td>
    <td width="50%" valign="top"><a href="assets/capturas/reglas-alerta.png"><img src="assets/capturas/reglas-alerta.png" alt="Ventana de reglas de alerta con límites de aviso y crítico, duración, umbrales dinámicos y silencio de mantenimiento"></a><br><sub><b>Reglas de alerta.</b> Aviso y crítico por métrica, duración, alerta de desconexión, umbrales dinámicos con lo aprendido para la hora actual y silencio de mantenimiento.</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="assets/capturas/servicios.png"><img src="assets/capturas/servicios.png" alt="Página de servicios vigilados con filtros por origen y acciones de arrancar, reiniciar y parar"></a><br><sub><b>Servicios.</b> Los vigilados de todos los servidores (sistema, Docker, Kubernetes y HTTP), con acciones remotas para los administradores.</sub></td>
    <td width="50%" valign="top"><a href="assets/capturas/servicios-servidor.png"><img src="assets/capturas/servicios-servidor.png" alt="Ventana para elegir los servicios vigilados de un servidor, en la pestaña de Docker"></a><br><sub><b>Elegir qué se vigila.</b> Los servicios que informa el agente, por origen, con buscador y filtros por estado.</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="assets/capturas/alertas.png"><img src="assets/capturas/alertas.png" alt="Centro de alertas con alertas críticas y avisos de métricas, servicios, conexión y anomalías"></a><br><sub><b>Alertas.</b> Activas e historial, con su gravedad, el valor frente al límite, la duración y quién las ha reconocido. La etiqueta «anomalía» marca un valor inusual para la hora.</sub></td>
    <td width="50%" valign="top"><a href="assets/capturas/auditoria.png"><img src="assets/capturas/auditoria.png" alt="Registro de auditoría con filtros y exportación a CSV"></a><br><sub><b>Auditoría.</b> Quién ha hecho qué, cuándo y desde qué IP, con el antes y el después de cada cambio, filtros y exportación a CSV.</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="assets/capturas/informe-general.png"><img src="assets/capturas/informe-general.png" alt="Primera página del informe PDF general de la infraestructura"></a><br><sub><b>Informe PDF general.</b> Servidores ordenados de peor a mejor, los que necesitan atención y una tabla con los valores coloreados según los límites de cada uno.</sub></td>
    <td width="50%" valign="top"><a href="assets/capturas/informe-servidor.png"><img src="assets/capturas/informe-servidor.png" alt="Primera página del informe PDF de un servidor"></a><br><sub><b>Informe PDF de un servidor.</b> Diagnóstico con recomendaciones, disponibilidad, media, p95 y máximo de cada métrica, y gráficas con la banda de lo normal.</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="assets/capturas/portada.png"><img src="assets/capturas/portada.png" alt="Portada pública de SMI con el botón Probar la demo"></a><br><sub><b>Portada.</b> Con el acceso a la demo sin cuenta.</sub></td>
    <td width="50%" valign="top"><a href="assets/capturas/movil-panel.png"><img src="assets/capturas/movil-panel.png" alt="Panel principal en el móvil" width="48%"></a> <a href="assets/capturas/movil-mapa.png"><img src="assets/capturas/movil-mapa.png" alt="Mapa de lo normal de cada hora en el móvil" width="48%"></a><br><sub><b>En el móvil.</b> El panel principal y el mapa de lo normal de cada hora.</sub></td>
  </tr>
</table>

---

## Índice

1. [Descripción del Proyecto](#1-descripción-del-proyecto)
2. [Características Principales](#2-características-principales)
3. [Arquitectura del Sistema y Stack Tecnológico](#3-arquitectura-del-sistema-y-stack-tecnológico)
4. [Estructura del Repositorio](#4-estructura-del-repositorio)
5. [Requisitos Previos y Consideraciones Especiales](#5-requisitos-previos-y-consideraciones-especiales)
6. [Instalación y Despliegue](#6-instalación-y-despliegue)
   - [6.1 Despliegue Rápido con Docker Compose (Recomendado)](#61-despliegue-rápido-con-docker-compose-recomendado)
   - [6.2 Despliegue Manual / Entorno de Desarrollo Local](#62-despliegue-manual--entorno-de-desarrollo-local)
     - [Base de Datos (TimescaleDB / PostgreSQL)](#a-base-de-datos)
     - [Backend (FastAPI)](#b-backend)
     - [Frontend (Next.js)](#c-frontend)
     - [Agente Recolector (Python / PyQt6)](#d-agente-recolector)
   - [6.3 Despliegue en la Nube (Vercel, Render y Supabase)](#63-despliegue-en-la-nube-vercel-render-y-supabase)
7. [Guía de Uso Rápido](#7-guía-de-uso-rápido)
   - [7.1 Creación de Empresa y Primer Administrador](#71-creación-de-empresa-y-primer-administrador)
   - [7.2 Alta de Servidores y Token de Autenticación](#72-alta-de-servidores-y-token-de-autenticación)
   - [7.3 Conexión del Agente Recolector](#73-conexión-del-agente-recolector)
   - [7.4 Cuadro de Mando y Telemetría](#74-cuadro-de-mando-y-telemetría)
   - [7.5 Configuración de Alertas y Notificaciones](#75-configuración-de-alertas-y-notificaciones)
   - [7.6 Cuentas y Contraseñas](#76-cuentas-y-contraseñas)
   - [7.7 Registro de Auditoría](#77-registro-de-auditoría)
   - [7.8 Demo sin Cuenta](#78-demo-sin-cuenta)
8. [Variables de Entorno](#8-variables-de-entorno)
9. [Pruebas e Integración Continua](#9-pruebas-e-integración-continua)
10. [Rendimiento y Pruebas de Carga](#10-rendimiento-y-pruebas-de-carga)
    - [10.1 Pruebas de la Memoria (septiembre de 2026)](#101-pruebas-de-la-memoria-septiembre-de-2026)
    - [10.2 Campaña de Diciembre de 2026](#102-campaña-de-diciembre-de-2026)
    - [10.3 Capacidad en los Planes Gratuitos](#103-capacidad-en-los-planes-gratuitos)
11. [Líneas de Trabajo Futuro](#11-líneas-de-trabajo-futuro)
12. [Autor](#12-autor)

---

## 1. Descripción del Proyecto

El **Sistema Centralizado de Supervisión de Infraestructuras IT (SMI)** nace como solución a la dispersión de métricas técnicas y a la falta de herramientas de monitorización ligeras y accesibles para entornos corporativos y PYMEs.

El ecosistema conecta tres capas complementarias:
1. **Agentes Ligeros de Telemetría:** Clientes multiplataforma que se ejecutan en segundo plano en los servidores a supervisar, extrayendo métricas sin penalizar el rendimiento del sistema anfitrión.
2. **Backend Centralizado:** API REST asíncrona de alto rendimiento que valida, procesa y almacena series temporales optimizadas, evaluando tras cada lectura si un problema se mantiene el tiempo suficiente para abrir, agravar o resolver una alerta.
3. **Frontend Web:** Panel de administración interactivo y reactivo que traduce los datos brutos en gráficas comprensibles, resúmenes de salud y herramientas de toma de decisiones.

---

## 2. Características Principales

- **Telemetría de Hardware en Tiempo Real:** Monitorización de consumo de CPU (%), memoria RAM en uso (% sobre la memoria total del equipo), porcentaje general de disco, espacio libre y latencia de red hacia destinos clave mediante sondeo ICMP.
- **Supervisión de Almacenamiento Granular:** Medición del tamaño de directorios críticos del sistema operativo, motores de bases de datos y carpetas de registros (*logs*).
- **Arquitectura SaaS Multi-Tenant Estricta:** Aislamiento lógico de empresas mediante identificadores únicos (`UUID`), garantizando la privacidad de los datos entre diferentes organizaciones.
- **Control de Acceso Basado en Roles (RBAC):** Perfiles diferenciados de Administrador (ve y gestiona todos los servidores, empleados y el SMTP de la empresa) y Técnico (supervisa solo los servidores que se le asignan).
- **Servicios Vigilados:** El agente envía cada minuto los servicios del equipo de cuatro orígenes: **sistema** (systemd o servicios de Windows), **Docker/Compose** (agrupados por servicio de Compose, con réplicas, reinicios y healthcheck), **Kubernetes** (deployments, statefulsets y daemonsets, con réplicas listas y pods en `CrashLoopBackOff`) y **comprobaciones HTTP** definidas en el panel y ejecutadas desde el propio servidor. Estados: activo, degradado (funciona a medias), detenido, fallido, iniciándose, deteniéndose, recargando o pausado. Desde el panel se eligen los importantes; si alguno se degrada (aviso) o falla, se detiene o desaparece (crítico), se abre una alerta, que se resuelve sola cuando el servicio lleva dos minutos activo. Un servicio que se reinicia en bucle es una sola alerta mientras dure.
- **Acciones remotas:** Los administradores pueden reiniciar, parar y arrancar los servicios vigilados desde la página **Servicios** (systemctl, docker o kubectl). Desactivadas por defecto en el agente (`--permitir-acciones`); el agente no abre puertos: recoge las órdenes en la respuesta de su envío de métricas. Cada acción queda en un historial con el usuario, la hora y el resultado. Riesgos y medidas en [agente/README.md](agente/README.md#6-acciones-remotas-reiniciar-parar-arrancar).
- **Sistema de Alertas con ciclo de vida:** Cada alerta es un problema con principio y fin. Se abre cuando una métrica supera su límite **de forma sostenida** (al menos el 90 % de las lecturas durante la duración configurada, 5 minutos por defecto; un pico suelto no alerta), cuando falla un servicio vigilado o cuando el agente deja de enviar datos más de 2 minutos. Cada métrica tiene un límite de **aviso** y otro **crítico** por servidor; una alerta puede subir de aviso a crítico y **se resuelve sola** cuando el problema pasa el mismo tiempo por debajo del límite. Solo hay una alerta activa por problema (nada de repeticiones cada pocos minutos). Cualquiera con acceso al servidor puede **reconocerla** ("lo estoy mirando") o resolverla a mano, y los administradores pueden **silenciar** un servidor durante un mantenimiento. Notificaciones multicanal al abrirse, al agravarse y al resolverse:
  - Correo electrónico corporativo (configuración SMTP propia por empresa).
  - Webhooks de Discord.
  - Webhooks de Slack.
- **Umbrales dinámicos (anomalías):** Además de los límites fijos, el sistema aprende qué es normal en cada servidor según la hora: cada hora recalcula, con las medias de 10 minutos de los últimos 28 días, los percentiles 5, 50 y 95 de CPU, RAM y latencia en 48 franjas (cada hora del día, laborables y fines de semana por separado, en hora peninsular). Si la media de los últimos 10 minutos se sale de lo normal para esa hora (más allá de `q95 + k·(q95 − q50)`, con `k` según la sensibilidad baja, media o alta) y supera un mínimo absoluto (CPU 30 %, RAM 50 %, latencia 100 ms), se abre un **aviso de anomalía** aunque no se llegue al límite de aviso; si después se supera el límite crítico, la misma alerta sube a crítico. Una franja se usa cuando tiene al menos 30 muestras de 5 días distintos; las franjas **irregulares** (un servidor que a esa hora unos días está al 5 % y otros al 90 %) no generan anomalías y quedan vigiladas solo por los límites fijos. Con un servidor elegido, las gráficas del panel muestran la banda de lo normal y el límite crítico.
- **Agente con Bandeja del Sistema (System Tray):** Aplicación de escritorio desarrollada con PyQt6 que incluye interfaz gráfica minimalista de configuración y opción de empaquetado como ejecutable binario autónomo (`.exe` o binario ELF) mediante PyInstaller. Incluye un **modo sin interfaz** para servidores (instalable como servicio de systemd), arranque automático con la sesión y almacenamiento de las lecturas mientras no hay conexión para reenviarlas después.
- **Informes Técnicos en PDF:** Informe de un servidor o general de toda la infraestructura de las últimas 24 horas, 7 días o 30 días, con el diseño del panel (tipografías Inter y JetBrains Mono, tema claro). Incluye un diagnóstico con recomendaciones (un motor de reglas sobre los límites de cada servidor), disponibilidad y cortes en la recepción de datos, media, p95, máximo y tiempo por encima de los límites de cada métrica, gráficas vectoriales de CPU, RAM y latencia con la banda de lo normal, particiones de disco, las alertas del periodo (duración, resolución y tiempo medio de resolución) y los servicios vigilados con sus incidencias. El general ordena los servidores de peor a mejor y señala los que necesitan atención.
- **Históricos Optimizados:** Compatibilidad con *hypertables* y agregaciones continuas en TimescaleDB. Las gráficas piden a la base de datos medias por intervalo (15 min, 1 h, 24 h o 7 días) en lugar de descargar lecturas sueltas, y una tarea periódica borra los datos más antiguos que el periodo de retención configurado.
- **Registro de Auditoría:** Quién ha hecho qué, cuándo y desde qué IP: cambios de configuración con el valor anterior y el nuevo (reglas de alerta, servidores, servicios vigilados, comprobaciones HTTP, acciones remotas, usuarios, canales de aviso y SMTP), alertas reconocidas o resueltas, inicios de sesión (también los fallidos), cambios de contraseña e informes descargados. Solo lo consultan los administradores de la empresa, con filtros y exportación a CSV; no se puede modificar ni borrar desde la API y nunca guarda secretos (contraseñas, tokens ni webhooks).
- **Gestión Segura de Cuentas:** Recuperación de contraseña por correo, cambio de contraseña con cierre del resto de sesiones, límite de intentos de inicio de sesión, contraseñas SMTP cifradas en la base de datos y regeneración del token de un agente.

---

## 3. Arquitectura del Sistema y Stack Tecnológico

- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2.0, Pydantic v2, Alembic, Uvicorn, PyJWT, Passlib/Bcrypt, fpdf2.
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, Recharts, Axios, next-themes.
- **Base de Datos:** PostgreSQL 15 con la extensión TimescaleDB para series temporales.
- **Agente de Telemetría:** Python 3.12, PyQt6, psutil, requests, PyInstaller.
- **Contenedores:** Docker y Docker Compose.

---

## 4. Estructura del Repositorio

```text
.
├── docker-compose.yml          # Orquestación de TimescaleDB, Backend y Frontend
├── .env.example                # Plantilla de configuración y secretos (copiar a .env)
├── backend/                    # API RESTful (FastAPI)
│   ├── app/
│   │   ├── api/                # Enrutadores (usuarios, servidores, métricas, alertas)
│   │   ├── core/               # Configuración centralizada y seguridad JWT
│   │   ├── crud/               # Operaciones de persistencia en base de datos
│   │   ├── db/                 # Sesión y configuración SQLAlchemy
│   │   ├── models/             # Modelos ORM (Empresa, Usuario, Servidor, Métrica, Alerta)
│   │   ├── schemas/            # Esquemas de validación Pydantic
│   │   ├── assets/fonts/       # Tipografías de los informes PDF (licencia OFL)
│   │   └── services/           # Motor de alertas, informes PDF y notificaciones
│   ├── alembic/                # Historial de migraciones de base de datos
│   ├── scripts/                # Generación de los informes PDF de ejemplo de la demo
│   ├── test/                   # Suite de pruebas (lógica, seguridad, integridad, carga)
│   ├── Dockerfile              # Imagen Docker del Backend
│   ├── docker-entrypoint.sh    # Aplica migraciones y arranca la API
│   ├── requirements.txt        # Dependencias de Python
│   └── requirements-dev.txt    # Dependencias de desarrollo y pruebas
├── frontend/                   # Interfaz de Usuario (Next.js)
│   ├── src/
│   │   ├── app/                # Rutas y páginas (Dashboard, Servidores, Alertas, Equipo, etc.)
│   │   ├── components/         # Componentes visuales reutilizables y gráficas
│   │   ├── demo/               # Demo sin cuenta: escenario y API simulados en el navegador
│   │   ├── hooks/              # Carga periódica de datos (useCarga)
│   │   └── services/           # Cliente HTTP, sesión, tipos y consumo de la API
│   ├── public/demo/informes/   # Informes PDF de ejemplo que descarga la demo
│   ├── scripts/                # Volcado del escenario de la demo para generar esos informes
│   ├── Dockerfile              # Imagen Docker del Frontend
│   └── package.json            # Dependencias de Node.js
├── agente/                     # Agente de monitorización
│   ├── agente.py               # Recolección, envío, bandeja del sistema y modo sin interfaz
│   ├── smi_agente/             # Fuentes de servicios (sistema, Docker, Kubernetes, HTTP) y acciones
│   ├── kubernetes/             # Permisos mínimos (RBAC) para informar de un clúster
│   ├── test/                   # Pruebas del agente (sin Docker ni Kubernetes reales)
│   ├── agente.spec             # Especificación para empaquetado con PyInstaller
│   ├── requirements.txt        # Dependencias del agente
│   └── README.md               # Instalación, systemd y arranque automático
└── .github/workflows/ci.yml    # Integración continua (pruebas, lint y compilación)
```

---

## 5. Requisitos Previos y Consideraciones Especiales

### Requisitos de Software
- **Docker** (versión 24.0 o superior) y **Docker Compose v2** (si se opta por despliegue en contenedores).
- **Node.js** (v20 o superior) y gestor de paquetes `npm` (para ejecución manual del frontend).
- **Python** (v3.11 o v3.12) y `pip` (para ejecución manual de backend y agente).

### Consideraciones Especiales
- **Permisos de Red e ICMP (Ping):** El agente recolector ejecuta una comprobación de latencia mediante comando `ping`. En ciertos entornos Linux protegidos puede requerirse que el usuario cuente con permisos para sockets raw (`setcap cap_net_raw+ep`). Si el ping falla, la latencia se envía vacía (no como 0 ms).
- **Librerías de Sistema para Compilación:** En sistemas basados en Debian/Ubuntu sin Docker, se requiere instalar dependencias para compilar `psycopg2`:
  ```bash
  sudo apt-get update && sudo apt-get install -y gcc libpq-dev
  ```
- **Soporte Gráfico para el Agente:** La interfaz de configuración del agente utiliza **PyQt6**. En un servidor sin entorno gráfico se usa `python agente.py --sin-interfaz`, que no necesita PyQt6 (ver [agente/README.md](agente/README.md)).

---

## 6. Instalación y Despliegue

### 6.1 Despliegue Rápido con Docker Compose (Recomendado)

La forma más rápida y reproducible de levantar todo el ecosistema (Base de datos + Backend + Frontend) es usando Docker Compose:

1. **Clonar el repositorio:**
   ```bash
   git clone https://github.com/ManuelBenLya/SMI.git
   cd SMI
   ```

2. **Configurar los secretos:** copia la plantilla y rellena `SECRET_KEY` y `MASTER_SECRET_KEY` con valores aleatorios (la API no arranca sin ellos):
   ```bash
   cp .env.example .env
   python -c "import secrets; print(secrets.token_hex(32))"   # ejecútalo una vez por cada secreto
   ```

3. **Levantar los servicios** (el backend aplica automáticamente las migraciones de Alembic al arrancar):
   ```bash
   docker compose up --build -d
   ```

4. **Verificar el estado de los contenedores:**
   ```bash
   docker compose ps
   ```

5. **Acceso a los servicios:**
   - **Frontend (Panel Web):** [http://localhost:3000](http://localhost:3000)
   - **Backend (API REST):** [http://localhost:8000](http://localhost:8000)
   - **Documentación Interactiva Swagger:** [http://localhost:8000/docs](http://localhost:8000/docs)
   - **Base de Datos TimescaleDB:** `localhost:5432`

---

### 6.2 Despliegue Manual / Entorno de Desarrollo Local

Si deseas ejecutar cada componente de forma individual para depuración o desarrollo:

#### a) Base de Datos
Inicia una instancia de TimescaleDB o PostgreSQL:
```bash
docker run -d --name db_timescale -p 5432:5432 \
  -e POSTGRES_USER=db_user \
  -e POSTGRES_PASSWORD=db_password \
  -e POSTGRES_DB=app_db \
  timescale/timescaledb:latest-pg15
```

#### b) Backend
1. Navega al directorio del backend:
   ```bash
   cd backend
   ```
2. Crea y activa un entorno virtual de Python:
   ```bash
   # En Windows
   python -m venv venv
   .\venv\Scripts\activate

   # En Linux / macOS
   python3 -m venv venv
   source venv/bin/activate
   ```
3. Instala las dependencias:
   ```bash
   pip install --no-cache-dir -r requirements.txt
   ```
   Asegúrate de tener un `.env` (en la raíz del repositorio o en `backend/`) con `SECRET_KEY`, `MASTER_SECRET_KEY` y `DATABASE_URL`; puedes partir de `.env.example`.
4. Aplica las migraciones de base de datos con Alembic:
   ```bash
   alembic upgrade head
   ```
5. Inicia el servidor de desarrollo FastAPI:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

#### c) Frontend
1. Navega al directorio del frontend:
   ```bash
   cd ../frontend
   ```
2. Instala las dependencias de Node:
   ```bash
   npm install
   ```
3. Inicia el servidor de desarrollo de Next.js:
   ```bash
   npm run dev
   ```
4. Abre [http://localhost:3000](http://localhost:3000) en el navegador.

#### d) Agente Recolector
1. Navega al directorio del agente:
   ```bash
   cd ../agente
   ```
2. Instala las dependencias requeridas:
   ```bash
   pip install -r requirements.txt
   ```
3. Ejecuta el agente:
   ```bash
   python agente.py                                              # Con icono en la bandeja
   python agente.py --sin-interfaz --url <URL> --token <TOKEN>   # En servidores sin escritorio
   ```
   La instalación como servicio de systemd y el arranque automático están en [agente/README.md](agente/README.md).
   *(Opcional)* Para generar el archivo ejecutable binario:
   ```bash
   pyinstaller agente.spec
   ```
   El ejecutable resultante se encontrará en la carpeta `agente/dist/`.

---

### 6.3 Despliegue en la Nube (Vercel, Render y Supabase)

La versión pública se ejecuta sobre plataformas gestionadas (PaaS y BaaS) en sus planes gratuitos, en lugar de un servidor virtual propio (VPS). Así no hay sistema operativo, cortafuegos ni certificados que mantener, y el coste de infraestructura es de 0 €:

| Capa | Plataforma | Cómo se despliega |
| :--- | :--- | :--- |
| **Panel web** (Next.js) | Vercel ([tfg-sigma-jet.vercel.app](https://tfg-sigma-jet.vercel.app)) | Compila `frontend/` en cada push a `main`. `NEXT_PUBLIC_API_URL` apunta a la API y se incrusta al compilar. |
| **API** (FastAPI + Uvicorn) | Render, servicio web con Docker | Construye `backend/Dockerfile` en cada push a `main`. Al arrancar, el contenedor aplica las migraciones pendientes (`alembic upgrade head`) y después levanta la API. |
| **Base de datos** | Supabase (PostgreSQL gestionado) | Copias de seguridad y cifrado a cargo de Supabase. |

- **Secretos:** se definen como variables de entorno en Render (`SECRET_KEY`, `MASTER_SECRET_KEY`, `DATABASE_URL`, `CORS_ORIGINS` con la URL del panel, `FRONTEND_URL` y, si se quiere correo global, `SMTP_*`), nunca en el código. Sin `SECRET_KEY` ni `MASTER_SECRET_KEY` la API se niega a arrancar, para no desplegar por error con claves conocidas.
- **Conexión con Supabase:** la conexión directa de Supabase solo es accesible por IPv6, y el plan gratuito de Render no tiene IPv6. Por eso `DATABASE_URL` apunta al *pooler* de conexiones de Supabase, que sí ofrece una dirección IPv4.
- **TimescaleDB es opcional:** si la extensión existe, las migraciones crean las medias horarias como agregación continua; si no, como una vista normal de PostgreSQL, y la aplicación funciona igual.
- **Integración y despliegue continuos:** GitHub Actions ejecuta las pruebas en cada push (sección [9](#9-pruebas-e-integración-continua)), y Vercel y Render publican solos la nueva versión cuando llega a `main`.
- **Arranque en frío:** el plan gratuito de Render duerme el servicio tras 15 minutos sin peticiones, y la primera petición después tarda unos 30 s (33 s medidos). La [demo](#78-demo-sin-cuenta) no depende de ello, porque no llama a la API.
- **Distribución del agente:** Vercel no sirve de forma fiable los ejecutables del agente (prueba CP-07 de la memoria), así que la página **Ajustes** del panel muestra las instrucciones de instalación y enlaza al código del agente en este repositorio. Cada equipo lo ejecuta con Python o lo empaqueta con PyInstaller.
- **Capacidad:** en los planes gratuitos el límite está en la CPU de Render y en los 500 MB de Supabase, no en el diseño. Las cifras están en la sección [10.3](#103-capacidad-en-los-planes-gratuitos).

---

## 7. Guía de Uso Rápido

### 7.1 Creación de Empresa y Primer Administrador
La plataforma funciona bajo un modelo multi-inquilino. Para inicializar una nueva organización:
1. Emite una petición HTTP `POST` a `/api/usuarios/crear-empresa-master` pasando en la cabecera `x-master-key` el valor de `MASTER_SECRET_KEY` que definiste en tu `.env`:
   ```bash
   curl -X POST "http://localhost:8000/api/usuarios/crear-empresa-master" \
     -H "Content-Type: application/json" \
     -H "x-master-key: <tu MASTER_SECRET_KEY>" \
     -d '{
       "nombre_empresa": "Mi Empresa IT",
       "email": "admin@empresa.com",
       "password": "PasswordSegura123!"
     }'
   ```
   La respuesta incluye el `empresa_id` de la nueva empresa.
2. Accede al panel web en [http://localhost:3000/login](http://localhost:3000/login) e inicia sesión con las credenciales registradas.
3. Para dar de baja una empresa se usa la misma clave y su `empresa_id`. Es irreversible: borra en cascada sus usuarios, servidores, métricas, alertas y registro de auditoría.
   ```bash
   curl -X DELETE "http://localhost:8000/api/usuarios/empresa-master/<empresa_id>" \
     -H "x-master-key: <tu MASTER_SECRET_KEY>"
   ```

Estas dos rutas son las del **superadministrador** de la plataforma y no se usan desde el panel. La clave maestra no se comparte con las empresas; en un despliegue propio, quien la tenga controla todas las empresas.

### 7.2 Alta de Servidores y Token de Autenticación
1. Una vez dentro del panel, dirígete a la sección **Servidores** y haz clic en **Añadir Servidor**.
2. Indica el nombre del servidor (p. ej. `Servidor Producción 01`). La dirección IP es opcional: se detecta sola cuando el agente se conecta.
3. Copia la **URL de la API** y el **Token de Autenticación** que se muestran. *Nota: Por motivos de seguridad criptográfica, este token se presenta en claro una única vez al crearlo.* Si se pierde o se filtra, el botón de la llave del inventario genera uno nuevo e invalida el anterior, sin perder el histórico.

### 7.3 Conexión del Agente Recolector
1. Inicia el agente (`agente.py` o el binario compilado) en la máquina a monitorizar.
2. La primera vez se abre la ventana **Configuración del Agente** (después, desde el icono de la bandeja del sistema → **Configurar Agente**).
3. Introduce:
   - **URL de la API:** la que muestra el panel, p. ej. `http://<IP_DEL_BACKEND>:8000/api/metricas/`. Si pones solo el dominio, el agente completa la ruta.
   - **Token de Acceso:** pega el token generado en el paso anterior.
4. Guarda los cambios. El agente comenzará a enviar métricas cada 5 segundos y el servidor pasará a `Online` (pasa a `Offline` si deja de recibir métricas durante 30 segundos).

### 7.4 Cuadro de Mando y Telemetría
- El **Panel principal** tiene dos vistas:
  - **Toda la infraestructura** dice *cuál* necesita atención: servidores online, alertas activas, la CPU y la RAM más altas (y de qué servidor son), una fila por servidor con su CPU, RAM, disco y latencia actuales en barras verdes, ámbar o rojas según sus propios límites (primero los que están sin conexión o con alertas, después del más cargado al menos; al pulsar uno se abre su vista), las alertas de los últimos 14 días, la previsión del disco y los servicios vigilados. No muestra medias de varios servidores: esconderían al que está en apuros.
  - **Un servidor** dice *qué le pasa*: la evolución de su CPU, RAM, latencia y disco en los últimos 15 minutos, 1 hora, 24 horas o 7 días, el desglose de particiones, sus alertas de los últimos 14 días, el mapa de lo normal de cada hora y sus servicios vigilados (primero los que fallan).
- **Previsión del disco:** con la tendencia de los últimos 7 días (recta de mínimos cuadrados), cuánto crece al día y en cuántos días llegará al aviso, al crítico y al 100 %. En la vista global se listan los discos que llegarían a su crítico antes de un año, del más urgente al que más tarda.
- **Lo normal de cada hora:** con un servidor elegido, un mapa de calor con la mediana de CPU, RAM y latencia de cada hora, en laborables y fines de semana, según los umbrales dinámicos aprendidos. El color dice lo cerca que está de su límite de aviso: verde lejos (más tenue cuanto más bajo), ámbar cerca y rojo en el límite. Al pasar por una celda se ve lo normal a esa hora y desde qué valor avisaría; la hora actual va recuadrada. Lo da `GET /api/servidores/{id}/linea-base` en `franjas`.
- La interfaz usa un estilo de consola oscuro por defecto, con un tema claro equivalente que se cambia desde la barra lateral.
- En **Servidores**, el botón del documento de cada fila descarga el informe PDF de ese servidor y «Informe general», el de todos los servidores que puede ver el usuario (todos los de la empresa para un administrador; los asignados para un técnico), en ambos casos eligiendo el periodo: 24 horas, 7 días o 30 días. La API: `GET /api/servidores/{id}/reporte-pdf?periodo=24h|7d|30d` y `GET /api/servidores/reporte-pdf?periodo=…`.
- En **Servidores**, el botón de la lista abre los servicios que ha informado el agente de ese servidor, en pestañas por origen (Sistema, Docker, Kubernetes, HTTP), con buscador y filtros por estado. Los administradores marcan ahí los que se vigilan (hasta 100 por servidor) y crean las comprobaciones HTTP (hasta 20); los técnicos pueden consultarlos.
- En **Servicios** se ven todos los vigilados con su detalle (réplicas, reinicios, código y latencia HTTP), filtrables por origen, estado y servidor. Si el agente lo permite, los administradores pueden reiniciarlos, pararlos o arrancarlos (con confirmación) y consultar el historial de acciones.
- Con un servidor elegido, las gráficas de CPU, RAM y latencia dibujan en verde la banda de lo normal para cada hora (umbrales dinámicos, cuando ya se ha aprendido) y en rojo discontinuo el límite crítico.
- En **Alertas** se ven las activas (primero las críticas) y el historial de resueltas, filtrables por gravedad, tipo (métricas, servicios, conexión) y servidor, con la etiqueta «anomalía» en las que se deben a un valor inusual para la hora, con el valor frente al límite, cuánto llevan o cuánto duraron, quién las ha reconocido y cómo se resolvieron. La barra lateral cuenta las activas y se pone en rojo si alguna es crítica.

### 7.5 Configuración de Alertas y Notificaciones
1. En **Servidores**, pulsa en **Reglas de alerta** para definir los límites de aviso y crítico (porcentaje de CPU, RAM y disco, y milisegundos de latencia), la duración que debe mantenerse un problema para alertar, si se avisa cuando el agente deja de enviar datos, los umbrales dinámicos (activarlos, la sensibilidad y lo aprendido para la hora actual) y el silencio de mantenimiento (1 h, 4 h o 24 h); y en **Servicios** para elegir los servicios vigilados.
2. En la sección **Ajustes**, configura las vías de notificación:
   - Servidor SMTP de tu empresa para alertas por correo electrónico (solo administradores; con botón para enviar un correo de prueba). La contraseña se guarda cifrada.
   - URLs de Webhooks de Discord o Slack para recibir avisos instantáneos en tus canales de equipo.

### 7.6 Cuentas y Contraseñas
- Cada usuario puede cambiar su contraseña en **Ajustes**; al hacerlo se cierran sus sesiones en otros dispositivos.
- En la pantalla de inicio de sesión, **¿Has olvidado tu contraseña?** envía un enlace válido 30 minutos (requiere SMTP configurado y la variable `FRONTEND_URL`).
- Un administrador puede asignar una contraseña temporal a un empleado desde **Mi Equipo**.
- Tras 5 intentos fallidos con el mismo correo (o 20 desde la misma IP) en 15 minutos, el inicio de sesión se bloquea temporalmente.

### 7.7 Registro de Auditoría
- Los administradores tienen en el menú **Auditoría** la lista de lo que ha pasado en su empresa, de lo más reciente a lo más antiguo: fecha, usuario e IP, acción, sobre qué (servidor, usuario o empresa) y el detalle, con el antes y el después de cada campo cambiado.
- Se filtra por categoría (configuración, alertas, accesos e informes), usuario, servidor (también uno ya borrado), fechas y texto libre, y **Exportar CSV** descarga lo filtrado (separado por `;` para abrirlo en Excel; la exportación también queda registrada).
- Qué se registra:
  - **Configuración:** alta de la empresa, altas, bajas, cambios de nombre y tokens de servidores, reglas de alerta, silencios, técnicos asignados, servicios vigilados, comprobaciones HTTP, acciones remotas, altas y bajas de usuarios, canales de aviso y SMTP de la empresa.
  - **Alertas:** las que se reconocen y las que se resuelven a mano.
  - **Accesos:** inicios de sesión y contraseñas incorrectas (solo de cuentas que existen; los intentos bloqueados no se registran), cambio, recuperación y restablecimiento de contraseñas.
  - **Informes:** cada PDF descargado, con el periodo.
- Los secretos se guardan como «(oculto)»: se sabe que cambiaron, no su valor. Al borrar un usuario o un servidor su historial se conserva; al borrar la empresa, se borra con ella.
- Los registros se conservan un año (`RETENCION_AUDITORIA_DIAS`). La API: `GET /api/auditoria/` (filtros `categoria`, `usuario`, `servidor_id`, `desde`, `hasta`, `q`; páginas con `limite` y `desplazamiento`) y `GET /api/auditoria/exportar`.

### 7.8 Demo sin Cuenta
- **Probar la demo**, en la portada o en el inicio de sesión (o directamente `/demo` y `/demo?rol=tecnico`), abre el panel de *Nébula Logística*, una empresa ficticia con seis servidores: dos web con Docker, una base de datos con el disco casi lleno y una copia nocturna que su mapa de lo normal marca en rojo, un nodo de Kubernetes, un servidor de copias desconectado y un controlador de dominio Windows silenciado. Se entra como administradora o como técnico (que solo ve sus tres servidores asignados) y se cambia de rol desde la franja superior.
- Todo funciona en el navegador del visitante: el cliente HTTP del panel, al ver el token de la demo, responde con una API simulada (`frontend/src/demo/`) en lugar de llamar al backend. No consume recursos del servidor ni de la base de datos, no necesita que el backend esté despierto y nada se guarda: recargar la página vuelve al estado inicial.
- La API simulada reproduce la del backend (mismas respuestas, errores y validaciones) y el escenario se genera respecto al momento de entrar:
  - **Métricas** con ciclo diario, fines de semana, tareas programadas y un mes de historia, y **umbrales dinámicos** calculados con el mismo método que el backend (bandas de lo normal en las gráficas y en las reglas).
  - **Alertas** abiertas al entrar (un agente caído, un contenedor fallido, otro degradado, un disco en aviso reconocido por otra persona y una CPU inusual para la hora) y otra que llega a los pocos minutos con un pico de CPU y se resuelve sola.
  - **Acciones remotas** con su ciclo real: pendiente, enviada y completada. Arrancar el contenedor fallido lo recupera y su alerta se resuelve a los dos minutos.
  - Alta de servidores (su agente simulado se conecta a los 15 s), reglas, silencios, técnicos, comprobaciones HTTP, equipo, ajustes y **auditoría** con un mes de registros y exportación CSV.
- Los **informes PDF** son de ejemplo y los generó el backend real con los datos de este mismo escenario. Para rehacerlos (por ejemplo, tras cambiar el escenario):
  ```bash
  cd frontend && npx tsc -p scripts && node .demo-volcado/scripts/volcar-demo.js > /tmp/demo.json
  cd ../backend && python scripts/informes_demo.py /tmp/demo.json ../frontend/public/demo/informes
  ```
  y se actualiza su fecha en `FECHA_INFORMES_DEMO` (`frontend/src/services/demo.ts`).

---

## 8. Variables de Entorno

La configuración se define en un archivo `.env` en la raíz del repositorio (lo usan tanto Docker Compose como el backend en local) o en `backend/`. Parte de la plantilla `.env.example`; el `.env` está en `.gitignore` y **nunca** debe subirse al repositorio.

| Variable | Descripción | Valor por Defecto |
| :--- | :--- | :--- |
| `SECRET_KEY` | Clave secreta para la firma de tokens JWT (mínimo 32 caracteres) | **Obligatoria**, sin valor por defecto |
| `MASTER_SECRET_KEY` | Clave maestra para el aprovisionamiento de empresas SaaS (mínimo 16 caracteres) | **Obligatoria**, sin valor por defecto |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Credenciales de la base de datos en Docker Compose | `db_user` / `db_password` / `app_db` |
| `DATABASE_URL` | Cadena de conexión para el backend fuera de Docker (en Docker se construye a partir de `POSTGRES_*`) | `postgresql://db_user:db_password@localhost:5432/app_db` |
| `ALGORITHM` | Algoritmo de firma de tokens | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Tiempo de validez del token de sesión | `30` |
| `RESET_TOKEN_EXPIRE_MINUTES` | Validez del enlace de recuperación de contraseña | `30` |
| `FRONTEND_URL` | URL pública del panel, usada en el enlace de recuperación de contraseña | `http://localhost:3000` |
| `CORS_ORIGINS` | Orígenes permitidos, separados por comas (en producción, la URL del panel) | `*` |
| `LOGIN_MAX_INTENTOS` / `LOGIN_MAX_INTENTOS_IP` / `LOGIN_VENTANA_MINUTOS` | Límite de intentos de inicio de sesión fallidos por correo y por IP | `5` / `20` / `15` |
| `RETENCION_METRICAS_DIAS` / `RETENCION_ALERTAS_DIAS` | Días que se conservan las métricas y las alertas resueltas (`0` = siempre) | `30` / `90` |
| `RETENCION_AUDITORIA_DIAS` | Días que se conserva el registro de auditoría (`0` = siempre) | `365` |
| `MANTENIMIENTO_AUTOMATICO` / `MANTENIMIENTO_INTERVALO_HORAS` | Tareas periódicas: limpieza de datos antiguos (cada N horas), alerta de agentes desconectados (cada minuto) y recálculo de las líneas base de los umbrales dinámicos (cada hora) | `true` / `6` |
| `SEGUNDOS_PARA_OFFLINE` | Segundos sin métricas para considerar un servidor `Offline` | `30` |
| `PROXIES_DE_CONFIANZA` | Proxies (IP o red, separados por comas) de los que se acepta `X-Forwarded-For` para conocer la IP real del cliente; se toma la última IP de la cadena que no sea de uno de ellos, así que no se puede falsear. `*` confía en cualquiera (inseguro) | Redes privadas y rangos de Cloudflare (Render) |
| `LIMITE_CUERPO_BYTES` / `LIMITE_CUERPO_SERVICIOS_BYTES` | Tamaño máximo del cuerpo de una petición (respuesta 413 si se supera); el informe de servicios tiene su propio límite | `1048576` (1 MB) / `16777216` (16 MB) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM` | SMTP global para alertas (cada empresa puede configurar el suyo) | `smtp.gmail.com` / `587` / vacío / vacío / vacío (= `SMTP_USER`) |
| `NEXT_PUBLIC_API_URL` | URL de la API accesible desde el frontend (se incrusta al compilar) | `http://localhost:8000` |

---

## 9. Pruebas e Integración Continua

El proyecto incluye pruebas automatizadas con **Pytest** que atacan la API real (FastAPI `TestClient` sobre SQLite en memoria, sin necesidad de PostgreSQL) y pruebas de rendimiento con **Locust**:

- `test/integridad/`: aislamiento multi-tenant (una empresa no puede leer ni modificar recursos de otra).
- `test/logica/`: motor de alertas (problemas sostenidos frente a picos sueltos, aviso y crítico, subida de gravedad, resolución automática con histéresis, una sola activa por problema, reconocer y resolver a mano, silencio, desconexión del agente, notificaciones agrupadas, RAM en %), umbrales dinámicos (franjas con zona horaria, percentiles, aprendizaje, franjas irregulares como el caso 5 %/90 %, mínimo absoluto, sensibilidad, anomalía que sube a crítico y banda en las gráficas), servicios vigilados (orígenes, estado degradado, alertas al fallar, detenerse o desaparecer y su resolución, reinicios en bucle, compatibilidad con agentes antiguos, permisos y aislamiento), comprobaciones HTTP, acciones remotas (permisos, entrega única, caducidad, resultado solo del propio agente), informes PDF (media, p95 y tiempo sobre los límites, disponibilidad con cortes, alertas que se solapan con el periodo, incidencias de servicios, discos, reglas del diagnóstico, periodos, nombres con emojis, informe general por rol y texto de los PDF leído con pypdf), registro de auditoría (qué se registra con su antes y después, IP, inicios de sesión fallidos sin llenar la tabla, que nunca se guardan secretos, solo administradores y de su empresa, sin modificar ni borrar, filtros, páginas, CSV con fórmulas neutralizadas y retención), series agregadas, retención de datos, estado Online/Offline, regeneración de tokens y conexiones a la base de datos que no se retienen entre hilos (evita que la API se bloquee con muchos agentes a la vez).
- `test/seguridad/`: hash de contraseñas y tokens, roles (RBAC), validación de entradas, datos que no deben exponerse, configuración obligatoria de secretos, límite de intentos de login (sin que se pueda saltar falseando `X-Forwarded-For`), IP real detrás de los proxies de Render y Cloudflare, límites de tamaño de las peticiones, cambio y recuperación de contraseña y cifrado del SMTP.

En cada `push` y *pull request*, GitHub Actions (`.github/workflows/ci.yml`) ejecuta las pruebas del backend y las del agente (lectura de Docker y Kubernetes con datos de ejemplo, comprobaciones HTTP y acciones) con Python 3.12, y comprueba el frontend con ESLint, TypeScript y la compilación de producción.

```bash
cd backend

# Instalar dependencias de desarrollo (incluye pytest)
pip install -r requirements-dev.txt

# Ejecución de toda la batería de pruebas
pytest -v

# Prueba de carga sencilla (pip install locust); los tokens se pasan por variable de entorno
SMI_AGENT_TOKENS="<token1>,<token2>" locust -f test/carga/locustfile.py --host=http://localhost:8000
```

**Prueba de carga escalonada** (la de la sección [10.2](#102-campaña-de-diciembre-de-2026)), desde `backend/` y con `pip install locust`. Los scripts están en `test/carga/`:

| Script | Para qué sirve |
| :--- | :--- |
| `preparar.py` | Crea los servidores de prueba, uno por agente simulado, y guarda sus tokens en `test/carga/estado.json` (permisos 600, fuera de git). Después los borra. |
| `historial.sql` | Rellena días de lecturas pasadas, para probar sobre una base de datos con datos. Funciona con y sin TimescaleDB. |
| `escalonada.py` | Agentes que envían cada 5 s, como el real, más personas con el panel abierto, en escalones de agentes. |
| `resumen.py` | Una fila por escalón: lecturas por segundo frente a las esperadas, p50, p95 y p99, errores y tiempo del panel. |

```bash
# 1. Datos de prueba en una réplica local (crea una empresa nueva con la clave maestra)
SMI_MASTER_KEY="<tu MASTER_SECRET_KEY>" python test/carga/preparar.py --host http://localhost:8000 \
  crear --servidores 100 --empresa-nueva

# 2. (Opcional) 30 días de historial: con los valores por defecto, unos 6,7 millones de lecturas
docker compose exec -T db psql -U db_user -d app_db -v dias=30 -f - < test/carga/historial.sql

# 3. Escalones de agentes:segundos; cada escalón añade su fila a resultados.jsonl
SMI_ESCALONES="25:60,50:60,100:60" locust -f test/carga/escalonada.py --headless --only-summary \
  --host http://localhost:8000
python test/carga/resumen.py resultados.jsonl

# 4. Borrar la empresa de prueba, con sus servidores y lecturas
SMI_MASTER_KEY="<tu MASTER_SECRET_KEY>" python test/carga/preparar.py --host http://localhost:8000 borrar
```

Para una prueba suave contra un despliegue real, `preparar.py crear` sin `--empresa-nueva` usa una cuenta de administrador existente (`SMI_EMAIL` y `SMI_PASSWORD`, que no se guardan en ningún fichero). Crea los servidores sin alerta de desconexión ni umbrales dinámicos, y con `SMI_SOLO_NORMAL=1` ninguna lectura supera los límites, así que no se envían avisos reales. El resto de opciones (`SMI_PANEL`, `SMI_ALERTAS_PCT`, `SMI_RESULTADOS`…) están explicadas al principio de `escalonada.py`.

Los resultados de las pruebas de carga están en la sección [10](#10-rendimiento-y-pruebas-de-carga).

---

## 10. Rendimiento y Pruebas de Carga

Se ha medido con **Locust** en dos campañas. Las cifras dependen mucho de la versión de la API y del entorno, así que cada tabla dice con qué se midió. *p50*, *p95* y *p99* son percentiles del tiempo de respuesta, «errores» es el porcentaje de peticiones fallidas y «—» indica que no se midió.

### 10.1 Pruebas de la Memoria (septiembre de 2026)

- **Entorno:** producción (Render y Supabase en sus planes gratuitos), el 6 de septiembre de 2026, con la versión de entonces.
- **Carga:** `backend/test/carga/locustfile.py`. Cada agente simulado envía una lectura cada 9–11 s a `POST /api/metricas/`.
- **Valores:** leídos de las gráficas de Locust que recoge la memoria del TFG.

| Escenario | Agentes | Peticiones/s | Tiempo medio | p95 | Errores |
| :--- | :--- | ---: | ---: | ---: | :--- |
| Carga nominal | 1 | ~0,1 | 570–820 ms | 390–820 ms | 0 % |
| Carga nominal | 10 | ~1 | 480–630 ms | 390–700 ms | 0 % |
| Carga progresiva | De 0 a 100 en minuto y medio | Hasta ~10 | 410–600 ms | 480–850 ms | 0 % |
| Estrés, primeros 30 s | De 0 a 1000 de golpe | ~2,3 (llegaban ~100) | ~5 s | ~7 s | 0 % |
| Estrés, a partir de los 30 s | 1000 | 0 | ~16 s | ~37 s | El servicio deja de responder |

Con 100 agentes la API respondió sin errores y con un p95 por debajo de 1 s. Con 1000 a la vez, la instancia gratuita se saturó: atendía unas 2 peticiones por segundo de las ~100 que llegaban, el resto se encolaba y, a los 30 s, dejó de responder hasta que Render la reinició y se liberaron las conexiones colgadas con la base de datos.

### 10.2 Campaña de Diciembre de 2026

El 15 de diciembre se repitieron las pruebas con la versión 1.3.0, que hace mucho más trabajo por lectura que la de septiembre. Entonces cada lectura solo se comparaba con límites fijos; ahora dispara la evaluación de las alertas sobre varios minutos de historia, los umbrales dinámicos y los servicios vigilados, así que las cifras de las dos campañas no son comparables. Se usó una réplica local, para llevarla al límite sin gastar el plan gratuito, y una prueba suave en producción.

**Réplica local:**
- **API:** en Docker con la imagen del backend, limitada a **1 CPU** o a **0,1 CPU** (la del plan gratuito de Render) y 512 MB de memoria. TimescaleDB, en otro contenedor sin límite.
- **Datos:** una empresa con 1000 servidores, 100 de ellos con 30 días de historial (unos 6,7 millones de lecturas).
- **Carga:** cada agente simulado envía, como el real, una lectura cada 5 s y la lista de sus 25 servicios cada 60 s, y un 3 % tiene la CPU alta y abre alertas reales. Además hay 2 personas con el panel abierto, que repiten sus consultas cada 10 s. Escalones de 60 s.
- **Scripts:** `backend/test/carga/escalonada.py`, con los datos de `preparar.py` y `historial.sql` (cómo repetirla, en la sección [9](#9-pruebas-e-integración-continua)).

**El fallo y su corrección.** Con la 1.3.0 la API se bloqueaba sola: cada petición retenía su conexión a la base de datos mientras esperaba un hilo libre, y los hilos esperaban conexiones que nadie soltaba. Las peticiones fallaban con un error 500 al agotar los 30 s de espera, y darle más CPU no lo arreglaba. Se probaron dos correcciones, que después incorporó la versión **1.3.1**:
1. La lectura suelta su conexión antes de lanzar la evaluación de alertas en segundo plano, que pide otra.
2. Las comprobaciones del token del agente y de la sesión del usuario sueltan su conexión antes de pasar al endpoint.

**Con 1 CPU:**

| Agentes | Lecturas/s esperadas | 1.3.0 | Solo la corrección 1 | 1.3.1 (las dos) |
| ---: | ---: | :--- | :--- | :--- |
| 25 | 5 | 34 % de errores | 0 % · p95 0,60–0,68 s | — |
| 50 | 10 | 69 % de errores | 0 % · p95 0,77 s | 0 % · p95 0,58 s |
| 100 | 20 | 87 % de errores | 49 % de errores | 0 % · p95 1,2 s |
| 150 | 30 | — | 77 % de errores | 0 % · p95 1,9 s |
| 200 | 40 | 96 % de errores | 79 % de errores | 0 % · p95 2,3 s |
| 300 | 60 | 100 % de errores | 100 % de errores | **0 % · p95 3,4 s** |
| 400 | 80 | 91 % de errores | — | — |

Resultados de la 1.3.1 con 1 CPU:
- Atendió todas las lecturas: 59,9 por segundo con 300 agentes, con un p50 de 2,1 s y un p99 de 3,8 s.
- El panel respondió con un p95 de 0,9 s con 50 agentes y de 4,7 s con 300.
- La API usó de media el 58 % de su CPU (máximo 106 %) y 134 MiB de memoria; la base de datos, el 53 % de un núcleo y 328 MiB.

**Con 0,1 CPU, como el plan gratuito de Render:**

| Agentes | Lecturas/s esperadas | 1.3.0 | Solo la corrección 1 | 1.3.1 (las dos)¹ |
| ---: | ---: | :--- | :--- | :--- |
| 5 | 1 | 0 % · p95 0,89 s | 0 % · p95 1,2 s | — |
| 10 | 2 | 0 % · p95 0,98 s | 0 % · p95 1,4 s | 0 % · p95 6,5 s · 1,4 lecturas/s |
| 20 | 4 | 8 % de errores · p95 29 s | 0,3 % · p95 4,6 s | 0 % · p95 14 s · 1,8 lecturas/s |
| 30 | 6 | 19 % de errores | 0,7 % · p95 4,4 s | 0 % · p95 19 s · 1,8 lecturas/s |
| 40 | 8 | 71 % de errores | 0 % · p95 4,3 s · 7,6 lecturas/s | 0 % · p95 19 s · 2,3 lecturas/s |
| 60 | 12 | 74 % de errores | 2,4 % · p95 32 s · 4,0 lecturas/s | 0 % · p95 23 s · 3,0 lecturas/s |

¹ La columna de la 1.3.1 se midió una hora después que las demás, con la base de datos más cargada por las tandas anteriores. Repetidas las dos variantes en esas mismas condiciones con 10 y 20 agentes:

| Variante | Lecturas/s (10 / 20 agentes) | p95 (10 / 20 agentes) |
| :--- | :--- | :--- |
| Solo la corrección 1 | 1,6 / 2,3 | 6,0 / 10 s |
| 1.3.1 | 1,4 / 1,9 | 6,6 / 14 s |

Así que la diferencia con las otras columnas se debe sobre todo al estado de la base de datos. La segunda corrección cuesta un 10–15 % con 0,1 CPU, a cambio de que la API no se bloquee con más CPU. Una primera tanda con la 1.3.0 (de 10 a 200 agentes) ya dio un 15 % de errores con 10 agentes y más del 90 % a partir de 150; la tabla recoge su repetición.

Con 0,1 CPU el límite es la propia CPU: cada lectura cuesta unos 100 ms, y la evaluación de alertas que la sigue, otros 110–200 ms. Eso da para unos **10–15 agentes** enviando cada 5 s. Por encima, la 1.3.1 no pierde lecturas (0 % de errores hasta 60 agentes), pero se encolan y tardan cada vez más.

**Producción, con Render y Supabase gratuitos y la versión 1.3.0.** Fue una prueba suave, para no gastar el plan gratuito ni enviar alertas reales:
- 8 servidores de prueba, que se borraron al terminar;
- lecturas siempre por debajo de los límites;
- 1 persona con el panel abierto;
- escalones de 60 s.

| Agentes | Lecturas/s | p50 | p95 | p99 | Errores | Panel (p95) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 0,4 | 350 ms | 680 ms | 720 ms | 0 % | 650 ms |
| 4 | 0,8 | 350 ms | 600 ms | 640 ms | 0 % | 1,1 s |
| 8 | 1,6 | 340 ms | 790 ms | 1,6 s | 0 % | 630 ms |

La primera petición, con el servicio dormido, tardó 33 s en responder.

### 10.3 Capacidad en los Planes Gratuitos

- **CPU de Render (0,1 CPU):** unos **10–15 agentes** enviando cada 5 s (sección 10.2).
- **Almacenamiento de Supabase (500 MB).** Es el límite real:
  - cada lectura ocupa unos 477 bytes con sus índices;
  - un agente que envía cada 5 s, con la retención por defecto de 30 días, ocupa unos 248 MB, así que caben **1 o 2 agentes**;
  - con `RETENCION_METRICAS_DIAS=7` caben unos 7;
  - si además el agente enviara cada 30 s (hoy envía cada 5 s), cabrían unos 45.
- **Horas de Render (750 al mes):** si los agentes no dejan dormir al servicio, gasta 744 h al mes, dentro del límite.
- **Tráfico:** unos 0,8 GB al mes por agente.

Con 1 CPU, la 1.3.1 atendió 300 agentes sin errores, así que para más agentes basta con planes de pago de Render y Supabase, sin cambiar el diseño.

---

## 11. Líneas de Trabajo Futuro

Recogidas de la memoria del TFG y de las pruebas de carga:

1. **Más agentes con el mismo plan:** evaluar las alertas como mucho una vez por minuto y servidor, en lugar de tras cada lectura de 5 s. Las alertas ya exigen que el problema dure al menos un minuto (5 por defecto), así que apenas cambiaría cuándo se abren y se ahorraría la mayor parte del coste de cada lectura.
2. **Distribución del agente:** alojar sus ejecutables en un almacenamiento de objetos compatible con S3 (Amazon S3, Google Cloud Storage o Supabase Storage) y añadirle actualización automática.
3. **Predicción:** la previsión del disco ya usa la tendencia de 7 días. El siguiente paso son modelos de series temporales (ARIMA o redes LSTM) que anticipen problemas y detecten cambios de tendencia que los percentiles por franja no captan.
4. **Más plataformas:** empaquetado nativo del agente para macOS (`.dmg`) y sistemas BSD.
5. **Tiempo real:** WebSockets o Server-Sent Events en el panel en lugar de consultas periódicas, y gRPC sobre HTTP/2 para la ingesta con miles de servidores.
6. **Seguridad:**
   - doble factor (TOTP) para los administradores;
   - registro de auditoría encadenado o firmado, para que tampoco pueda alterarlo quien acceda directamente a la base de datos;
   - aprobación de un segundo administrador para las acciones más sensibles.
7. **Informes programados:** envío periódico por correo del informe general de la semana o del mes, e intervalos de fechas personalizados.
8. **Más gestión de servicios:** acciones sobre servicios de Windows, CronJobs y Jobs de Kubernetes, y consumo de CPU y memoria de cada contenedor.

---

## 12. Autor

- **Autor:** Manuel Benítez Lyashenko
- **Directores:** María Luque Rodríguez y Antonio Araúzo Azofra
- Trabajo Fin de Grado — *Grado en Ingeniería Informática (Mención en Ingeniería del Software)*
- Escuela Politécnica Superior de Córdoba (**EPSC**), Universidad de Córdoba (**UCO**)
