#!/bin/sh
# Aplica las migraciones pendientes antes de arrancar la API.
# Sin este paso, un `docker compose up` sobre una base de datos vacía dejaba la API sin tablas.
set -e

echo "Aplicando migraciones de base de datos (alembic upgrade head)..."
alembic upgrade head

# Render (y otras plataformas) indican el puerto en $PORT; en local se usa 8000.
# --no-proxy-headers: la IP real del cliente (X-Forwarded-For) la obtiene la propia app, solo de
# los proxies de PROXIES_DE_CONFIANZA (ver app/main.py). Antes uvicorn confiaba en cualquiera
# (--forwarded-allow-ips "*") y se podía falsear la IP para saltarse el límite de intentos.
echo "Arrancando la API en el puerto ${PORT:-8000}..."
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --no-proxy-headers
