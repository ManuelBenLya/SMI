"""
IP real del cliente detrás de proxies (X-Forwarded-For) y límites de tamaño de las peticiones.

Las pruebas de carga y seguridad mostraron que se podía falsear X-Forwarded-For para saltarse el
límite de intentos por IP y dejar una IP inventada en la auditoría, y que se aceptaban cuerpos de
cualquier tamaño (lecturas de 10 MB con discos sin límite).
"""
import asyncio
import json

from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app.core.config import settings
from app.main import app
from app.schemas.metrica import MAX_DISCOS

CLOUDFLARE = "104.22.17.40"
PROXY_RENDER = "10.21.157.68"


def _ip_vista(cliente: str, x_forwarded_for: str | None) -> str:
    """IP del cliente que ve la API con la configuración de proxies por defecto."""
    vista = {}

    async def destino(scope, receive, send):
        vista["ip"] = scope["client"][0]

    middleware = ProxyHeadersMiddleware(destino, trusted_hosts=settings.proxies_de_confianza_lista)
    cabeceras = [(b"x-forwarded-for", x_forwarded_for.encode())] if x_forwarded_for else []
    asyncio.run(middleware({"type": "http", "client": (cliente, 40000), "headers": cabeceras}, None, None))
    return vista["ip"]


# -------------------------------------------------------------------
# IP real detrás de Render (Cloudflare + proxy interno)
# -------------------------------------------------------------------
def test_detras_de_render_se_toma_la_ip_real():
    # Render entrega "<cliente>, <Cloudflare>" desde un proxy interno 10.x
    assert _ip_vista(PROXY_RENDER, f"81.34.10.20, {CLOUDFLARE}") == "81.34.10.20"


def test_lo_que_el_cliente_escribe_en_x_forwarded_for_se_ignora():
    # El proxy de Render añade a lo que mande el cliente: lo falso queda a la izquierda
    assert _ip_vista(PROXY_RENDER, f"6.6.6.6, 81.34.10.20, {CLOUDFLARE}") == "81.34.10.20"
    assert _ip_vista(PROXY_RENDER, f"10.0.0.5, 81.34.10.20, {CLOUDFLARE}") == "81.34.10.20"


def test_cliente_ipv6_a_traves_de_cloudflare():
    assert _ip_vista(PROXY_RENDER, "2a02:9130::1, 2606:4700::6810:1128") == "2a02:9130::1"


def test_sin_proxy_no_se_hace_caso_de_x_forwarded_for():
    # Quien se conecta directamente desde una IP pública no puede hacerse pasar por otro
    assert _ip_vista("81.34.10.20", "6.6.6.6") == "81.34.10.20"
    assert _ip_vista("81.34.10.20", None) == "81.34.10.20"


def test_la_app_usa_los_proxies_de_confianza_y_no_confia_en_cualquiera():
    proxies = [m for m in app.user_middleware if m.cls is ProxyHeadersMiddleware]
    assert len(proxies) == 1
    assert proxies[0].kwargs["trusted_hosts"] == settings.proxies_de_confianza_lista
    assert "*" not in settings.proxies_de_confianza_lista


def test_falsear_x_forwarded_for_no_salta_el_limite_por_ip(api):
    # 20 contraseñas malas a cuentas distintas, cada una con una IP inventada distinta
    for i in range(settings.LOGIN_MAX_INTENTOS_IP):
        r = api.client.post(
            "/api/usuarios/login",
            data={"username": f"nadie{i}@ips.com", "password": "mala"},
            headers={"X-Forwarded-For": f"203.0.113.{i + 1}"},
        )
        assert r.status_code == 401
    r = api.client.post(
        "/api/usuarios/login",
        data={"username": "otro@ips.com", "password": "mala"},
        headers={"X-Forwarded-For": "203.0.113.250"},
    )
    assert r.status_code == 429


# -------------------------------------------------------------------
# Tamaño de las peticiones
# -------------------------------------------------------------------
def test_cuerpo_demasiado_grande_responde_413(api):
    relleno = "x" * (settings.LIMITE_CUERPO_BYTES + 1)
    r = api.client.post("/api/usuarios/recuperar-password", json={"email": "a@b.com", "relleno": relleno})
    assert r.status_code == 413


