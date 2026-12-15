"""
Genera los informes PDF de ejemplo de la demo del panel con el generador real del backend.

Carga en una base SQLite en memoria el escenario que vuelca frontend/scripts/volcar-demo.ts
(lecturas, alertas y servicios de la empresa ficticia), calcula las líneas base y crea los
informes de cada servidor y los generales (del administrador y del técnico) de 24 h, 7 y 30 días.

Uso, desde backend/ y con las dependencias de requirements.txt instaladas:
    python scripts/informes_demo.py /tmp/demo.json ../frontend/public/demo/informes
"""
import json
import os
import sys
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

# La configuración exige secretos: aquí no se usan (no hay usuarios reales ni tokens), solo la
# base SQLite temporal. Se definen antes de importar la aplicación.
os.environ["SECRET_KEY"] = "solo-para-generar-los-informes-de-la-demo-" + "x" * 16
os.environ["MASTER_SECRET_KEY"] = "solo-para-generar-los-informes-de-la-demo"
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["MANTENIMIENTO_AUTOMATICO"] = "false"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import create_engine, insert  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.crud import servidor as crud_servidor  # noqa: E402
from app.db.database import Base  # noqa: E402
from app.models.models import Alerta, Empresa, MetricaHardware, Servidor, ServicioVigilado, Usuario  # noqa: E402
from app.services import informe, lineas_base  # noqa: E402
from app.services.pdf_generator import crear_informe_general, crear_informe_servidor  # noqa: E402

COLUMNAS = ("cpu_usage_pct", "ram_usage_mb", "ram_total_mb", "disk_usage_pct", "disk_os_gb", "disk_db_gb",
            "disk_logs_gb", "disk_free_gb", "network_latency_ms")


def fecha(ms, con_zona=True):
    if ms is None:
        return None
    momento = datetime.fromtimestamp(ms / 1000, tz=timezone.utc)
    return momento if con_zona else momento.replace(tzinfo=None)


def cargar(db, datos) -> tuple[list[Servidor], dict]:
    empresa = Empresa(id=uuid.uuid4(), nombre=datos["empresa"])
    db.add(empresa)
    usuarios = {}
    for u in datos["usuarios"]:
        usuario = Usuario(id=uuid.UUID(u["id"]), empresa_id=empresa.id, email=u["email"], rol=u["rol"], password_hash="-")
        db.add(usuario)
        usuarios[u["id"]] = usuario

    servidores = []
    for s in datos["servidores"]:
        servidor = Servidor(
            id=uuid.UUID(s["id"]), empresa_id=empresa.id, nombre=s["nombre"], ip_direccion=s["ip_direccion"],
            token_auth=uuid.uuid4().hex, silenciado_hasta=fecha(s["silenciado_hasta"]),
            servicios_json=s["servicios_json"], servicios_actualizado=fecha(s["servicios_actualizado"], con_zona=False),
            **s["reglas"],
        )
        servidor.usuarios_con_acceso = [usuarios[i] for i in s["acceso"] if i in usuarios]
        db.add(servidor)
        for v in s["vigilados"]:
            db.add(ServicioVigilado(
                servidor_id=servidor.id, origen=v["origen"], nombre=v["nombre"], descripcion=v["descripcion"], estado=v["estado"],
                arranque=v["arranque"], detalle=v["detalle"], actualizado=fecha(v["actualizado"], con_zona=False),
                cambio_estado=fecha(v["cambio_estado"], con_zona=False),
            ))
        servidores.append(servidor)
    db.flush()

    for s in datos["servidores"]:
        lecturas = s["lecturas"]
        filas = []
        ultima = max((i for i, f in enumerate(lecturas["filas"]) if f is not None), default=None)
        for i, valores in enumerate(lecturas["filas"]):
            if valores is None:
                continue
            fila = dict(zip(COLUMNAS, valores))
            fila.update(servidor_id=uuid.UUID(s["id"]), tiempo=fecha(lecturas["primera"] + i * lecturas["paso"], con_zona=False),
                        discos_json=lecturas["discos"] if i == ultima else None)
            filas.append(fila)
        db.execute(insert(MetricaHardware), filas)

    for a in datos["alertas"]:
        db.add(Alerta(
            servidor_id=uuid.UUID(a["servidor_id"]), clave=a["clave"], tipo=a["tipo"], gravedad=a["gravedad"],
            estado="resuelta" if a["resuelta_en"] else "activa", mensaje=a["mensaje"], valor=a["valor"], limite=a["limite"],
            tiempo=fecha(a["tiempo"]), ultima_vez=fecha(a["resuelta_en"] or datos["ancla"]), resuelta_en=fecha(a["resuelta_en"]),
            resolucion=a["resolucion"], reconocida_por_email=a["reconocida_por"], reconocida_en=fecha(a["reconocida_en"]),
            silenciada=a["silenciada"],
        ))
    db.commit()
    return servidores, usuarios


def main(origen: str, destino: str) -> None:
    datos = json.loads(Path(origen).read_text(encoding="utf-8"))
    ancla = fecha(datos["ancla"])
    salida = Path(destino)
    salida.mkdir(parents=True, exist_ok=True)

    # Online/Offline se calcula respecto al momento del escenario, no al de ahora
    crud_servidor.ahora_utc = lambda: ancla

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(bind=engine)
    db = sessionmaker(bind=engine, expire_on_commit=False)()

    inicio = time.perf_counter()
    servidores, usuarios = cargar(db, datos)
    print(f"Escenario cargado en {time.perf_counter() - inicio:.1f} s")
    for servidor in servidores:
        lineas_base.recalcular(db, servidor, ahora=ancla)
    crud_servidor.calcular_estados(db, servidores)

    admin = usuarios[datos["admin"]]
    tecnico = usuarios[datos["tecnico"]]
    for clave, periodo in informe.PERIODOS.items():
        for servidor in servidores:
            inicio = time.perf_counter()
            resumen = informe.resumir_servidor(db, servidor, periodo, ahora=ancla)
            (salida / f"{servidor.nombre}_{clave}.pdf").write_bytes(crear_informe_servidor(resumen, admin.email).getvalue())
            print(f"{servidor.nombre} {clave}: {time.perf_counter() - inicio:.1f} s")
        for nombre, usuario in (("general", admin), ("general-tecnico", tecnico)):
            visibles = sorted((s for s in servidores if usuario.rol == "admin" or usuario in s.usuarios_con_acceso), key=lambda s: s.nombre)
            resumen = informe.resumir_general(db, visibles, datos["empresa"], periodo, ahora=ancla)
            (salida / f"{nombre}_{clave}.pdf").write_bytes(crear_informe_general(resumen, usuario.email).getvalue())
            print(f"{nombre} {clave}: {len(visibles)} servidores")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
