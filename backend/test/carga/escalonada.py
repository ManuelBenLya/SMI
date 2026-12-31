"""
Prueba de carga escalonada de SMI con Locust: la de la sección 10.2 del README.

- AgenteSimulado: como el agente real, envía una lectura cada 5 s (POST /api/metricas/) y la lista de sus
  25 servicios cada 60 s (POST /api/servicios/). Cada agente usa el token de un servidor distinto.
- UsuarioPanel: una persona con el panel abierto. Pide los servidores, las últimas lecturas y la serie de 1 h
  cada 10 s, las alertas activas y los servicios vigilados cada 20 s, y la serie de 24 h cada minuto.

Los servidores se crean antes con preparar.py, que guarda sus tokens en estado.json. Uso, desde backend/:

    SMI_ESCALONES="25:60,50:60,100:60" locust -f test/carga/escalonada.py --headless --only-summary \\
        --host http://localhost:8000
    python test/carga/resumen.py resultados.jsonl

Variables de entorno:
  SMI_ESTADO       fichero que escribió preparar.py (por defecto, test/carga/estado.json)
  SMI_ESCALONES    "agentes:segundos,agentes:segundos,..." (por defecto "10:60,20:60,30:60")
  SMI_PANEL        personas con el panel abierto durante toda la prueba (por defecto 2; 0 para ninguna)
  SMI_RESULTADOS   fichero JSONL donde se añaden las estadísticas de cada escalón (por defecto resultados.jsonl)
  SMI_ALERTAS_PCT  porcentaje de agentes con la CPU alta, que abren alertas reales (por defecto 3)
  SMI_SOLO_NORMAL  con 1, ninguna lectura supera los límites (para producción: no se envían avisos)
  SMI_PASSWORD     contraseña del panel, si preparar.py se usó con una cuenta existente (no la guarda)
"""
import itertools
import json
import os
import random
import time

import requests
from locust import HttpUser, LoadTestShape, constant_pacing, events, task

CARPETA = os.path.dirname(os.path.abspath(__file__))
with open(os.environ.get("SMI_ESTADO", os.path.join(CARPETA, "estado.json"))) as f:
    ESTADO = json.load(f)
TOKENS = [s["token"] for s in ESTADO["servidores"]]
ESCALONES = [tuple(int(x) for x in e.split(":")) for e in os.environ.get("SMI_ESCALONES", "10:60,20:60,30:60").split(",")]
PANEL = int(os.environ.get("SMI_PANEL", "2"))
RESULTADOS = os.environ.get("SMI_RESULTADOS", "resultados.jsonl")
ALERTAS_PCT = 0.0 if os.environ.get("SMI_SOLO_NORMAL") == "1" else float(os.environ.get("SMI_ALERTAS_PCT", "3"))

if max(a for a, _ in ESCALONES) > len(TOKENS):
    raise SystemExit(f"Hay {len(TOKENS)} servidores y el escalón mayor pide {max(a for a, _ in ESCALONES)} agentes: "
                     "crea más con preparar.py (cada agente necesita su propio servidor).")

SIGUIENTE = itertools.count()
TOKEN_PANEL = {}

SERVICIOS = {
    "origenes": ["sistema"],
    "servicios": [
        {"origen": "sistema", "nombre": f"servicio-{i:02d}.service", "descripcion": "Servicio de ejemplo",
         "estado": "activo", "arranque": "automatico"}
        for i in range(25)
    ],
}


@events.test_start.add_listener
def iniciar_sesion_panel(environment, **_):
    """Una sola sesión para todas las personas del panel: el inicio de sesión (bcrypt) no es lo que se mide."""
    if not PANEL:
        return
    password = ESTADO.get("password") or os.environ.get("SMI_PASSWORD")
    if not password:
        raise SystemExit("Falta SMI_PASSWORD para las personas del panel (o usa SMI_PANEL=0).")
    r = requests.post(f"{environment.host}/api/usuarios/login",
                      data={"username": ESTADO["admin"], "password": password}, timeout=120)
    r.raise_for_status()
    TOKEN_PANEL["valor"] = r.json()["access_token"]