def test_cuerpo_grande_enviado_por_trozos_tambien_responde_413(api):
    # Sin Content-Length (Transfer-Encoding: chunked): se cuentan los bytes según llegan
    trozos = (b"x" * 65536 for _ in range(settings.LIMITE_CUERPO_BYTES // 65536 + 2))
    r = api.client.post(
        "/api/usuarios/recuperar-password", content=trozos, headers={"Content-Type": "application/json"}
    )
    assert r.status_code == 413


def test_lectura_demasiado_grande_responde_413(api):
    token = api.crear_empresa("Empresa Tamaño", "admin@tamano.com")
    servidor = api.crear_servidor(token)
    discos = [{"device": f"/mnt/{'x' * 200}{i}", "usage_pct": 50.0} for i in range(10000)]
    r = api.enviar_metrica(servidor["token_auth"], discos_json=discos)
    assert r.status_code == 413


def test_el_informe_de_servicios_admite_mas_de_un_mega(api):
    token = api.crear_empresa("Empresa Servicios Grandes", "admin@servgrandes.com")
    servidor = api.crear_servidor(token)
    informe = {
        "servicios": [
            {"nombre": f"servicio-{i:04d}.service", "descripcion": "d" * 480, "estado": "activo"}
            for i in range(2500)
        ]
    }
    assert len(json.dumps(informe)) > settings.LIMITE_CUERPO_BYTES
    r = api.client.post("/api/servicios/", json=informe, headers={"x-server-token": servidor["token_auth"]})
    assert r.status_code == 200, r.text


# -------------------------------------------------------------------
# Discos de cada lectura (se guardan en la BD en cada envío)
# -------------------------------------------------------------------
def _ultimos_discos(api, token, servidor_id):
    r = api.client.get("/api/metricas/ultimas", params={"servidor_id": servidor_id}, headers=api.auth(token))
    assert r.status_code == 200, r.text
    return r.json()[0]["discos_json"]


def test_los_discos_se_limitan_y_solo_se_guardan_sus_campos(api):
    token = api.crear_empresa("Empresa Discos", "admin@discos.com")
    servidor = api.crear_servidor(token)
    discos = [{"device": f"/mnt/d{i}", "usage_pct": 50, "free_gb": 10, "extra": "x" * 1000} for i in range(200)]
    discos[0] = {"device": "/" + "a" * 1000, "usage_pct": 42.123, "os_gb": True, "db_gb": "7", "logs_gb": 1}
    discos.insert(1, "no es un disco")

    r = api.enviar_metrica(servidor["token_auth"], discos_json=discos)
    assert r.status_code == 201, r.text

    guardados = _ultimos_discos(api, token, servidor["id"])
    assert len(guardados) == MAX_DISCOS
    assert guardados[0] == {"device": "/" + "a" * 254, "usage_pct": 42.12, "logs_gb": 1.0}
    assert guardados[1] == {"device": "/mnt/d1", "usage_pct": 50.0, "free_gb": 10.0}


def test_los_discos_con_valores_no_finitos_los_descartan(api):
    token = api.crear_empresa("Empresa NaN", "admin@nan.com")
    servidor = api.crear_servidor(token)
    cuerpo = (
        '{"cpu_usage_pct": 10, "ram_usage_mb": 100, "disk_usage_pct": 20,'
        ' "discos_json": [{"device": "/", "usage_pct": NaN, "free_gb": 3}]}'
    )
    r = api.client.post(
        "/api/metricas/", content=cuerpo,
        headers={"x-server-token": servidor["token_auth"], "Content-Type": "application/json"},
    )
    assert r.status_code == 201, r.text
    assert _ultimos_discos(api, token, servidor["id"]) == [{"device": "/", "free_gb": 3.0}]


def test_discos_que_no_son_una_lista_se_rechazan(api):
    token = api.crear_empresa("Empresa Discos Mal", "admin@discosmal.com")
    servidor = api.crear_servidor(token)
    r = api.enviar_metrica(servidor["token_auth"], discos_json="no es una lista")
    assert r.status_code == 422
