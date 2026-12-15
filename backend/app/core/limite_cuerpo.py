"""
Límite de tamaño del cuerpo de las peticiones.

Sin él la API aceptaba cuerpos de cualquier tamaño (una lectura de 10 MB, o un JSON enorme en
rutas sin autenticar como la recuperación de contraseña) y los cargaba enteros en memoria antes
de validarlos: con 512 MB en el plan gratuito de Render bastan unas pocas peticiones para tumbarla.
"""
from fastapi import HTTPException
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

DETALLE = "La petición es demasiado grande."


class LimiteCuerpo:
    """
    Middleware ASGI: responde 413 si el cuerpo supera el límite de su ruta. Se comprueba la
    cabecera Content-Length y, además, se cuentan los bytes recibidos, porque un envío por
    trozos (Transfer-Encoding: chunked) no la lleva.
    """

    def __init__(self, app: ASGIApp, limite: int, limites_por_ruta: dict[str, int] | None = None) -> None:
        self.app = app
        self.limite = limite
        self.limites_por_ruta = limites_por_ruta or {}

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        limite = self.limites_por_ruta.get(scope["path"].rstrip("/") or "/", self.limite)
        longitud = dict(scope["headers"]).get(b"content-length")
        if longitud is not None and (not longitud.isdigit() or int(longitud) > limite):
            await JSONResponse({"detail": DETALLE}, status_code=413)(scope, receive, send)
            return

        recibidos = 0

        async def receive_limitado() -> Message:
            nonlocal recibidos
            mensaje = await receive()
            if mensaje["type"] == "http.request":
                recibidos += len(mensaje.get("body", b""))
                if recibidos > limite:
                    # FastAPI deja pasar las HTTPException que surgen al leer el cuerpo
                    raise HTTPException(status_code=413, detail=DETALLE)
            return mensaje

        await self.app(scope, receive_limitado, send)
