"""
Las peticiones no retienen su conexión a la BD mientras esperan otro hilo.

FastAPI ejecuta cada dependencia, el endpoint y las tareas en segundo plano en hilos distintos.
En las pruebas de carga, con unos 25 agentes a la vez, las peticiones se quedaban con las 15
conexiones del pool esperando hilo mientras los 40 hilos esperaban conexión: la API se bloqueaba
con la CPU parada. Ahora las dependencias y los endpoints de los agentes terminan su transacción
(soltar_conexion) antes de pasar a otro hilo; aquí se comprueba que no queda ninguna abierta.
"""
from uuid import UUID

import pytest

from app.api import metricas as api_metricas
from app.api import servicios as api_servicios
from app.api.deps import get_current_user
from app.api.metricas import verificar_token_servidor
from app.api.servidores import get_servidor_admin, get_servidor_permitido


@pytest.fixture
def escenario(api):
    token = api.crear_empresa("Empresa Conexiones", "admin@conexiones.com")
    servidor = api.crear_servidor(token, "SRV-CONEXIONES")
    return token, servidor


def test_las_dependencias_sueltan_la_conexion(db_session, escenario):
    token, servidor = escenario

    usuario = get_current_user(token=token, db=db_session)
    assert not db_session.in_transaction()

    assert verificar_token_servidor(x_server_token=servidor["token_auth"], db=db_session).id is not None
    assert not db_session.in_transaction()

    assert get_servidor_admin(servidor_id=UUID(servidor["id"]), db=db_session, current_user=usuario) is not None
    assert not db_session.in_transaction()

    assert get_servidor_permitido(servidor_id=UUID(servidor["id"]), db=db_session, current_user=usuario) is not None
    assert not db_session.in_transaction()

    # Los objetos siguen cargados y usables después de soltar la conexión
    assert usuario.email == "admin@conexiones.com"


def test_la_lectura_suelta_la_conexion_antes_de_evaluar_las_alertas(api, db_session, escenario, monkeypatch):
    _, servidor = escenario
    abierta_al_evaluar = []
    monkeypatch.setattr(api_metricas, "evaluar_alertas_bg", lambda _id: abierta_al_evaluar.append(db_session.in_transaction()))

    r = api.enviar_metrica(servidor["token_auth"])
    assert r.status_code == 201, r.text
    assert abierta_al_evaluar == [False]


def test_el_informe_de_servicios_suelta_la_conexion_antes_de_notificar(api, db_session, escenario, monkeypatch):
    token, servidor = escenario
    abierta_al_notificar = []
    monkeypatch.setattr(
        api_servicios, "notificar_alertas_servicios_bg",
        lambda _id, _eventos: abierta_al_notificar.append(db_session.in_transaction()),
    )
    cabeceras = {"x-server-token": servidor["token_auth"]}
    activo = {"servicios": [{"nombre": "nginx", "estado": "activo", "arranque": "automatico"}]}
    assert api.client.post("/api/servicios/", json=activo, headers=cabeceras).status_code == 200
    r = api.client.put(
        f"/api/servidores/{servidor['id']}/servicios-vigilados", json={"nombres": ["nginx"]}, headers=api.auth(token)
    )
    assert r.status_code == 200, r.text

    # nginx falla: hay alerta y se notifica en segundo plano
    fallido = {"servicios": [{"nombre": "nginx", "estado": "fallido", "arranque": "automatico"}]}
    r = api.client.post("/api/servicios/", json=fallido, headers=cabeceras)
    assert r.status_code == 200, r.text
    assert r.json()["alertas"] == 1
    assert abierta_al_notificar == [False]
