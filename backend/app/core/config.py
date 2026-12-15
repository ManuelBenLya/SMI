from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/app/core/config.py -> parents[2] = backend/, parents[3] = raíz del repositorio
_BACKEND_DIR = Path(__file__).resolve().parents[2]
_ROOT_DIR = _BACKEND_DIR.parent


class Settings(BaseSettings):
    PROJECT_NAME: str = "SMI - Sistema de Monitorización de Infraestructura"

    DATABASE_URL: str = "postgresql://db_user:db_password@localhost:5432/app_db"

    # Secretos obligatorios: sin valor por defecto para que la aplicación NO arranque
    # con claves conocidas. Genera valores con:
    #   python -c "import secrets; print(secrets.token_hex(32))"
    SECRET_KEY: str = Field(min_length=32)
    MASTER_SECRET_KEY: str = Field(min_length=16)

    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    # Validez del enlace de "he olvidado mi contraseña"
    RESET_TOKEN_EXPIRE_MINUTES: int = 30

    # URL pública del panel web: se usa para construir el enlace de restablecimiento de contraseña
    FRONTEND_URL: str = "http://localhost:3000"

    # Orígenes permitidos por CORS, separados por comas (p. ej. "https://mi-panel.vercel.app").
    # "*" permite cualquiera: es aceptable porque la API se autentica con un token en la
    # cabecera Authorization (no con cookies), pero en producción conviene restringirlo.
    CORS_ORIGINS: str = "*"

    # Límite de intentos de login fallidos (por email y por IP) dentro de la ventana indicada
    LOGIN_MAX_INTENTOS: int = 5
    LOGIN_MAX_INTENTOS_IP: int = 20
    LOGIN_VENTANA_MINUTOS: int = 15

    # Retención de datos: las métricas y las alertas resueltas más antiguas se borran
    # periódicamente para que la base de datos no crezca sin límite. 0 = no borrar nunca.
    RETENCION_METRICAS_DIAS: int = 30
    RETENCION_ALERTAS_DIAS: int = 90
    # El registro de auditoría se guarda más tiempo: sirve para revisar cambios y accesos pasados
    RETENCION_AUDITORIA_DIAS: int = 365
    # Tareas periódicas en segundo plano: la retención, la alerta de agentes desconectados y el
    # recálculo horario de las líneas base de los umbrales dinámicos
    MANTENIMIENTO_AUTOMATICO: bool = True
    MANTENIMIENTO_INTERVALO_HORAS: int = 6

    # Segundos sin recibir métricas a partir de los cuales un servidor se considera Offline
    SEGUNDOS_PARA_OFFLINE: int = 30

    # Proxies de los que se acepta X-Forwarded-For para conocer la IP real del cliente (límite de
    # intentos por IP, auditoría e IP de los agentes). Cada proxy AÑADE la IP que ve al final de la
    # cabecera, así que la IP real es la última que no sea de un proxy de confianza: lo que el
    # cliente escriba delante se ignora. En Render la cadena es "<cliente>, <Cloudflare>" y llega
    # desde un proxy interno 10.x; por eso, por defecto: redes privadas + rangos de Cloudflare
    # (https://www.cloudflare.com/ips/). "*" confía en cualquiera y deja falsear la IP.
    PROXIES_DE_CONFIANZA: str = (
        "127.0.0.0/8,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,100.64.0.0/10,::1,fc00::/7,"
        "173.245.48.0/20,103.21.244.0/22,103.22.200.0/22,103.31.4.0/22,141.101.64.0/18,"
        "108.162.192.0/18,190.93.240.0/20,188.114.96.0/20,197.234.240.0/22,198.41.128.0/17,"
        "162.158.0.0/15,104.16.0.0/13,104.24.0.0/14,172.64.0.0/13,131.0.72.0/22,"
        "2400:cb00::/32,2606:4700::/32,2803:f800::/32,2405:b500::/32,2405:8100::/32,"
        "2a06:98c0::/29,2c0f:f248::/32"
    )

    # Tamaño máximo del cuerpo de una petición, en bytes. Una lectura ocupa ~1 kB; el informe de
    # servicios (hasta 5000) puede ser mucho mayor y tiene su propio límite.
    LIMITE_CUERPO_BYTES: int = 1024 * 1024
    LIMITE_CUERPO_SERVICIOS_BYTES: int = 16 * 1024 * 1024

    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    # Si se deja vacío se usa SMTP_USER como remitente
    SMTP_FROM: str = ""

    # Se lee el .env de la raíz (el mismo que usa docker compose) y, si existe, el de backend/,
    # que tiene prioridad. Las variables de entorno reales tienen prioridad sobre ambos.
    model_config = SettingsConfigDict(
        env_file=(_ROOT_DIR / ".env", _BACKEND_DIR / ".env"),
        extra="ignore",
    )

    @property
    def cors_origins_lista(self) -> list[str]:
        return [origen.strip() for origen in self.CORS_ORIGINS.split(",") if origen.strip()]

    @property
    def proxies_de_confianza_lista(self) -> list[str]:
        return [proxy.strip() for proxy in self.PROXIES_DE_CONFIANZA.split(",") if proxy.strip()]


# Instancia singleton importable desde cualquier módulo del proyecto
settings = Settings()