class AgenteSimulado(HttpUser):
    wait_time = constant_pacing(5)
    weight = 1

    def on_start(self):
        self.cabeceras = {"x-server-token": TOKENS[next(SIGUIENTE) % len(TOKENS)]}
        self.alto = random.uniform(0, 100) < ALERTAS_PCT
        self.ciclos = random.randint(0, 11)  # reparte los envíos de servicios a lo largo del minuto

    @task
    def enviar(self):
        cpu = random.uniform(96, 100) if self.alto else random.uniform(5, 45)
        lectura = {
            "cpu_usage_pct": round(cpu, 2),
            "ram_usage_mb": round(random.uniform(5000, 9000), 2),
            "ram_total_mb": 16384,
            "disk_usage_pct": 42.5,
            "disk_os_gb": 12.3, "disk_db_gb": 4.5, "disk_logs_gb": 1.2, "disk_free_gb": 120.5,
            "network_latency_ms": round(random.uniform(15, 60), 1),
            "discos_json": [
                {"device": "/", "usage_pct": 42.5, "free_gb": 120.5, "os_gb": 12.3, "logs_gb": 1.2, "db_gb": 4.5},
                {"device": "/boot", "usage_pct": 23.0, "free_gb": 0.7, "os_gb": 0.0, "logs_gb": 0.0, "db_gb": 0.0},
            ],
        }
        self.client.post("/api/metricas/", json=lectura, headers=self.cabeceras, name="agente: lectura")
        self.ciclos += 1
        if self.ciclos % 12 == 0:
            self.client.post("/api/servicios/", json=SERVICIOS, headers=self.cabeceras, name="agente: servicios")


class UsuarioPanel(HttpUser):
    wait_time = constant_pacing(10)
    fixed_count = PANEL
    weight = 0

    def on_start(self):
        self.cabeceras = {"Authorization": f"Bearer {TOKEN_PANEL['valor']}"}
        self.ciclos = 0

    def pedir(self, ruta, nombre, **kwargs):
        self.client.get(ruta, headers=self.cabeceras, name=nombre, **kwargs)

    @task
    def refrescar(self):
        self.pedir("/api/servidores/", "panel: servidores")
        self.pedir("/api/metricas/ultimas", "panel: últimas lecturas")
        self.pedir("/api/metricas/serie", "panel: serie 1 h", params={"rango": "1h"})
        if self.ciclos % 2 == 0:
            self.pedir("/api/alertas/pendientes", "panel: alertas activas")
            self.pedir("/api/servicios/vigilados", "panel: vigilados")
        if self.ciclos % 6 == 0:
            self.pedir("/api/metricas/serie", "panel: serie 24 h", params={"rango": "24h"})
        self.ciclos += 1


class Escalones(LoadTestShape):
    """Sube los agentes por escalones; al terminar cada uno guarda sus estadísticas y las pone a cero."""

    def __init__(self):
        super().__init__()
        self.actual = -1
        self.inicio_escalon = None

    def _guardar(self, agentes):
        stats = self.runner.stats
        fila = {"agentes": agentes, "segundos": round(time.time() - self.inicio_escalon, 1), "peticiones": {}}
        for (nombre, _metodo), e in stats.entries.items():
            if not e.num_requests:
                continue
            fila["peticiones"][nombre] = {
                "n": e.num_requests, "fallos": e.num_failures, "rps": round(e.num_requests / max(1, fila["segundos"]), 2),
                "p50": e.get_response_time_percentile(0.5), "p95": e.get_response_time_percentile(0.95),
                "p99": e.get_response_time_percentile(0.99), "max": round(e.max_response_time or 0),
            }
        errores = {f"{v.method} {v.name}: {str(v.error)[:70]}": v.occurrences for v in stats.errors.values()}
        fila["errores"] = dict(sorted(errores.items(), key=lambda x: -x[1])[:5])
        with open(RESULTADOS, "a", encoding="utf-8") as f:
            f.write(json.dumps(fila, ensure_ascii=False) + "\n")

    def tick(self):
        t = self.get_run_time()
        acumulado = 0
        for i, (agentes, segundos) in enumerate(ESCALONES):
            acumulado += segundos
            if t < acumulado:
                if i != self.actual:
                    if self.actual >= 0:
                        self._guardar(ESCALONES[self.actual][0])
                    self.runner.stats.reset_all()
                    self.actual, self.inicio_escalon = i, time.time()
                return agentes + PANEL, max(20, agentes)
        if self.actual >= 0:
            self._guardar(ESCALONES[self.actual][0])
            self.actual = -2
        return None
