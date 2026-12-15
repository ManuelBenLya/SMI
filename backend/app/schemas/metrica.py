import math

from pydantic import BaseModel, ConfigDict, Field, field_validator
from datetime import datetime
from typing import Optional
from uuid import UUID

from app.core.tiempo import FechaUTC

MAX_DISCOS = 64
CAMPOS_NUMERICOS_DISCO = ("usage_pct", "free_gb", "os_gb", "logs_gb", "db_gb")


def _limpiar_discos(valor):
    """
    Particiones de la lectura, tal como las envía el agente. Se guardan en la BD en cada lectura,
    así que se conservan solo sus campos (con valores sencillos) y como mucho MAX_DISCOS: antes
    se aceptaba cualquier JSON y una sola lectura podía ocupar megas.
    """
    if not isinstance(valor, list):
        return valor  # None pasa; cualquier otro tipo lo rechaza la validación (422)
    discos = []
    for disco in valor:
        if not isinstance(disco, dict):
            continue
        limpio = {}
        if isinstance(disco.get("device"), str) and disco["device"].strip():
            limpio["device"] = disco["device"].strip()[:255]
        for campo in CAMPOS_NUMERICOS_DISCO:
            dato = disco.get(campo)
            if isinstance(dato, (int, float)) and not isinstance(dato, bool) and math.isfinite(dato):
                limpio[campo] = round(float(dato), 2)
        if limpio:
            discos.append(limpio)
            if len(discos) == MAX_DISCOS:
                break
    return discos or None


class MetricaCreate(BaseModel):
    """Lectura enviada por el agente. Los porcentajes se validan en el rango 0-100."""
    cpu_usage_pct: float = Field(ge=0, le=100)
    ram_usage_mb: float = Field(ge=0)
    # Opcional para seguir aceptando agentes antiguos; sin él no se puede calcular el % de RAM
    ram_total_mb: Optional[float] = Field(default=None, gt=0)
    disk_usage_pct: float = Field(ge=0, le=100)
    disk_os_gb: Optional[float] = 0.0
    disk_db_gb: Optional[float] = 0.0
    disk_logs_gb: Optional[float] = 0.0
    disk_free_gb: Optional[float] = 0.0
    # None = no se pudo medir (p. ej. el ping falló). Antes se enviaba 0, que parecía una red perfecta.
    network_latency_ms: Optional[float] = Field(default=None, ge=0)
    discos_json: Optional[list] = None
    # None indica que el backend debe generar el timestamp en UTC. El agente solo lo envía
    # al reenviar lecturas que guardó mientras el backend no respondía.
    tiempo: datetime | None = None

    @field_validator("discos_json", mode="before")
    @classmethod
    def limpiar_discos(cls, valor):
        return _limpiar_discos(valor)


class MetricaResponse(MetricaCreate):
    servidor_id: UUID
    tiempo: FechaUTC
    ram_usage_pct: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)


class PuntoSerie(BaseModel):
    """Un punto de la serie agregada que dibujan las gráficas: la media de un intervalo."""
    tiempo: FechaUTC
    cpu_usage_pct: Optional[float] = None
    ram_usage_mb: Optional[float] = None
    ram_usage_pct: Optional[float] = None
    disk_usage_pct: Optional[float] = None
    network_latency_ms: Optional[float] = None
    muestras: int
    # Banda de lo normal para la hora (umbrales dinámicos), solo con un servidor seleccionado
    # y si esa franja ya se usa para detectar anomalías: de q05 al límite
    banda_cpu_min: Optional[float] = None
    banda_cpu_max: Optional[float] = None
    banda_ram_min: Optional[float] = None
    banda_ram_max: Optional[float] = None
    banda_red_min: Optional[float] = None
    banda_red_max: Optional[float] = None


class SerieMetricas(BaseModel):
    rango: str
    intervalo_segundos: int
    puntos: list[PuntoSerie]
