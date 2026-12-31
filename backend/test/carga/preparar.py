"""
Prepara y limpia los datos de una prueba de carga escalonada (escalonada.py).

Hay dos modos:

- Empresa nueva, para una réplica local o de pruebas. Necesita la clave maestra y crea una empresa
  «Prueba de carga» con su administrador (contraseña aleatoria) y N servidores:

      SMI_MASTER_KEY=... python test/carga/preparar.py --host http://localhost:8000 crear --servidores 100 --empresa-nueva

- Cuenta existente, por ejemplo en producción. Crea los servidores en la empresa de esa cuenta de
  administrador, sin alerta de desconexión ni umbrales dinámicos, para que la prueba no envíe avisos
  reales. La contraseña no se guarda en ningún fichero: escalonada.py la vuelve a leer del entorno.

      SMI_EMAIL=... SMI_PASSWORD=... python test/carga/preparar.py --host https://... crear --servidores 8

Al terminar, en los dos modos (en el primero, con SMI_MASTER_KEY; en el segundo, con SMI_EMAIL y SMI_PASSWORD):

      python test/carga/preparar.py --host ... borrar

Los tokens de los servidores se guardan en test/carga/estado.json, con permisos 600 y fuera del
repositorio (.gitignore). El script nunca escribe credenciales ni tokens en pantalla.
"""
import argparse
import json
import os
import secrets
import sys

import requests

CARPETA = os.path.dirname(os.path.abspath(__file__))
PREFIJO = "carga-"
ESPERA = 120  # segundos: el plan gratuito de Render tarda en despertar


def variable(nombre):
    valor = os.environ.get(nombre)
    if not valor:
        sys.exit(f"Falta la variable de entorno {nombre}.")
    return valor


def iniciar_sesion(api, email, password):
    r = requests.post(f"{api}/usuarios/login", data={"username": email, "password": password}, timeout=ESPERA)
    if r.status_code != 200:
        sys.exit(f"No se pudo iniciar sesión (HTTP {r.status_code}).")
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def servidores_de_prueba(api, cabeceras):
    r = requests.get(f"{api}/servidores/", headers=cabeceras, timeout=ESPERA)
    r.raise_for_status()
    return [s for s in r.json() if s["nombre"].startswith(PREFIJO)]


def crear(api, args):
    if os.path.exists(args.estado):
        sys.exit(f"Ya existe {args.estado}: ejecuta antes «borrar».")

    if args.empresa_nueva:
        email = f"carga-{secrets.token_hex(4)}@prueba.example.com"
        password = secrets.token_urlsafe(18)
        r = requests.post(f"{api}/usuarios/crear-empresa-master", headers={"x-master-key": variable("SMI_MASTER_KEY")},
                          json={"nombre_empresa": "Prueba de carga", "email": email, "password": password}, timeout=ESPERA)
        if r.status_code != 201:
            sys.exit(f"No se pudo crear la empresa (HTTP {r.status_code}).")
        estado = {"modo": "empresa", "empresa_id": str(r.json()["empresa_id"]), "admin": email, "password": password}
    else:
        email = variable("SMI_EMAIL")
        estado = {"modo": "cuenta", "admin": email}
        password = variable("SMI_PASSWORD")

    estado["servidores"] = []
    try:
        cabeceras = iniciar_sesion(api, email, password)
        if not args.empresa_nueva and servidores_de_prueba(api, cabeceras):
            sys.exit(f"Esta empresa ya tiene servidores «{PREFIJO}…»: bórralos antes.")
        for i in range(args.servidores):
            nombre = f"{PREFIJO}{i:04d}" + ("" if args.empresa_nueva else " (prueba, borrar)")
            r = requests.post(f"{api}/servidores/", headers=cabeceras, json={"nombre": nombre, "ip_direccion": "192.0.2.1"}, timeout=ESPERA)
            r.raise_for_status()
            servidor = r.json()
            estado["servidores"].append({"id": servidor["id"], "token": servidor["token_auth"]})
            if not args.empresa_nueva:
                campos = ("umbral_cpu", "umbral_ram", "umbral_disco", "umbral_red",
                          "aviso_cpu", "aviso_ram", "aviso_disco", "aviso_red", "alerta_duracion_min")
                reglas = {c: servidor[c] for c in campos} | {"alerta_desconexion": False, "anomalias_activas": False}
                requests.put(f"{api}/servidores/{servidor['id']}/reglas-alerta", headers=cabeceras, json=reglas,
                             timeout=ESPERA).raise_for_status()
    finally:
        # Aunque falle a medias, se guarda lo creado para que «borrar» lo pueda limpiar
        if estado["modo"] == "empresa" or estado["servidores"]:
            descriptor = os.open(args.estado, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(descriptor, "w") as f:
                json.dump(estado, f)
    print(f"{len(estado['servidores'])} servidores de prueba creados; datos en {args.estado}")


def borrar(api, args):
    if not os.path.exists(args.estado):
        sys.exit(f"No existe {args.estado}: no hay nada que borrar.")
    with open(args.estado) as f:
        estado = json.load(f)

    if estado["modo"] == "empresa":
        r = requests.delete(f"{api}/usuarios/empresa-master/{estado['empresa_id']}",
                            headers={"x-master-key": variable("SMI_MASTER_KEY")}, timeout=ESPERA)
        if r.status_code not in (200, 404):
            sys.exit(f"No se pudo borrar la empresa de prueba (HTTP {r.status_code}).")
        print("Empresa de prueba borrada, con sus servidores y lecturas.")
    else:
        cabeceras = iniciar_sesion(api, estado["admin"], variable("SMI_PASSWORD"))
        creados = {s["id"] for s in estado["servidores"]}
        # Solo se borran los que creó este script: los de la lista y con el prefijo de prueba
        for servidor in servidores_de_prueba(api, cabeceras):
            if servidor["id"] in creados:
                requests.delete(f"{api}/servidores/{servidor['id']}", headers=cabeceras, timeout=ESPERA).raise_for_status()
        quedan = [s for s in servidores_de_prueba(api, cabeceras) if s["id"] in creados]
        if quedan:
            sys.exit(f"Quedan {len(quedan)} servidores de prueba sin borrar.")
        print(f"Borrados los {len(creados)} servidores de prueba, con sus lecturas.")
    os.remove(args.estado)


def main():
    parser = argparse.ArgumentParser(description="Datos para las pruebas de carga de SMI")
    parser.add_argument("--host", required=True, help="URL de la API, sin /api (p. ej. http://localhost:8000)")
    parser.add_argument("--estado", default=os.path.join(CARPETA, "estado.json"), help="fichero con los tokens")
    sub = parser.add_subparsers(dest="orden", required=True)
    p_crear = sub.add_parser("crear", help="crea los servidores de prueba")
    p_crear.add_argument("--servidores", type=int, default=10, help="cuántos servidores (uno por agente simulado)")
    p_crear.add_argument("--empresa-nueva", action="store_true", help="crea una empresa nueva con la clave maestra")
    sub.add_parser("borrar", help="borra todo lo que creó «crear»")
    args = parser.parse_args()
    api = args.host.rstrip("/") + "/api"
    {"crear": crear, "borrar": borrar}[args.orden](api, args)


if __name__ == "__main__":
    main()
