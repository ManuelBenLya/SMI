from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

# Una única fuente de configuración: app/core/config.py (variables de entorno o .env)
SQLALCHEMY_DATABASE_URL = settings.DATABASE_URL

engine = create_engine(SQLALCHEMY_DATABASE_URL)

# expire_on_commit=False evita que los objetos queden invalidados tras un commit,
# lo cual es necesario para devolver objetos ORM directamente como respuesta de FastAPI
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, expire_on_commit=False)

Base = declarative_base()


def get_db():
    """Dependencia de FastAPI que gestiona el ciclo de vida de una sesión de BD por request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def soltar_conexion(db) -> None:
    """
    Termina la transacción de lectura en curso y devuelve la conexión al pool, sin perder los
    objetos ya cargados (expire_on_commit=False); la siguiente consulta toma otra conexión.

    FastAPI ejecuta cada dependencia, el endpoint y las tareas en segundo plano en hilos distintos
    (40 como máximo) y la sesión no se cierra hasta el final. Si una petición se queda la conexión
    mientras espera hilo, con muchas peticiones a la vez el pool (15 conexiones) y los hilos se
    esperan mutuamente: la API se bloqueaba con unos 25 agentes aunque tuviera CPU de sobra.
    Por eso se llama al terminar las dependencias que consultan la BD y antes de devolver la
    respuesta en los endpoints que lanzan tareas en segundo plano (que abren su propia sesión).
    """
    db.commit()
